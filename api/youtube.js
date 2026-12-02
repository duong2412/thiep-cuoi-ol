import { readManifest, writeManifest, checkAdminPassword, parseJsonBody } from './photos.js';

const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

const normalizeYoutubeUrlInput = (trimmed) => {
    if (trimmed.startsWith('//')) {
        return `https:${trimmed}`;
    }
    if (/^https?:\/\//i.test(trimmed)) {
        return trimmed;
    }
    if (/^(?:(?:www\.|m\.)?youtube\.com\/watch|(?:www\.)?youtu\.be\/)/i.test(trimmed)) {
        return `https://${trimmed}`;
    }
    return trimmed;
};

const extractYoutubeVideoId = (rawInput) => {
    const trimmed = String(rawInput || '').trim();
    if (!trimmed) {
        return { ok: false, error: 'Vui lòng nhập link YouTube.' };
    }

    const withProtocol = normalizeYoutubeUrlInput(trimmed);

    let parsed;
    try {
        parsed = new URL(withProtocol);
    } catch {
        return {
            ok: false,
            error: 'Link YouTube không đúng định dạng. Chỉ chấp nhận link dạng youtube.com/watch?v=... hoặc youtu.be/...',
        };
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return {
            ok: false,
            error: 'Link YouTube phải bắt đầu bằng http:// hoặc https://.',
        };
    }

    const host = parsed.hostname.toLowerCase();
    let videoId = '';

    if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com') {
        if (parsed.pathname !== '/watch') {
            return {
                ok: false,
                error: 'Link YouTube không hợp lệ. Chỉ chấp nhận link dạng youtube.com/watch?v=... hoặc youtu.be/...',
            };
        }
        videoId = parsed.searchParams.get('v') || '';
    } else if (host === 'youtu.be' || host === 'www.youtu.be') {
        const match = /^\/([A-Za-z0-9_-]{11})$/.exec(parsed.pathname);
        if (!match) {
            return {
                ok: false,
                error: 'Link youtu.be không hợp lệ. Mã video YouTube phải gồm đúng 11 ký tự.',
            };
        }
        videoId = match[1];
    } else {
        return {
            ok: false,
            error: 'Link không thuộc YouTube. Chỉ chấp nhận link dạng youtube.com/watch?v=... hoặc youtu.be/...',
        };
    }

    if (!YOUTUBE_ID_REGEX.test(videoId)) {
        return {
            ok: false,
            error: 'Mã video YouTube (v=...) không hợp lệ, phải gồm đúng 11 ký tự.',
        };
    }

    return { ok: true, videoId };
};

export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');

    try {
        if (req.method === 'GET') {
            const manifest = await readManifest();
            return res.status(200).json({ youtube: manifest.youtube });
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

            const result = extractYoutubeVideoId(body.url ?? body.youtubeUrl ?? body.link);
            if (!result.ok) {
                return res.status(400).json({ error: result.error });
            }

            const manifest = await readManifest();
            manifest.youtube = result.videoId;
            const savedManifest = await writeManifest(manifest);

            return res.status(200).json({
                youtube: result.videoId,
                manifest: savedManifest,
            });
        }

        if (req.method === 'DELETE') {
            const auth = checkAdminPassword(req);
            if (!auth.ok) {
                return res.status(auth.code).json({ error: auth.error });
            }

            const manifest = await readManifest();
            manifest.youtube = null;
            const savedManifest = await writeManifest(manifest);

            return res.status(200).json({
                deleted: true,
                youtube: null,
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
