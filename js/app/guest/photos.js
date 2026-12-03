export const photos = (() => {
    const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
    const EFFECTS_CANVAS_ID = 'wedding-snow-hearts-canvas';
    const SNOW_COUNT = 40;
    const HEART_COUNT = 12;
    const HEART_COLORS = ['#ff6b8b', '#ff85a1', '#e84a70', '#ff4d6d', '#f472b6'];

    /**
     * @type {object|null}
     */
    let effectState = null;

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
     * @returns {boolean}
     */
    const isReducedMotion = () => {
        return typeof window.matchMedia === 'function'
            && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    };

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} size
     * @returns {void}
     */
    const drawHeartPath = (ctx, size) => {
        const topCurveHeight = size * 0.3;
        ctx.beginPath();
        ctx.moveTo(0, topCurveHeight);
        ctx.bezierCurveTo(0, 0, -size / 2, 0, -size / 2, topCurveHeight);
        ctx.bezierCurveTo(-size / 2, (size + topCurveHeight) / 2, 0, (size + topCurveHeight) / 1.35, 0, size);
        ctx.bezierCurveTo(0, (size + topCurveHeight) / 1.35, size / 2, (size + topCurveHeight) / 2, size / 2, topCurveHeight);
        ctx.bezierCurveTo(size / 2, 0, 0, 0, 0, topCurveHeight);
        ctx.closePath();
    };

    /**
     * @returns {void}
     */
    const stopEffects = () => {
        if (effectState) {
            effectState.active = false;
            if (effectState.rafId !== null) {
                window.cancelAnimationFrame(effectState.rafId);
                effectState.rafId = null;
            }
            window.removeEventListener('resize', effectState.onResize);
            document.removeEventListener('visibilitychange', effectState.onVisibilityChange);
            if (effectState.motionQuery && effectState.onMotionChange) {
                if (typeof effectState.motionQuery.removeEventListener === 'function') {
                    effectState.motionQuery.removeEventListener('change', effectState.onMotionChange);
                } else if (typeof effectState.motionQuery.removeListener === 'function') {
                    effectState.motionQuery.removeListener(effectState.onMotionChange);
                }
            }
            if (effectState.canvas && effectState.canvas.parentNode) {
                effectState.canvas.parentNode.removeChild(effectState.canvas);
            }
            effectState = null;
        }

        const stray = document.getElementById(EFFECTS_CANVAS_ID);
        if (stray && stray.parentNode) {
            stray.parentNode.removeChild(stray);
        }
    };

    /**
     * @returns {void}
     */
    const startEffects = () => {
        if (isReducedMotion()) {
            stopEffects();
            return;
        }

        if (effectState && effectState.active && effectState.canvas && effectState.canvas.isConnected) {
            return;
        }

        stopEffects();

        const canvas = document.createElement('canvas');
        canvas.id = EFFECTS_CANVAS_ID;
        canvas.setAttribute('aria-hidden', 'true');
        canvas.style.position = 'fixed';
        canvas.style.top = '0';
        canvas.style.left = '0';
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        canvas.style.pointerEvents = 'none';
        canvas.style.zIndex = '9999';

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            return;
        }

        document.body.appendChild(canvas);

        let width = window.innerWidth || document.documentElement.clientWidth || 1;
        let height = window.innerHeight || document.documentElement.clientHeight || 1;
        const particles = [];

        for (let i = 0; i < SNOW_COUNT; i++) {
            particles.push({
                type: 'snow',
                x: Math.random() * width,
                y: Math.random() * height,
                radius: 2 + Math.random() * 2.8,
                vy: 18 + Math.random() * 24,
                driftX: (Math.random() - 0.5) * 10,
                swayAmp: 10 + Math.random() * 18,
                swaySpeed: 0.6 + Math.random() * 0.8,
                phase: Math.random() * Math.PI * 2,
                opacity: 0.48 + Math.random() * 0.36,
            });
        }

        for (let i = 0; i < HEART_COUNT; i++) {
            particles.push({
                type: 'heart',
                x: Math.random() * width,
                y: Math.random() * height,
                size: 7 + Math.random() * 5,
                vy: 15 + Math.random() * 18,
                driftX: (Math.random() - 0.5) * 12,
                swayAmp: 12 + Math.random() * 22,
                swaySpeed: 0.55 + Math.random() * 0.75,
                phase: Math.random() * Math.PI * 2,
                rotation: (Math.random() - 0.5) * 0.5,
                rotPhase: Math.random() * Math.PI * 2,
                rotSpeed: 0.7 + Math.random() * 0.9,
                rotAmp: 0.25 + Math.random() * 0.35,
                color: HEART_COLORS[Math.floor(Math.random() * HEART_COLORS.length)],
                opacity: 0.48 + Math.random() * 0.3,
            });
        }

        const onResize = () => {
            const nextWidth = window.innerWidth || document.documentElement.clientWidth || 1;
            const nextHeight = window.innerHeight || document.documentElement.clientHeight || 1;
            const dpr = Math.min(window.devicePixelRatio || 1, 2);

            canvas.width = Math.max(1, Math.floor(nextWidth * dpr));
            canvas.height = Math.max(1, Math.floor(nextHeight * dpr));
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            if (width > 0 && height > 0) {
                const scaleX = nextWidth / width;
                const scaleY = nextHeight / height;
                for (let i = 0; i < particles.length; i++) {
                    particles[i].x *= scaleX;
                    particles[i].y *= scaleY;
                }
            }

            width = nextWidth;
            height = nextHeight;
        };

        const state = {
            active: true,
            canvas,
            rafId: null,
            lastTimestamp: 0,
            onResize,
            onVisibilityChange: null,
            motionQuery: null,
            onMotionChange: null,
        };

        const step = (timestamp) => {
            state.rafId = null;
            if (!state.active || document.hidden) {
                return;
            }

            const dt = state.lastTimestamp > 0
                ? Math.min((timestamp - state.lastTimestamp) / 1000, 0.05)
                : 0.016;
            state.lastTimestamp = timestamp;

            ctx.clearRect(0, 0, width, height);

            for (let i = 0; i < particles.length; i++) {
                const p = particles[i];
                p.y += p.vy * dt;
                p.x += p.driftX * dt;
                p.phase += p.swaySpeed * dt;

                if (p.type === 'heart') {
                    p.rotPhase += p.rotSpeed * dt;
                }

                if (p.y > height + 24) {
                    p.y = -20;
                    p.x = Math.random() * width;
                }
                if (p.x < -30) {
                    p.x = width + 30;
                } else if (p.x > width + 30) {
                    p.x = -30;
                }

                const drawX = p.x + Math.sin(p.phase) * p.swayAmp;

                if (p.type === 'snow') {
                    ctx.save();
                    ctx.globalAlpha = p.opacity;
                    ctx.fillStyle = '#ffffff';
                    ctx.shadowColor = 'rgba(148, 175, 210, 0.55)';
                    ctx.shadowBlur = 4;
                    ctx.beginPath();
                    ctx.arc(drawX, p.y, p.radius, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                } else {
                    const angle = p.rotation + Math.sin(p.rotPhase) * p.rotAmp;
                    ctx.save();
                    ctx.globalAlpha = p.opacity;
                    ctx.translate(drawX, p.y);
                    ctx.rotate(angle);
                    ctx.translate(0, -p.size / 2);
                    ctx.fillStyle = p.color;
                    drawHeartPath(ctx, p.size);
                    ctx.fill();
                    ctx.restore();
                }
            }

            if (state.active && !document.hidden) {
                state.rafId = window.requestAnimationFrame(step);
            }
        };

        const onVisibilityChange = () => {
            if (!state.active) {
                return;
            }
            if (document.hidden) {
                if (state.rafId !== null) {
                    window.cancelAnimationFrame(state.rafId);
                    state.rafId = null;
                }
                return;
            }
            state.lastTimestamp = 0;
            if (state.rafId === null) {
                state.rafId = window.requestAnimationFrame(step);
            }
        };

        const motionQuery = typeof window.matchMedia === 'function'
            ? window.matchMedia('(prefers-reduced-motion: reduce)')
            : null;
        const onMotionChange = (evt) => {
            if (evt.matches) {
                stopEffects();
            }
        };

        state.onVisibilityChange = onVisibilityChange;
        state.motionQuery = motionQuery;
        state.onMotionChange = onMotionChange;
        effectState = state;

        onResize();
        window.addEventListener('resize', onResize);
        document.addEventListener('visibilitychange', onVisibilityChange);
        if (motionQuery) {
            if (typeof motionQuery.addEventListener === 'function') {
                motionQuery.addEventListener('change', onMotionChange);
            } else if (typeof motionQuery.addListener === 'function') {
                motionQuery.addListener(onMotionChange);
            }
        }

        if (!document.hidden) {
            state.rafId = window.requestAnimationFrame(step);
        }
    };

    /**
     * @param {object|null} manifest
     * @returns {void}
     */
    const applyEffects = (manifest) => {
        if (!manifest || typeof manifest !== 'object') {
            stopEffects();
            return;
        }

        const enabled = manifest.effects?.snowHearts !== false;
        if (enabled) {
            startEffects();
            return;
        }

        stopEffects();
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
            applyEffects(manifest);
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
