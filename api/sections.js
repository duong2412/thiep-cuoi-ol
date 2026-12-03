import { readManifest, writeManifest, checkAdminPassword, parseJsonBody, normalizeSections, normalizeLocations } from './photos.js';

const SECTION_FIELDS = {
    blog: ['title', 'quote1Text', 'quote1Author', 'quote2Text', 'quote2Author'],
};

export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');

    try {
        if (req.method === 'GET') {
            const manifest = await readManifest();
            return res.status(200).json({ sections: manifest.sections, locations: manifest.locations });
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
            if (section !== 'blog' && section !== 'locations') {
                return res.status(400).json({ error: 'Mục không hợp lệ (chỉ chấp nhận blog hoặc locations).' });
            }

            const manifest = await readManifest();

            if (section === 'locations') {
                const currentLocations = normalizeLocations(manifest.locations);
                const nextLocations = {
                    groom: {
                        address: typeof body.groomAddress === 'string' ? body.groomAddress : currentLocations.groom.address,
                        mapUrl: typeof body.groomMapUrl === 'string' ? body.groomMapUrl : currentLocations.groom.mapUrl,
                    },
                    bride: {
                        address: typeof body.brideAddress === 'string' ? body.brideAddress : currentLocations.bride.address,
                        mapUrl: typeof body.brideMapUrl === 'string' ? body.brideMapUrl : currentLocations.bride.mapUrl,
                    },
                };

                manifest.locations = normalizeLocations(nextLocations);
                const savedManifest = await writeManifest(manifest);

                return res.status(200).json({
                    section: 'locations',
                    locations: savedManifest.locations,
                    manifest: savedManifest,
                });
            }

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
