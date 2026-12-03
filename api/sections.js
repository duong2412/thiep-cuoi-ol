import { readManifest, writeManifest, checkAdminPassword, parseJsonBody, normalizeSections, normalizeLocations, normalizeVenues, normalizeBankInfo, normalizeEffects } from './photos.js';

const SECTION_FIELDS = {
    blog: ['title', 'quote1Text', 'quote1Author', 'quote2Text', 'quote2Author'],
};

export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');

    try {
        if (req.method === 'GET') {
            const manifest = await readManifest();
            return res.status(200).json({
                sections: manifest.sections,
                locations: manifest.locations,
                venues: manifest.venues,
                bankInfo: manifest.bankInfo,
                effects: manifest.effects,
            });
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
            if (section !== 'blog' && section !== 'locations' && section !== 'venues' && section !== 'bank' && section !== 'effects') {
                return res.status(400).json({ error: 'Mục không hợp lệ (chỉ chấp nhận blog, locations, venues, bank hoặc effects).' });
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

            if (section === 'venues') {
                const currentVenues = normalizeVenues(manifest.venues);
                const pick = (flatVal, nestedVal, fallback) => {
                    if (typeof flatVal === 'string') {
                        return flatVal;
                    }
                    if (typeof nestedVal === 'string') {
                        return nestedVal;
                    }
                    return fallback;
                };
                const groomInput = body.groom && typeof body.groom === 'object'
                    ? body.groom
                    : (body.venues?.groom && typeof body.venues.groom === 'object' ? body.venues.groom : null);
                const brideInput = body.bride && typeof body.bride === 'object'
                    ? body.bride
                    : (body.venues?.bride && typeof body.venues.bride === 'object' ? body.venues.bride : null);

                const nextVenues = {
                    groom: {
                        banquet: pick(body.groomBanquet, groomInput?.banquet, currentVenues.groom.banquet),
                        ceremony: pick(body.groomCeremony, groomInput?.ceremony, currentVenues.groom.ceremony),
                    },
                    bride: {
                        banquet: pick(body.brideBanquet, brideInput?.banquet, currentVenues.bride.banquet),
                        ceremony: pick(body.brideCeremony, brideInput?.ceremony, currentVenues.bride.ceremony),
                    },
                };

                manifest.venues = normalizeVenues(nextVenues);
                const savedManifest = await writeManifest(manifest);

                return res.status(200).json({
                    section: 'venues',
                    venues: savedManifest.venues,
                    manifest: savedManifest,
                });
            }

            if (section === 'bank') {
                const currentBankInfo = normalizeBankInfo(manifest.bankInfo);
                const pick = (flatVal, nestedVal, fallback) => {
                    if (typeof flatVal === 'string') {
                        return flatVal;
                    }
                    if (typeof nestedVal === 'string') {
                        return nestedVal;
                    }
                    return fallback;
                };
                const groomInput = body.groom && typeof body.groom === 'object'
                    ? body.groom
                    : (body.bankInfo?.groom && typeof body.bankInfo.groom === 'object' ? body.bankInfo.groom : null);
                const brideInput = body.bride && typeof body.bride === 'object'
                    ? body.bride
                    : (body.bankInfo?.bride && typeof body.bankInfo.bride === 'object' ? body.bankInfo.bride : null);

                const nextBankInfo = {
                    groom: {
                        bank: pick(body.groomBank, groomInput?.bank, currentBankInfo.groom.bank),
                        account: pick(body.groomAccount, groomInput?.account, currentBankInfo.groom.account),
                        holder: pick(body.groomHolder, groomInput?.holder, currentBankInfo.groom.holder),
                    },
                    bride: {
                        bank: pick(body.brideBank, brideInput?.bank, currentBankInfo.bride.bank),
                        account: pick(body.brideAccount, brideInput?.account, currentBankInfo.bride.account),
                        holder: pick(body.brideHolder, brideInput?.holder, currentBankInfo.bride.holder),
                    },
                };

                manifest.bankInfo = normalizeBankInfo(nextBankInfo);
                const savedManifest = await writeManifest(manifest);

                return res.status(200).json({
                    section: 'bank',
                    bankInfo: savedManifest.bankInfo,
                    manifest: savedManifest,
                });
            }

            if (section === 'effects') {
                const currentEffects = normalizeEffects(manifest.effects);
                const nextEffects = {
                    ...currentEffects,
                    snowHearts: typeof body.snowHearts === 'boolean'
                        ? body.snowHearts
                        : (typeof body.effects?.snowHearts === 'boolean' ? body.effects.snowHearts : currentEffects.snowHearts),
                };

                manifest.effects = normalizeEffects(nextEffects);
                const savedManifest = await writeManifest(manifest);

                return res.status(200).json({
                    section: 'effects',
                    effects: savedManifest.effects,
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
