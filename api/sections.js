import { readManifest, writeManifest, checkAdminPassword, parseJsonBody, normalizeSections } from './photos.js';

const SECTION_FIELDS = {
    blog: ['title', 'quote1Text', 'quote1Author', 'quote2Text', 'quote2Author'],
    story: ['title', 'item1Title', 'item1Text', 'item2Title', 'item2Text', 'item3Title', 'item3Text'],
};

export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');

    try {
        if (req.method === 'GET') {
            const manifest = await readManifest();
            return res.status(200).json({ sections: manifest.sections });
        }

        if (req.method === 'POST' || req.method === 'PUT') {
            const auth = checkAdminPassword(req);
            if (!auth.ok) {
                return res.status(auth.code).json({ error: auth.error });
            }

            let body;
            try {
                body = parseJsonBody(req);
            } catch {
                return res.status(400).json({ error: 'Dữ liệu gửi lên không đúng định dạng JSON.' });
            }

            const section = String(body.section || '').trim();
            if (section !== 'blog' && section !== 'story') {
                return res.status(400).json({ error: 'Mục không hợp lệ (chỉ chấp nhận blog hoặc story).' });
            }

            const manifest = await readManifest();
            const current = manifest.sections[section];
            const next = { ...current };

            if (typeof body.visible === 'boolean') {
                next.visible = body.visible;
            }

            for (const field of SECTION_FIELDS[section]) {
                if (typeof body[field] === 'string') {
                    next[field] = body[field];
                }
            }

            const merged = normalizeSections({
                ...manifest.sections,
                [section]: next,
            });

            manifest.sections = merged;
            const savedManifest = await writeManifest(manifest);

            return res.status(200).json({
                section,
                sections: savedManifest.sections,
                manifest: savedManifest,
            });
        }

        return res.status(405).json({ error: 'Phương thức HTTP không được hỗ trợ.' });
    } catch (err) {
        if (err.message === 'STORAGE_NOT_CONFIGURED') {
            return res.status(503).json({
                error: 'Chưa kết nối Upstash Redis (Storage) trên Vercel.',
            });
        }
        return res.status(500).json({ error: 'Lỗi máy chủ: ' + err.message });
    }
}
