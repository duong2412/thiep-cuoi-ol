import { video } from './video.js';
import { image } from './image.js';
import { photos } from './photos.js';
import { audio } from './audio.js';
import { progress } from './progress.js';
import { util } from '../../common/util.js';
import { bs } from '../../libs/bootstrap.js';
import { loader } from '../../libs/loader.js';
import { theme } from '../../common/theme.js';
import { lang } from '../../common/language.js';
import { storage } from '../../common/storage.js';
import { session } from '../../common/session.js';
import { offline } from '../../common/offline.js';
import { comment } from '../components/comment.js';
import * as confetti from '../../libs/confetti.js';
import { pool } from '../../connection/request.js';

export const guest = (() => {

    /**
     * @type {ReturnType<typeof storage>|null}
     */
    let information = null;

    /**
     * @type {ReturnType<typeof storage>|null}
     */
    let config = null;

    /**
     * @returns {void}
     */
    const countDownDate = () => {
        const count = (new Date(document.body.getAttribute('data-time').replace(' ', 'T'))).getTime();

        /**
         * @param {number} num 
         * @returns {string}
         */
        const pad = (num) => num < 10 ? `0${num}` : `${num}`;

        const day = document.getElementById('day');
        const hour = document.getElementById('hour');
        const minute = document.getElementById('minute');
        const second = document.getElementById('second');

        const updateCountdown = () => {
            const distance = Math.abs(count - Date.now());

            day.textContent = pad(Math.floor(distance / (1000 * 60 * 60 * 24)));
            hour.textContent = pad(Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)));
            minute.textContent = pad(Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60)));
            second.textContent = pad(Math.floor((distance % (1000 * 60)) / 1000));

            util.timeOut(updateCountdown, 1000 - (Date.now() % 1000));
        };

        util.timeOut(updateCountdown);
    };

    /**
     * @returns {void}
     */
    const showGuestName = () => {
        /**
         * Make sure "to=" is the last query string.
         * Ex. ulems.my.id/?id=some-uuid-here&to=name
         */
        const raw = window.location.search.split('to=');
        let name = null;

        if (raw.length > 1 && raw[1].length >= 1) {
            name = window.decodeURIComponent(raw[1]);
        }

        if (name) {
            const guestName = document.getElementById('guest-name');
            const div = document.createElement('div');
            div.classList.add('m-2');

            const template = `<small class="mt-0 mb-1 mx-0 p-0">${util.escapeHtml(guestName?.getAttribute('data-message'))}</small><p class="m-0 p-0" style="font-size: 1.25rem">${util.escapeHtml(name)}</p>`;
            util.safeInnerHTML(div, template);

            guestName?.appendChild(div);
        }

        const form = document.getElementById('form-name');
        if (form) {
            form.value = information.get('name') ?? name;
        }
    };

    /**
     * @returns {Promise<void>}
     */
    const slide = async () => {
        const interval = 6000;
        const rootEl = document.getElementById('root');
        if (!rootEl) {
            return;
        }

        rootEl.dispatchEvent(new Event('undangan.slide.stop'));

        const desktopEl = rootEl.querySelector('.d-sm-block');
        const mobileEl = document.getElementById('mobile-bg-slideshow');
        const isDesktopVisible = desktopEl && window.getComputedStyle(desktopEl).display !== 'none';
        const isMobileVisible = mobileEl && window.getComputedStyle(mobileEl).display !== 'none';

        const slides = isDesktopVisible
            ? document.querySelectorAll('.slide-desktop')
            : isMobileVisible
                ? document.querySelectorAll('.slide-mobile')
                : null;

        if (!slides || slides.length === 0) {
            return;
        }

        slides.forEach((s) => {
            s.style.opacity = '0';
            s.classList.remove('slide-desktop-active');
        });

        if (slides.length === 1) {
            await util.changeOpacity(slides[0], true);
            return;
        }

        let index = 0;
        for (const [i, s] of slides.entries()) {
            if (i === index) {
                s.classList.add('slide-desktop-active');
                await util.changeOpacity(s, true);
                break;
            }
        }

        let run = true;
        const nextSlide = async () => {
            if (!run) {
                return false;
            }
            await util.changeOpacity(slides[index], false);
            slides[index].classList.remove('slide-desktop-active');

            index = (index + 1) % slides.length;

            if (run) {
                slides[index].classList.add('slide-desktop-active');
                await util.changeOpacity(slides[index], true);
            }

            return run;
        };

        rootEl.addEventListener('undangan.slide.stop', () => {
            run = false;
        }, { once: true });

        const loop = async () => {
            if (await nextSlide()) {
                util.timeOut(loop, interval);
            }
        };

        util.timeOut(loop, interval);
    };

    /**
     * @param {HTMLButtonElement} button
     * @returns {void}
     */
    const open = (button) => {
        button.disabled = true;
        document.body.scrollIntoView({ behavior: 'instant' });
        document.getElementById('root').classList.remove('opacity-0');

        if (theme.isAutoMode()) {
            document.getElementById('button-theme').classList.remove('d-none');
        }

        slide();
        theme.spyTop();

        confetti.basicAnimation();
        util.timeOut(confetti.openAnimation, 1500);

        document.dispatchEvent(new Event('undangan.open'));
        util.changeOpacity(document.getElementById('welcome'), false).then((el) => el.remove());
    };

    /**
     * @param {HTMLImageElement} img
     * @returns {void}
     */
    const modal = (img) => {
        document.getElementById('button-modal-click').setAttribute('href', img.src);
        document.getElementById('button-modal-download').setAttribute('data-src', img.src);

        const i = document.getElementById('show-modal-image');
        i.src = img.src;
        i.width = img.width;
        i.height = img.height;
        bs.modal('modal-image').show();
    };

    /**
     * @returns {void}
     */
    const modalImageClick = () => {
        document.getElementById('show-modal-image').addEventListener('click', (e) => {
            const abs = e.currentTarget.parentNode.querySelector('.position-absolute');

            abs.classList.contains('d-none')
                ? abs.classList.replace('d-none', 'd-flex')
                : abs.classList.replace('d-flex', 'd-none');
        });
    };

    /**
     * @param {HTMLDivElement} div 
     * @returns {void}
     */
    const showStory = (div) => {
        if (navigator.vibrate) {
            navigator.vibrate(500);
        }

        confetti.tapTapAnimation(div, 100);
        util.changeOpacity(div, false).then((e) => e.remove());
    };

    /**
     * @returns {void}
     */
    const closeInformation = () => information.set('info', true);

    /**
     * @returns {void}
     */
    const normalizeArabicFont = () => {
        document.querySelectorAll('.font-arabic').forEach((el) => {
            el.innerHTML = String(el.innerHTML).normalize('NFC');
        });
    };

    /**
     * @returns {void}
     */
    const animateSvg = () => {
        document.querySelectorAll('svg').forEach((el) => {
            if (el.hasAttribute('data-class')) {
                util.timeOut(() => el.classList.add(el.getAttribute('data-class')), parseInt(el.getAttribute('data-time')));
            }
        });
    };

    /**
     * @returns {void}
     */
    const buildGoogleCalendar = () => {
        /**
         * @param {string} d 
         * @returns {string}
         */
        const formatDate = (d) => (new Date(d.replace(' ', 'T') + ':00Z')).toISOString().replace(/[-:]/g, '').split('.').shift();

        const url = new URL('https://calendar.google.com/calendar/render');
        const data = new URLSearchParams({
            action: 'TEMPLATE',
            text: 'Lễ Thành Hôn Vũ Huynh & Quỳnh Như',
            dates: `${formatDate('2026-12-28 10:00')}/${formatDate('2026-12-28 12:00')}`,
            details: 'Trân trọng kính mời Quý khách đến chung vui trong ngày trọng đại của Vũ Huynh & Quỳnh Như.\n- Thời gian ăn cỗ: 16 giờ ngày 27/12/2026 (tức ngày 19/11 ÂL), tại Nhà văn hoá Thôn Vài, xã Mỹ Đức, TP Hà Nội\n- Hôn lễ tổ chức hồi: 10 giờ ngày 28/12/2026 (tức ngày 20/11 ÂL) tại Nhà Văn hoá Thôn Vài, xã Mỹ Đức, TP Hà Nội\n- Địa chỉ nhà trai: Số nhà 37 ngõ 40 đường Thường Vệ, Thôn Vài, xã Mỹ Đức, TP Hà Nội\n- Nhà Gái - Tiệc cưới chung vui: 16 giờ ngày 27/12/2026 (tức ngày 19/11 ÂL), tại Khu hạ tầng thôn Bảy, xã An Nghĩa, tỉnh Phú Thọ\n- Nhà Gái - Lễ thành hôn: 8 giờ ngày 28/12/2026 (tức ngày 20/11 ÂL), tại Khu hạ tầng thôn Bảy, xã An Nghĩa, tỉnh Phú Thọ',
            location: 'Nhà Văn hoá Thôn Vài, xã Mỹ Đức, TP Hà Nội',
            ctz: config.get('tz') || 'Asia/Ho_Chi_Minh',
        });

        url.search = data.toString();
        document.querySelector('#home button')?.addEventListener('click', () => window.open(url, '_blank'));
    };

    /**
     * @returns {object}
     */
    const loaderLibs = () => {
        progress.add();

        /**
         * @param {{aos: boolean, confetti: boolean}} opt
         * @returns {void}
         */
        const load = (opt) => {
            loader(opt)
                .then(() => progress.complete('libs'))
                .catch(() => progress.invalid('libs'));
        };

        return {
            load,
        };
    };

    /**
     * @returns {boolean}
     */
    const isBrideFirstDomain = () => {
        const hostname = window.location?.hostname?.toLowerCase() ?? '';
        return hostname.startsWith('quynhnhu-');
    };

    /**
     * @param {Element|null} first
     * @param {Element|null} second
     * @returns {boolean}
     */
    const swapSiblingElements = (first, second) => {
        if (!first || !second || first === second || !first.parentNode || first.parentNode !== second.parentNode) {
            return false;
        }

        if (!(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING)) {
            return false;
        }

        const parent = first.parentNode;
        const firstNext = first.nextSibling;
        const secondNext = second.nextSibling;

        if (firstNext === second) {
            parent.insertBefore(second, first);
            return true;
        }

        parent.insertBefore(second, firstNext);
        parent.insertBefore(first, secondNext);
        return true;
    };

    /**
     * @param {Element|null} el
     * @param {'fade-left'|'fade-right'} direction
     * @returns {void}
     */
    const setHorizontalAos = (el, direction) => {
        const current = el?.getAttribute('data-aos');
        if (current === 'fade-left' || current === 'fade-right') {
            el.setAttribute('data-aos', direction);
        }
    };

    /**
     * @returns {void}
     */
    const applyCoupleNameOrder = () => {
        if (!isBrideFirstDomain()) {
            return;
        }

        const defaultName = 'Vũ Huynh & Quỳnh Như';
        const brideFirstName = 'Quỳnh Như & Vũ Huynh';

        if (typeof document.title === 'string' && document.title.includes(defaultName)) {
            document.title = document.title.replaceAll(defaultName, brideFirstName);
        }

        document.querySelectorAll('.font-esthetic, #blog-quote-1-author').forEach((el) => {
            el.childNodes.forEach((node) => {
                if (node.nodeType === Node.TEXT_NODE && node.nodeValue?.includes(defaultName)) {
                    node.nodeValue = node.nodeValue.replaceAll(defaultName, brideFirstName);
                }
            });
        });
    };

    /**
     * @returns {void}
     */
    const applyCoupleSectionOrder = () => {
        if (!isBrideFirstDomain()) {
            return;
        }

        let changed = false;

        const brideSection = document.getElementById('bride');
        if (brideSection) {
            const groomAnchor = brideSection.querySelector('[data-photo-slot="groom"], #groom-intro-address');
            const brideAnchor = brideSection.querySelector('[data-photo-slot="bride"], #bride-intro-address');
            const groomBlock = groomAnchor?.closest('.position-relative') ?? null;
            const brideBlock = brideAnchor?.closest('.position-relative') ?? null;

            if (groomBlock && brideBlock && brideSection.contains(groomBlock) && brideSection.contains(brideBlock)) {
                if (swapSiblingElements(groomBlock, brideBlock)) {
                    changed = true;
                }

                setHorizontalAos(brideAnchor?.closest('[data-aos]') ?? brideBlock.querySelector('[data-aos]'), 'fade-right');
                setHorizontalAos(groomAnchor?.closest('[data-aos]') ?? groomBlock.querySelector('[data-aos]'), 'fade-left');
            }
        }

        const weddingDateSection = document.getElementById('wedding-date');
        if (weddingDateSection) {
            const groomScheduleAnchor = weddingDateSection.querySelector('#groom-card-address, #groom-banquet-venue, #groom-map-link');
            const brideScheduleAnchor = weddingDateSection.querySelector('#bride-card-address, #bride-banquet-venue, #bride-map-link');
            const groomCard = groomScheduleAnchor?.closest('.row > div') ?? null;
            const brideCard = brideScheduleAnchor?.closest('.row > div') ?? null;

            if (groomCard && brideCard && weddingDateSection.contains(groomCard) && weddingDateSection.contains(brideCard)) {
                if (swapSiblingElements(groomCard, brideCard)) {
                    changed = true;
                }

                setHorizontalAos(brideCard, 'fade-right');
                setHorizontalAos(groomCard, 'fade-left');
            }
        }

        const giftSection = document.getElementById('gift');
        if (giftSection) {
            const groomGiftAnchor = giftSection.querySelector('#groom-holder-name, #groom-bank-name, #groom-account-number, #groom-copy-btn');
            const brideGiftAnchor = giftSection.querySelector('#bride-holder-name, #bride-bank-name, #bride-account-number, #bride-copy-btn');
            const groomGiftCard = groomGiftAnchor?.closest('#gift > .container > div, .bg-theme-auto') ?? null;
            const brideGiftCard = brideGiftAnchor?.closest('#gift > .container > div, .bg-theme-auto') ?? null;

            if (groomGiftCard && brideGiftCard && giftSection.contains(groomGiftCard) && giftSection.contains(brideGiftCard)) {
                if (swapSiblingElements(groomGiftCard, brideGiftCard)) {
                    changed = true;
                }

                setHorizontalAos(brideGiftCard, 'fade-right');
                setHorizontalAos(groomGiftCard, 'fade-left');
            }
        }

        if (changed && typeof window.AOS?.refreshHard === 'function') {
            window.AOS.refreshHard();
        }
    };

    /**
     * @returns {Promise<void>}
     */
    const booting = async () => {
        applyCoupleNameOrder();
        applyCoupleSectionOrder();
        animateSvg();
        countDownDate();
        showGuestName();
        modalImageClick();
        normalizeArabicFont();
        buildGoogleCalendar();

        if (information.has('presence')) {
            document.getElementById('form-presence').value = information.get('presence') ? '1' : '2';
        }

        if (information.get('info')) {
            document.getElementById('information')?.remove();
        }

        // wait until welcome screen is show.
        await util.changeOpacity(document.getElementById('welcome'), true);

        // remove loading screen and show welcome screen.
        await util.changeOpacity(document.getElementById('loading'), false).then((el) => el.remove());
    };

    /**
     * @returns {void}
     */
    const initLocalGuestbook = () => {
        const storageKey = 'wedding_local_wishes_v1';
        let useServerApi = false;

        const defaultWishes = [
            {
                name: 'Minh Tuấn',
                presence: true,
                comment: 'Chúc hai bạn trăm năm hạnh phúc, luôn yêu thương và đồng hành cùng nhau trên mọi chặng đường!',
                createdAt: 'Vừa xong',
            },
            {
                name: 'Thu Trang',
                presence: true,
                comment: 'Đẹp đôi quá trời ơi! Hẹn gặp hai bạn trong ngày trọng đại nhé 💕',
                createdAt: '10 phút trước',
            },
        ];

        const getLocalWishes = () => {
            try {
                const raw = localStorage.getItem(storageKey);
                if (raw) {
                    return JSON.parse(raw);
                }
            } catch {
                // ignore storage errors
            }
            return defaultWishes;
        };

        const renderWishes = (wishes) => {
            const container = document.getElementById('comments');
            if (!container) {
                return;
            }
            if (!wishes || wishes.length === 0) {
                util.safeInnerHTML(
                    container,
                    '<div class="text-center p-4 mx-0 mt-0 mb-3 bg-theme-auto rounded-4 shadow"><p class="fw-bold p-0 m-0" style="font-size: 0.95rem;">💌 Hãy là người đầu tiên gửi lời chúc đến Vũ Huynh &amp; Quỳnh Như nhé!</p></div>'
                );
                return;
            }
            const html = wishes.map((w) => `
                <div class="bg-theme-auto shadow p-3 mx-0 mt-0 mb-3 rounded-4">
                    <div class="d-flex justify-content-between align-items-center">
                        <p class="text-theme-auto text-truncate m-0 p-0" style="font-size: 0.95rem;">
                            <strong class="me-1">${util.escapeHtml(w.name)}</strong>
                            <i class="fa-solid ${w.presence ? 'fa-circle-check text-success' : 'fa-circle-xmark text-danger'}"></i>
                        </p>
                        <small class="text-theme-auto m-0 p-0" style="font-size: 0.75rem;">${util.escapeHtml(w.createdAt || '')}</small>
                    </div>
                    <hr class="my-1">
                    <p dir="auto" class="text-theme-auto my-1 mx-0 p-0" style="white-space: pre-wrap !important; font-size: 0.95rem;">${util.escapeHtml(w.comment)}</p>
                </div>
            `).join('');
            util.safeInnerHTML(container, html);
        };

        const loadWishes = async () => {
            try {
                const res = await fetch('/api/wishes', { cache: 'no-store' });
                if (res.ok) {
                    const data = await res.json();
                    useServerApi = true;
                    renderWishes(data.wishes || []);
                    return;
                }
            } catch {
                // fallback to local demo mode when running without Vercel API
            }
            useServerApi = false;
            renderWishes(getLocalWishes());
        };

        // Hide GIF button (requires external Tenor key)
        document.querySelector('#comment-form-default button[aria-label="button gif"]')?.classList.add('d-none');

        // Wire send button
        const sendBtn = document.querySelector('#comment button[onclick*="undangan.comment.send"]');
        if (sendBtn) {
            sendBtn.removeAttribute('onclick');
            sendBtn.addEventListener('click', async () => {
                const nameEl = document.getElementById('form-name');
                const presenceEl = document.getElementById('form-presence');
                const commentEl = document.getElementById('form-comment');

                const nameVal = nameEl?.value?.trim() || '';
                const commentVal = commentEl?.value?.trim() || '';

                if (!nameVal) {
                    util.notify('Vui lòng nhập họ tên của bạn.').warning();
                    return;
                }
                if (presenceEl && presenceEl.value === '0') {
                    util.notify('Vui lòng chọn trạng thái tham dự.').warning();
                    return;
                }
                if (!commentVal) {
                    util.notify('Vui lòng nhập lời chúc phúc.').warning();
                    return;
                }

                const presenceVal = presenceEl ? presenceEl.value === '1' : true;
                const btnState = util.disableButton(sendBtn, 'Đang gửi...');

                if (useServerApi) {
                    try {
                        const res = await fetch('/api/wishes', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                name: nameVal,
                                presence: presenceVal,
                                comment: commentVal,
                            }),
                        });
                        const data = await res.json();
                        if (!res.ok) {
                            util.notify(data.error || 'Gửi lời chúc thất bại.').error();
                            btnState.restore();
                            return;
                        }
                        if (commentEl) {
                            commentEl.value = '';
                        }
                        await loadWishes();
                        btnState.restore();
                        return;
                    } catch {
                        util.notify('Lỗi mạng, vui lòng thử lại.').error();
                        btnState.restore();
                        return;
                    }
                }

                const now = new Date();
                const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
                const next = [
                    {
                        name: nameVal,
                        presence: presenceVal,
                        comment: commentVal,
                        createdAt: `Hôm nay, ${timeStr}`,
                    },
                    ...getLocalWishes(),
                ];

                try {
                    localStorage.setItem(storageKey, JSON.stringify(next));
                } catch {
                    // ignore storage errors
                }

                if (commentEl) {
                    commentEl.value = '';
                }
                renderWishes(next);
                btnState.restore();
            });
        }

        loadWishes();
    };

    /**
     * @returns {void}
     */
    const pageLoaded = () => {
        lang.init();
        offline.init();
        comment.init();
        progress.init();

        config = storage('config');
        information = storage('information');

        const vid = video.init();
        const img = image.init();
        const aud = audio.init();
        const lib = loaderLibs();
        const token = document.body.getAttribute('data-key');
        const params = new URLSearchParams(window.location.search);

        window.addEventListener('resize', util.debounce(slide));
        document.addEventListener('undangan.progress.done', () => {
            aud.load();
            booting().then(() => img.loadDeferred());
        }, { once: true });
        document.addEventListener('hide.bs.modal', () => document.activeElement?.blur());
        document.getElementById('button-modal-download').addEventListener('click', (e) => {
            img.download(e.currentTarget.getAttribute('data-src'));
        });

        if (!token || token.length <= 0) {
            initLocalGuestbook();

            photos.apply().finally(() => {
                img.load();
                vid.load();
            });
            lib.load({ confetti: document.body.getAttribute('data-confetti') === 'true' });
        }

        if (token && token.length > 0) {
            // add 2 progress for config and comment.
            // before img.load();
            progress.add();
            progress.add();

            const manifestPromise = photos.apply();

            // if don't have data-src.
            if (!img.hasDataSrc()) {
                manifestPromise.finally(() => img.load());
            }

            session.guest(params.get('k') ?? token).then(({ data }) => {
                document.dispatchEvent(new Event('undangan.session'));
                progress.complete('config');

                manifestPromise.finally(() => {
                    if (img.hasDataSrc()) {
                        img.load();
                    }

                    vid.load();
                });

                lib.load({ confetti: data.is_confetti_animation });

                comment.show()
                    .then(() => progress.complete('comment'))
                    .catch(() => progress.invalid('comment'));

            }).catch(() => progress.invalid('config'));
        }
    };

    /**
     * @returns {object}
     */
    const init = () => {
        applyCoupleNameOrder();
        applyCoupleSectionOrder();
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                applyCoupleNameOrder();
                applyCoupleSectionOrder();
            }, { once: true });
        }

        theme.init();
        session.init();

        if (session.isAdmin()) {
            storage('user').clear();
            storage('owns').clear();
            storage('likes').clear();
            storage('session').clear();
            storage('comment').clear();
        }

        window.addEventListener('load', () => {
            pool.init(pageLoaded, [
                'image',
                'video',
                'libs',
                'gif',
            ]);
        });

        return {
            util,
            theme,
            comment,
            guest: {
                open,
                modal,
                showStory,
                closeInformation,
            },
        };
    };

    return {
        init,
    };
})();