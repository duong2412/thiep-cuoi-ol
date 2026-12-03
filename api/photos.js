import { put, del } from '@vercel/blob';

const PHOTOS_KEY = 'wedding:photos';
const MAX_FILE_BYTES = 3 * 1024 * 1024;
const ALBUM_SIZE = 10;
const SINGLE_SLOTS = new Set([
    'background',
    'background-1',
    'background-2',
    'background-3',
    'groom',
    'bride',
    'banner',
    'donate',
    'donate-groom',
]);
const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

const MIME_EXT_MAP = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
};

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

const createDefaultSections = () => ({
    blog: {
        visible: true,
        title: 'Hạnh Phúc Trăm Năm',
        quote1Text: '“Hôn nhân không phải là đích đến, mà là điểm khởi đầu cho một hành trình đẹp nhất mà chúng ta cùng nắm tay nhau đi hết cuộc đời.”',
        quote1Author: '— Vũ Huynh & Quỳnh Như —',
        quote2Text: '“Trăm năm tình viên mãn, bạc đầu nghĩa phu thê.”',
        quote2Author: '— Chúc phúc trăm năm —',
    },
});

const createDefaultLocations = () => ({
    groom: {
        address: 'Số nhà 37 ngõ 40 đường Thường Vệ, Thôn Vài, xã Mỹ Đức, TP Hà Nội',
        mapUrl: 'https://maps.google.com/?q=Nh%C3%A0+V%C4%83n+ho%C3%A1+Th%C3%B4n+V%C3%A0i,+x%C3%A3+M%E1%BB%B9+%C4%90%E1%BB%A9c,+TP+H%C3%A0+N%E1%BB%99i',
    },
    bride: {
        address: 'Thôn Bảy, xã An Nghĩa, tỉnh Phú Thọ',
        mapUrl: 'https://maps.google.com/?q=Khu+h%E1%BA%A1+t%E1%BA%A7ng+th%C3%B4n+B%E1%BA%A3y,+x%C3%A3+An+Ngh%C4%A9a,+t%E1%BB%89nh+Ph%C3%BA+Th%E1%BB%8D',
    },
});

const createDefaultVenues = () => ({
    groom: {
        banquet: 'Tại Nhà văn hoá Thôn Vài, xã Mỹ Đức, TP Hà Nội',
        ceremony: 'Tại Nhà Văn hoá Thôn Vài, xã Mỹ Đức, TP Hà Nội',
    },
    bride: {
        banquet: 'Tại Khu hạ tầng thôn Bảy, xã An Nghĩa, tỉnh Phú Thọ',
        ceremony: 'Tại Khu hạ tầng thôn Bảy, xã An Nghĩa, tỉnh Phú Thọ',
    },
});

const createDefaultBankInfo = () => ({
    groom: {
        bank: 'Vietcombank (VCB)',
        account: '0123456789012',
        holder: 'Vũ Huynh',
    },
    bride: {
        bank: 'Techcombank (TCB)',
        account: '19034567890123',
        holder: 'Quỳnh Như',
    },
});

const createDefaultEffects = () => ({
    snowHearts: true,
});

const cleanSectionText = (value, fallback, maxLength) => {
    if (typeof value !== 'string') {
        return fallback;
    }
    const trimmed = value.trim();
    if (!trimmed) {
        return fallback;
    }
    return trimmed.slice(0, maxLength);
};

