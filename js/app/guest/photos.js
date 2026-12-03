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
    const applyAlbumSlides = (manifest) => {
        const carousels = new Set();

        document.querySelectorAll('.carousel-item img[data-photo-slot]').forEach((img) => {
            const slot = img.getAttribute('data-photo-slot');
            if (!slot || !slot.startsWith('album-')) {
                return;
            }

            const item = img.closest('.carousel-item');
            const carousel = item?.closest('.carousel');
            if (!item || !carousel) {
                return;
            }

            carousels.add(carousel);
            if (!resolveSlotUrl(manifest, slot)) {
                item.remove();
            }
        });

        carousels.forEach((carousel) => {
            const indicators = carousel.querySelector('.carousel-indicators');
            if (!indicators) {
                return;
            }

            const items = Array.from(carousel.querySelectorAll('.carousel-inner > .carousel-item'));
            items.forEach((item, index) => {
                item.classList.toggle('active', index === 0);
            });

            const carouselId = carousel.getAttribute('id');
            indicators.replaceChildren(...items.map((_, index) => {
                const button = document.createElement('button');
                button.type = 'button';
                if (carouselId) {
                    button.setAttribute('data-bs-target', `#${carouselId}`);
                }
                button.setAttribute('data-bs-slide-to', String(index));
                button.setAttribute('aria-label', `Ảnh ${index + 1}`);
                if (index === 0) {
                    button.classList.add('active');
                    button.setAttribute('aria-current', 'true');
                }
                return button;
            }));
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
     * @param {string} id
     * @param {string} value
     * @returns {void}
     */
    const setTextIfPresent = (id, value) => {
        if (typeof value !== 'string' || !value.trim()) {
            return;
        }
        const el = document.getElementById(id);
        if (el) {
            el.textContent = value.trim();
        }
    };

    /**
     * @param {string} id
     * @param {string} url
     * @returns {void}
     */
    const setHrefIfValid = (id, url) => {
        if (typeof url !== 'string') {
            return;
        }
        const trimmed = url.trim();
        if (!/^https:\/\/\S/i.test(trimmed)) {
            return;
        }
        const el = document.getElementById(id);
        if (el) {
            el.setAttribute('href', trimmed);
        }
    };

    /**
     * @param {object|null} manifest
     * @returns {void}
     */
    const applyLocations = (manifest) => {
        const locations = manifest?.locations;
        if (!locations || typeof locations !== 'object') {
            return;
        }

        const groom = locations.groom;
        if (groom && typeof groom === 'object') {
            setTextIfPresent('groom-intro-address', groom.address);
            setTextIfPresent('groom-card-address', groom.address);
            setHrefIfValid('groom-map-link', groom.mapUrl);
        }

        const bride = locations.bride;
        if (bride && typeof bride === 'object') {
            setTextIfPresent('bride-intro-address', bride.address);
            setTextIfPresent('bride-card-address', bride.address);
            setHrefIfValid('bride-map-link', bride.mapUrl);
        }
    };

    /**
     * @param {object|null} manifest
     * @returns {void}
     */
    const applyVenues = (manifest) => {
        const venues = manifest?.venues;
        if (!venues || typeof venues !== 'object') {
            return;
        }

        const groom = venues.groom;
        if (groom && typeof groom === 'object') {
            setTextIfPresent('groom-banquet-venue', groom.banquet);
            setTextIfPresent('groom-ceremony-venue', groom.ceremony);
        }

        const bride = venues.bride;
        if (bride && typeof bride === 'object') {
            setTextIfPresent('bride-banquet-venue', bride.banquet);
            setTextIfPresent('bride-ceremony-venue', bride.ceremony);
        }
    };

    /**
     * @param {string} id
     * @param {string} value
     * @returns {void}
     */
    const setCopyAttrIfPresent = (id, value) => {
        if (typeof value !== 'string' || !value.trim()) {
            return;
        }
        const el = document.getElementById(id);
        if (el) {
            el.setAttribute('data-copy', value.trim());
        }
    };

    /**
     * @param {object|null} manifest
     * @returns {void}
     */
    const applyBankInfo = (manifest) => {
        const bankInfo = manifest?.bankInfo;
        if (!bankInfo || typeof bankInfo !== 'object') {
            return;
        }

        const groom = bankInfo.groom;
        if (groom && typeof groom === 'object') {
            setTextIfPresent('groom-holder-name', groom.holder);
            setTextIfPresent('groom-bank-name', groom.bank);
            setTextIfPresent('groom-account-number', groom.account);
            setCopyAttrIfPresent('groom-copy-btn', groom.account);
        }

        const bride = bankInfo.bride;
        if (bride && typeof bride === 'object') {
            setTextIfPresent('bride-holder-name', bride.holder);
            setTextIfPresent('bride-bank-name', bride.bank);
            setTextIfPresent('bride-account-number', bride.account);
            setCopyAttrIfPresent('bride-copy-btn', bride.account);
        }
    };

    /**
     * @param {object|null} manifest
     * @returns {void}
     */
    const applySections = (manifest) => {
        const sections = manifest?.sections;
        if (!sections || typeof sections !== 'object') {
            return;
        }

        const blog = sections.blog;
        if (blog && typeof blog === 'object') {
            const blogSection = document.getElementById('blog-section');
            if (blogSection) {
                if (blog.visible === false) {
                    blogSection.style.display = 'none';
                } else {
                    blogSection.style.display = '';
                    setTextIfPresent('blog-title', blog.title);
                    setTextIfPresent('blog-quote-1-text', blog.quote1Text);
                    setTextIfPresent('blog-quote-1-author', blog.quote1Author);
                    setTextIfPresent('blog-quote-2-text', blog.quote2Text);
                    setTextIfPresent('blog-quote-2-author', blog.quote2Author);
                }
            }
        }
    };

    /**
     * @param {object|null} manifest
     * @returns {void}
     */
    const applyYoutube = (manifest) => {
        const storySection = document.getElementById('story-section');
        const wrap = document.getElementById('video-love-stroy');
        if (!wrap) {
            if (storySection) {
                storySection.style.display = 'none';
            }
            return;
        }

        const rawYoutube = typeof manifest?.youtube === 'string' ? manifest.youtube.trim() : '';
        if (!YOUTUBE_ID_REGEX.test(rawYoutube)) {
            wrap.remove();
            if (storySection) {
                storySection.style.display = 'none';
            }
            return;
        }

        if (storySection) {
            storySection.style.display = '';
        }

        wrap.removeAttribute('data-src');
        wrap.setAttribute('data-video-mode', 'youtube');
        wrap.classList.add('ratio', 'ratio-16x9', 'overflow-hidden', 'shadow-sm');

        const iframe = document.createElement('iframe');
        iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(rawYoutube)}?rel=0&autoplay=1&mute=1`;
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
            applyAlbumSlides(manifest);
            applyMusic(manifest);
            applyLocations(manifest);
            applyVenues(manifest);
            applyBankInfo(manifest);
            applySections(manifest);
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
