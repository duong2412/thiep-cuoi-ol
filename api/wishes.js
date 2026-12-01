const WISHES_KEY = 'wedding:wishes';

const getRedisConfig = () => {
    const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
    return { url, token };
};

const redisCommand = async (command) => {
    const { url, token } = getRedisConfig();
    if (!url || !token) {
        throw new Error('STORAGE_NOT_CONFIGURED');
    }

    const res = await fetch(url, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(command),
    });

    if (!res.ok) {
        const text = await res.text();
        throw new Error(`Redis error (${res.status}): ${text}`);
    }

    return res.json();
};

const readWishes = async () => {
    const data = await redisCommand(['GET', WISHES_KEY]);
    if (!data || !data.result) {
        return [];
    }
    try {
        const parsed = JSON.parse(data.result);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
};

const writeWishes = async (wishes) => {
    await redisCommand(['SET', WISHES_KEY, JSON.stringify(wishes)]);
};

const checkAdminPassword = (req) => {
    const expected = process.env.ADMIN_PASSWORD;
    if (!expected) {
        return { ok: false, code: 503, error: 'Chưa cấu hình biến môi trường ADMIN_PASSWORD trên Vercel.' };
    }
    const provided = req.headers['x-admin-password'] || req.query?.pw || '';
    if (!provided || provided !== expected) {
        return { ok: false, code: 401, error: 'Sai mật khẩu quản trị.' };
    }
    return { ok: true };
};

export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');

    try {
        // GET /api/wishes (or GET /api/wishes?verify=1 to check admin password)
        if (req.method === 'GET') {
            if (req.query?.verify === '1') {
                const auth = checkAdminPassword(req);
                if (!auth.ok) {
                    return res.status(auth.code).json({ error: auth.error });
                }
            }

            const wishes = await readWishes();
            return res.status(200).json({ wishes });
        }

        // POST /api/wishes - Add a new wish
        if (req.method === 'POST') {
            const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
            const name = String(body.name || '').trim().slice(0, 60);
            const comment = String(body.comment || '').trim().slice(0, 1000);
            const presence = Boolean(body.presence);

            if (name.length < 1) {
                return res.status(400).json({ error: 'Vui lòng nhập họ tên của bạn.' });
            }
            if (comment.length < 1) {
                return res.status(400).json({ error: 'Vui lòng nhập lời chúc phúc.' });
            }

            const now = new Date();
            const vnTime = new Intl.DateTimeFormat('vi-VN', {
                timeZone: 'Asia/Ho_Chi_Minh',
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
            }).format(now);

            const newWish = {
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                name,
                presence,
                comment,
                createdAt: vnTime,
            };

            const wishes = await readWishes();
            wishes.unshift(newWish);
            await writeWishes(wishes.slice(0, 500));

            return res.status(201).json({ wish: newWish });
        }

        // DELETE /api/wishes?id=... - Admin delete wish
        if (req.method === 'DELETE') {
            const auth = checkAdminPassword(req);
            if (!auth.ok) {
                return res.status(auth.code).json({ error: auth.error });
            }

            const id = String(req.query?.id || '').trim();
            if (!id) {
                return res.status(400).json({ error: 'Thiếu ID lời chúc cần xóa.' });
            }

            const wishes = await readWishes();
            const filtered = wishes.filter((w) => w.id !== id);
            await writeWishes(filtered);

            return res.status(200).json({ deleted: id, remaining: filtered.length });
        }

        return res.status(405).json({ error: 'Method not allowed' });
    } catch (err) {
        if (err.message === 'STORAGE_NOT_CONFIGURED') {
            return res.status(503).json({
                error: 'Chưa kết nối Upstash Redis (Storage) trên Vercel.',
            });
        }
        return res.status(500).json({ error: 'Lỗi máy chủ: ' + err.message });
    }
}