const cleanMapUrl = (value, fallback, maxLength) => {
    if (typeof value !== 'string') {
        return fallback;
    }
    const trimmed = value.trim();
    if (!trimmed || !/^https:\/\/\S/i.test(trimmed)) {
        return fallback;
    }
    return trimmed.slice(0, maxLength).replace(/^https:\/\//i, 'https://');
};

const cleanAccountNumber = (value, fallback, maxLength) => {
    if (typeof value !== 'string') {
        return fallback;
    }
    const cleaned = value.trim().replace(/\s+/g, '');
    if (!cleaned) {
        return fallback;
    }
    return cleaned.slice(0, maxLength);
};

const normalizeSections = (raw) => {
    const defaults = createDefaultSections();
    if (!raw || typeof raw !== 'object') {
        return defaults;
    }

    const normalizeOne = (name, fields) => {
        const base = defaults[name];
        const input = raw[name];
        if (!input || typeof input !== 'object') {
            return base;
        }
        const out = { ...base };
        out.visible = typeof input.visible === 'boolean' ? input.visible : true;
        for (const [key, maxLength] of Object.entries(fields)) {
            out[key] = cleanSectionText(input[key], base[key], maxLength);
        }
        return out;
    };

    return {
        blog: normalizeOne('blog', {
            title: 100,
            quote1Text: 500,
            quote1Author: 100,
            quote2Text: 500,
            quote2Author: 100,
        }),
    };
};

const normalizeLocations = (raw) => {
    const defaults = createDefaultLocations();
    if (!raw || typeof raw !== 'object') {
        return defaults;
    }

    const normalizeSide = (side) => {
        const base = defaults[side];
        const input = raw[side];
        if (!input || typeof input !== 'object') {
            return base;
        }
        return {
            address: cleanSectionText(input.address, base.address, 300),
            mapUrl: cleanMapUrl(input.mapUrl, base.mapUrl, 1000),
        };
    };

    return {
        groom: normalizeSide('groom'),
        bride: normalizeSide('bride'),
    };
};

const normalizeVenues = (raw) => {
    const defaults = createDefaultVenues();
    if (!raw || typeof raw !== 'object') {
        return defaults;
    }

    const normalizeSide = (side) => {
        const base = defaults[side];
        const input = raw[side];
        if (!input || typeof input !== 'object') {
            return base;
        }
        return {
            banquet: cleanSectionText(input.banquet, base.banquet, 300),
            ceremony: cleanSectionText(input.ceremony, base.ceremony, 300),
        };
    };

    return {
        groom: normalizeSide('groom'),
        bride: normalizeSide('bride'),
    };
};

const normalizeBankInfo = (raw) => {
    const defaults = createDefaultBankInfo();
    if (!raw || typeof raw !== 'object') {
        return defaults;
    }

    const normalizeSide = (side) => {
        const base = defaults[side];
        const input = raw[side];
        if (!input || typeof input !== 'object') {
            return base;
        }
        return {
            bank: cleanSectionText(input.bank, base.bank, 100),
            account: cleanAccountNumber(input.account, base.account, 30),
            holder: cleanSectionText(input.holder, base.holder, 100),
        };
    };

    return {
        groom: normalizeSide('groom'),
        bride: normalizeSide('bride'),
    };
};

const normalizeEffects = (raw) => {
    const defaults = createDefaultEffects();
    if (!raw || typeof raw !== 'object') {
        return defaults;
    }

    return {
        snowHearts: typeof raw.snowHearts === 'boolean' ? raw.snowHearts : defaults.snowHearts,
    };
};

const createEmptyManifest = () => ({
    background: null,
    'background-1': null,
    'background-2': null,
    'background-3': null,
    groom: null,
    bride: null,
    banner: null,
    donate: null,
    'donate-groom': null,
    album: Array(ALBUM_SIZE).fill(null),
    music: null,
    youtube: null,
    sections: createDefaultSections(),
    locations: createDefaultLocations(),
    venues: createDefaultVenues(),
    bankInfo: createDefaultBankInfo(),
    effects: createDefaultEffects(),
});

const normalizeManifest = (raw) => {
    const base = createEmptyManifest();
    if (!raw || typeof raw !== 'object') {
        return base;
    }

    for (const slot of SINGLE_SLOTS) {
        base[slot] = typeof raw[slot] === 'string' && raw[slot].trim() ? raw[slot].trim() : null;
    }

    if (Array.isArray(raw.album)) {
        for (let i = 0; i < ALBUM_SIZE; i++) {
            const val = raw.album[i];
            base.album[i] = typeof val === 'string' && val.trim() ? val.trim() : null;
        }
    }

    base.music = typeof raw.music === 'string' && raw.music.trim() ? raw.music.trim() : null;
    base.youtube = typeof raw.youtube === 'string' && YOUTUBE_ID_REGEX.test(raw.youtube.trim())
        ? raw.youtube.trim()
        : null;
    base.sections = normalizeSections(raw.sections);
    base.locations = normalizeLocations(raw.locations);
    base.venues = normalizeVenues(raw.venues);
    base.bankInfo = normalizeBankInfo(raw.bankInfo);
    base.effects = normalizeEffects(raw.effects);

    return base;
};

const readManifest = async () => {
    const data = await redisCommand(['GET', PHOTOS_KEY]);
    if (!data || !data.result) {
        return createEmptyManifest();
    }
    try {
        return normalizeManifest(JSON.parse(data.result));
    } catch {
        return createEmptyManifest();
    }
};

const writeManifest = async (manifest) => {
    const normalized = normalizeManifest(manifest);
    await redisCommand(['SET', PHOTOS_KEY, JSON.stringify(normalized)]);
    return normalized;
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

const parseJsonBody = (req) => {
    if (!req.body) {
        return {};
    }
    if (typeof req.body === 'string') {
        return JSON.parse(req.body || '{}');
    }
    return req.body;
};

const validateCategoryAndSlot = (rawCategory, rawSlot) => {
    const category = String(rawCategory || '').trim();
    const slot = String(rawSlot || '').trim();

    if (!category) {
        return { ok: false, error: 'Thiếu danh mục ảnh (category).' };
    }
    if (!slot) {
        return { ok: false, error: 'Thiếu vị trí ảnh (slot).' };
    }

    if (category === 'album') {
        const match = /^album-(?:[1-9]|10)$/.exec(slot);
        if (!match) {
            return { ok: false, error: 'Vị trí ảnh trong album không hợp lệ (chỉ chấp nhận album-1 đến album-10).' };
        }
        return { ok: true, category, slot, albumIndex: Number(slot.slice('album-'.length)) - 1 };
    }

    if (category === 'donate' && (slot === 'donate' || slot === 'donate-groom')) {
        return { ok: true, category, slot, albumIndex: null };
    }

    if (category === 'background-slideshow' && (slot === 'background-1' || slot === 'background-2' || slot === 'background-3')) {
        return { ok: true, category: slot, slot, albumIndex: null };
    }

    if (SINGLE_SLOTS.has(category)) {
        if (slot !== category) {
            return { ok: false, error: `Vị trí ảnh (slot) không khớp với danh mục "${category}".` };
        }
        return { ok: true, category, slot, albumIndex: null };
    }

    return {
        ok: false,
        error: 'Danh mục ảnh không hợp lệ (chỉ chấp nhận background, background-1, background-2, background-3, groom, bride, banner, donate, donate-groom, album).',
    };
};

const hasValidMagicBytes = (buffer, mime) => {
    if (mime === 'image/jpeg' || mime === 'image/jpg') {
        return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }
    if (mime === 'image/png') {
        return buffer.length >= 4 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    }
    if (mime === 'image/gif') {
        return buffer.length >= 4 && buffer.subarray(0, 4).toString('ascii') === 'GIF8';
    }
    if (mime === 'image/webp') {
        return (
            buffer.length >= 12 &&
            buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
            buffer.subarray(8, 12).toString('ascii') === 'WEBP'
        );
    }
    return false;
};

const parseImageDataUrl = (dataUrl) => {
    if (typeof dataUrl !== 'string' || !dataUrl.trim()) {
        return { ok: false, code: 400, error: 'Thiếu dữ liệu ảnh.' };
    }

    const match = /^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i.exec(dataUrl.trim());
    if (!match) {
        return { ok: false, code: 400, error: 'Định dạng ảnh không hợp lệ. Chỉ chấp nhận JPG, JPEG, PNG, WEBP, GIF.' };
    }

    const rawMime = match[1].toLowerCase();
    const contentType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    const ext = MIME_EXT_MAP[rawMime];
    const base64Clean = match[2].replace(/\s+/g, '');
    const buffer = Buffer.from(base64Clean, 'base64');

    if (!buffer || buffer.length === 0) {
        return { ok: false, code: 400, error: 'Dữ liệu ảnh rỗng hoặc không hợp lệ.' };
    }
    if (buffer.length > MAX_FILE_BYTES) {
        return { ok: false, code: 413, error: 'Kích thước ảnh vượt quá giới hạn 3MB.' };
    }
    if (!hasValidMagicBytes(buffer, rawMime)) {
        return { ok: false, code: 400, error: 'Nội dung tệp không khớp với định dạng ảnh cho phép (JPG, JPEG, PNG, WEBP, GIF).' };
    }

    return { ok: true, buffer, contentType, ext };
};

const sanitizeFileName = (rawName, fallbackBase, expectedExt) => {
    const baseInput = String(rawName || '').split(/[\\/]/).pop() || '';
    const lastDot = baseInput.lastIndexOf('.');
    const namePart = lastDot > 0 ? baseInput.slice(0, lastDot) : baseInput;
    const extPart = lastDot > 0 ? baseInput.slice(lastDot + 1).toLowerCase() : '';

    const normalizedName = namePart
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^[-_]+|[-_]+$/g, '')
        .slice(0, 80);

    const allowedExts = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);
    const finalExt = allowedExts.has(extPart) ? extPart : expectedExt;
    const finalBase = normalizedName || fallbackBase;

    return `${finalBase}.${finalExt}`;
};

