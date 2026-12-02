export const photos = (() => {
    const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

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
     * @param {object|null} manifest
     * @returns {void}
     */
    const applyPhotos = (manifest) => {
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
    };

    /**
     * @param {object|null} manifest
     * @returns {void}
     */
    const applyMusic = (manifest) => {
        const musicUrl = typeof manifest?.music === 'string' && manifest.music.trim()
            ? manifest.music.trim()
            : null;
        if (musicUrl) {
            document.body.setAttribute('data-audio', musicUrl);
        }
    };

    /**
     * @param {object|null} manifest
     * @returns {void}
     */
    const applyYoutube = (manifest) => {
        const wrap = document.getElementById('video-love-stroy');
        if (!wrap) {
            return;
        }

        const rawYoutube = typeof manifest?.youtube === 'string' ? manifest.youtube.trim() : '';
        if (!YOUTUBE_ID_REGEX.test(rawYoutube)) {
            wrap.remove();
            return;
        }

        wrap.removeAttribute('data-src');
        wrap.setAttribute('data-video-mode', 'youtube');
        wrap.classList.add('ratio', 'ratio-16x9', 'overflow-hidden', 'shadow-sm');

        const iframe = document.createElement('iframe');
        iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(rawYoutube)}?rel=0`;
        iframe.title = 'Video Chuyện Tình Yêu';
        iframe.loading = 'lazy';
        iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
        iframe.referrerPolicy = 'strict-origin-when-cross-origin';
        iframe.allowFullscreen = true;
        iframe.className = 'w-100 h-100 border-0 rounded-4';

        wrap.replaceChildren(iframe);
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
                applyYoutube(null);
                return;
            }

            const manifest = await res.json();
            applyPhotos(manifest);
            applyMusic(manifest);
            applyYoutube(manifest);
        } catch {
            // Keep default images and audio when manifest fetch fails; remove static video container.
            applyYoutube(null);
        } finally {
            clearTimeout(timer);
        }
    };

    return {
        apply,
    };
})();
