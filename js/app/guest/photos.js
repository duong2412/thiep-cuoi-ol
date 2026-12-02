export const photos = (() => {
    /**
     * @param {object} manifest
     * @param {string} slot
     * @returns {string|null}
     */
    const resolveSlotUrl = (manifest, slot) => {
        if (!manifest || typeof manifest !== 'object') {
            return null;
        }

        if (slot.startsWith('album-')) {
            const idx = Number(slot.slice('album-'.length)) - 1;
            const url = Array.isArray(manifest.album) ? manifest.album[idx] : null;
            return typeof url === 'string' && url.trim() ? url.trim() : null;
        }

        const url = manifest[slot];
        return typeof url === 'string' && url.trim() ? url.trim() : null;
    };

    /**
     * @returns {Promise<void>}
     */
    const apply = async () => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);

        try {
            const res = await fetch('/api/photos', {
                cache: 'no-store',
                signal: controller.signal,
            });
            if (!res.ok) {
                return;
            }

            const manifest = await res.json();
            document.querySelectorAll('img[data-photo-slot]').forEach((el) => {
                const slot = el.getAttribute('data-photo-slot');
                if (!slot) {
                    return;
                }
                const url = resolveSlotUrl(manifest, slot);
                if (url) {
                    el.setAttribute('data-src', url);
                    el.style.display = '';
                    return;
                }
                const currentDataSrc = el.getAttribute('data-src') || '';
                if (currentDataSrc.includes('placeholder.webp')) {
                    el.style.display = 'none';
                }
            });
        } catch {
            // Keep default images from data-src when manifest fetch fails.
        } finally {
            clearTimeout(timer);
        }
    };

    return {
        apply,
    };
})();