const getSlotValue = (manifest, target) => {
    if (target.albumIndex !== null) {
        return manifest.album[target.albumIndex];
    }
    return manifest[target.slot];
};

const setSlotValue = (manifest, target, value) => {
    if (target.albumIndex !== null) {
        manifest.album[target.albumIndex] = value;
    } else {
        manifest[target.slot] = value;
    }
};

const isUrlUsedElsewhere = (manifest, target, url) => {
    if (!url) {
        return false;
    }
    for (const slot of SINGLE_SLOTS) {
        if (target.albumIndex === null && target.slot === slot) {
            continue;
        }
        if (manifest[slot] === url) {
            return true;
        }
    }
    for (let i = 0; i < ALBUM_SIZE; i++) {
        if (target.albumIndex === i) {
            continue;
        }
        if (manifest.album[i] === url) {
            return true;
        }
    }
    if (manifest.music === url) {
        return true;
    }
    return false;
};

const deleteOldBlobIfPresent = async (manifest, target, oldUrl) => {
    if (!oldUrl || isUrlUsedElsewhere(manifest, target, oldUrl)) {
        return;
    }
    try {
        await del(oldUrl);
    } catch (err) {
        console.warn('Không thể xóa ảnh cũ trên Vercel Blob:', err?.message || err);
    }
};

