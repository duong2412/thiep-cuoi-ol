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

        const story = sections.story;
        if (story && typeof story === 'object') {
            const storySection = document.getElementById('story-section');
            if (storySection) {
                if (story.visible === false) {
                    storySection.style.display = 'none';
                    // An ca video de video.js bo qua, khong tai iframe YouTube.
                    document.getElementById('video-love-stroy')?.remove();
                } else {
                    storySection.style.display = '';
                    setTextIfPresent('story-title', story.title);
                    setTextIfPresent('story-item-1-title', story.item1Title);
                    setTextIfPresent('story-item-1-text', story.item1Text);
                    setTextIfPresent('story-item-2-title', story.item2Title);
                    setTextIfPresent('story-item-2-text', story.item2Text);
                    setTextIfPresent('story-item-3-title', story.item3Title);
                    setTextIfPresent('story-item-3-text', story.item3Text);
                }
            }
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
            applyAlbumSlides(manifest);
            applyMusic(manifest);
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
