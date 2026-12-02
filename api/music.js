import { del, head } from '@vercel/blob';
import { handleUpload } from '@vercel/blob/client';
import { readManifest, writeManifest, checkAdminPassword, parseJsonBody } from './photos.js';

const MAX_MUSIC_BYTES = 30 * 1024 * 1024;
const ALLOWED_MUSIC_CONTENT_TYPES = ['audio/mpeg', 'audio/mp3'];
const ALLOWED_MUSIC_MIME_SET = new Set([
    'audio/mpeg',
    'audio/mp3',
    'audio/x-mpeg',
    'audio/mpeg3',
    'audio/x-mpeg-3',
]);
const MUSIC_PATHNAME_REGEX = /^music\/[a-z0-9][a-z0-9._-]{0,140}\.mp3$/i;

const isValidMusicPathname = (pathname) => (
    typeof pathname === 'string' &&
    !pathname.includes('..') &&
    !pathname.includes('//') &&
    MUSIC_PATHNAME_REGEX.test(pathname)
);

const resolveCallbackUrl = (req) => {
    if (process.env.VERCEL_BLOB_CALLBACK_URL) {
        return undefined;
    }
    if (process.env.VERCEL === '1') {
        if (process.env.VERCEL_ENV === 'preview' && (process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL)) {
            return undefined;
        }
        if (process.env.VERCEL_ENV === 'production' && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
            return undefined;
        }
        if (process.env.VERCEL_URL) {
            return `https://${process.env.VERCEL_URL}/api/music`;
        }
    }

    const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    if (proto === 'https' && host && !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host)) {
        return `https://${host}/api/music`;
    }
    return undefined;
};

const deleteOldMusicBlobIfDifferent = async (oldUrl, newUrl) => {
    if (!oldUrl || oldUrl === newUrl) {
        return;
    }
    try {
        await del(oldUrl);
    } catch (err) {
        console.warn('Không thể xóa file nhạc cũ trên Vercel Blob:', err?.message || err);
    }
};

const saveMusicUrlToManifest = async (blobUrl) => {
    const manifest = await readManifest();
    const oldUrl = manifest.music;
    if (oldUrl === blobUrl) {
        return manifest;
    }

    manifest.music = blobUrl;
    const savedManifest = await writeManifest(manifest);
    await deleteOldMusicBlobIfDifferent(oldUrl, blobUrl);
    return savedManifest;
};

const validateUploadedBlobUrl = (rawUrl) => {
    if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
        return { ok: false, error: 'Thiếu URL file nhạc.' };
    }
    try {
        const parsed = new URL(rawUrl.trim());
        if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('.blob.vercel-storage.com')) {
            return { ok: false, error: 'URL file nhạc không hợp lệ.' };
        }
        const pathname = parsed.pathname.replace(/^\/+/, '');
        if (!isValidMusicPathname(pathname)) {
            return { ok: false, error: 'Đường dẫn file nhạc không hợp lệ.' };
        }
        return { ok: true, url: parsed.toString() };
    } catch {
        return { ok: false, error: 'URL file nhạc không đúng định dạng.' };
    }
};

export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');

    try {
        if (req.method === 'POST') {
            let body;
            try {
                body = parseJsonBody(req);
            } catch {
                return res.status(400).json({ error: 'Dữ liệu gửi lên không đúng định dạng JSON.' });
            }

            if (body?.type !== 'blob.upload-completed') {
                const auth = checkAdminPassword(req);
                if (!auth.ok) {
                    return res.status(auth.code).json({ error: auth.error });
                }
            }

            if (!process.env.BLOB_READ_WRITE_TOKEN) {
                return res.status(503).json({
                    error: 'Chưa cấu hình Vercel Blob (BLOB_READ_WRITE_TOKEN).',
                });
            }

            const callbackUrl = resolveCallbackUrl(req);

            const jsonResponse = await handleUpload({
                body,
                request: req,
                onBeforeGenerateToken: (pathname) => {
                    if (!isValidMusicPathname(pathname)) {
                        throw new Error('Chỉ chấp nhận tải lên tệp nhạc định dạng .mp3.');
                    }

                    return {
                        allowedContentTypes: ALLOWED_MUSIC_CONTENT_TYPES,
                        maximumSizeInBytes: MAX_MUSIC_BYTES,
                        addRandomSuffix: false,
                        allowOverwrite: false,
                        ...(callbackUrl ? { callbackUrl } : {}),
                    };
                },
                onUploadCompleted: async ({ blob }) => {
                    if (!blob?.url) {
                        throw new Error('Không nhận được URL file nhạc từ Vercel Blob.');
                    }
                    await saveMusicUrlToManifest(blob.url);
                },
            });

            return res.status(200).json(jsonResponse);
        }

        if (req.method === 'PUT') {
            const auth = checkAdminPassword(req);
            if (!auth.ok) {
                return res.status(auth.code).json({ error: auth.error });
            }

            if (!process.env.BLOB_READ_WRITE_TOKEN) {
                return res.status(503).json({
                    error: 'Chưa cấu hình Vercel Blob (BLOB_READ_WRITE_TOKEN).',
                });
            }

            let body;
            try {
                body = parseJsonBody(req);
            } catch {
                return res.status(400).json({ error: 'Dữ liệu gửi lên không đúng định dạng JSON.' });
            }

            const validated = validateUploadedBlobUrl(body.url);
            if (!validated.ok) {
                return res.status(400).json({ error: validated.error });
            }

            const meta = await head(validated.url);
            const cleanPath = String(meta?.pathname || '').replace(/^\/+/, '');
            if (!isValidMusicPathname(cleanPath)) {
                return res.status(400).json({ error: 'Tệp nhạc không đúng thư mục hoặc định dạng .mp3.' });
            }
            if (typeof meta.size === 'number' && meta.size > MAX_MUSIC_BYTES) {
                return res.status(413).json({ error: 'Dung lượng tệp nhạc vượt quá giới hạn 30MB.' });
            }
            if (meta.contentType && !ALLOWED_MUSIC_MIME_SET.has(String(meta.contentType).toLowerCase())) {
                return res.status(400).json({ error: 'Chỉ chấp nhận tệp âm thanh MP3.' });
            }

            const savedManifest = await saveMusicUrlToManifest(meta.url);
            return res.status(200).json({
                url: meta.url,
                manifest: savedManifest,
            });
        }

        if (req.method === 'DELETE') {
            const auth = checkAdminPassword(req);
            if (!auth.ok) {
                return res.status(auth.code).json({ error: auth.error });
            }

            const manifest = await readManifest();
            const oldUrl = manifest.music;
            manifest.music = null;
            const savedManifest = await writeManifest(manifest);
            await deleteOldMusicBlobIfDifferent(oldUrl, null);

            return res.status(200).json({
                deleted: true,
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
        const msg = String(err?.message || '');
        if (msg.includes('Missing callback signature') || msg.includes('Invalid callback signature')) {
            return res.status(401).json({ error: 'Chữ ký callback Vercel Blob không hợp lệ.' });
        }
        return res.status(400).json({ error: msg || 'Lỗi xử lý nhạc nền.' });
    }
}