export {
    readManifest,
    writeManifest,
    checkAdminPassword,
    parseJsonBody,
    createEmptyManifest,
    normalizeManifest,
    createDefaultSections,
    normalizeSections,
    createDefaultLocations,
    normalizeLocations,
    createDefaultVenues,
    normalizeVenues,
    createDefaultBankInfo,
    normalizeBankInfo,
    createDefaultEffects,
    normalizeEffects,
};

export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');

    try {
        if (req.method === 'GET') {
            const manifest = await readManifest();
            return res.status(200).json(manifest);
        }

        if (req.method === 'POST') {
            const auth = checkAdminPassword(req);
            if (!auth.ok) {
                return res.status(auth.code).json({ error: auth.error });
            }

            if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.VERCEL_OIDC_TOKEN) {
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

            const target = validateCategoryAndSlot(body.category, body.slot);
            if (!target.ok) {
                return res.status(400).json({ error: target.error });
            }

            const parsedImage = parseImageDataUrl(body.dataUrl || body.dataURL);
            if (!parsedImage.ok) {
                return res.status(parsedImage.code).json({ error: parsedImage.error });
            }

            const sanitizedName = sanitizeFileName(body.fileName || body.filename, target.slot, parsedImage.ext);
            const pathname = `${target.category}/${sanitizedName}`;

            const manifest = await readManifest();
            const oldUrl = getSlotValue(manifest, target);
            await deleteOldBlobIfPresent(manifest, target, oldUrl);

            const blob = await put(pathname, parsedImage.buffer, {
                access: 'public',
                addRandomSuffix: false,
                allowOverwrite: true,
                contentType: parsedImage.contentType,
            });

            setSlotValue(manifest, target, blob.url);
            const savedManifest = await writeManifest(manifest);

            return res.status(200).json({
                url: blob.url,
                category: target.category,
                slot: target.slot,
                manifest: savedManifest,
            });
        }

        if (req.method === 'DELETE') {
            const auth = checkAdminPassword(req);
            if (!auth.ok) {
                return res.status(auth.code).json({ error: auth.error });
            }

            let body = {};
            try {
                body = parseJsonBody(req);
            } catch {
                return res.status(400).json({ error: 'Dữ liệu gửi lên không đúng định dạng JSON.' });
            }

            const category = body.category ?? req.query?.category;
            const slot = body.slot ?? req.query?.slot;
            const target = validateCategoryAndSlot(category, slot);
            if (!target.ok) {
                return res.status(400).json({ error: target.error });
            }

            const manifest = await readManifest();
            const oldUrl = getSlotValue(manifest, target);
            await deleteOldBlobIfPresent(manifest, target, oldUrl);

            setSlotValue(manifest, target, null);
            const savedManifest = await writeManifest(manifest);

            return res.status(200).json({
                deleted: true,
                category: target.category,
                slot: target.slot,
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
