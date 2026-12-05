import { progress } from './progress.js';
import { cache } from '../../connection/cache.js';

export const image = (() => {

    /**
     * @type {NodeListOf<HTMLImageElement>|null}
     */
    let images = null;

    /**
     * @type {HTMLImageElement[]}
     */
    let criticalImages = [];

    /**
     * @type {ReturnType<typeof cache>|null}
     */
    let c = null;

    /**
     * @param {HTMLImageElement} el
     * @returns {boolean}
     */
    const isCritical = (el) => {
        const slot = el.getAttribute('data-photo-slot');
        if (slot) {
            return slot === 'background';
        }

        return el.hasAttribute('fetchpriority');
    };

    /**
     * @param {string} src 
     * @returns {Promise<HTMLImageElement>}
     */
    const loadedImage = (src) => new Promise((res, rej) => {
        const i = new Image();
        i.onload = () => res(i);
        i.onerror = rej;
        i.src = src;
    });

    /**
     * @param {HTMLImageElement} el 
     * @param {string} src 
     * @param {boolean} [trackProgress=true]
     * @returns {Promise<void>}
     */
    const appendImage = (el, src, trackProgress = true) => loadedImage(src).then((img) => {
        el.width = img.naturalWidth;
        el.height = img.naturalHeight;
        el.classList.remove('opacity-0');
        el.src = img.src;
        img.remove();

        if (trackProgress) {
            progress.complete('image');
        }
    }).catch((err) => {
        console.error(err);
        if (trackProgress) {
            progress.invalid('image');
        }
    });

    /**
     * @param {HTMLImageElement} el 
     * @param {object[]} items
     * @param {boolean} [trackProgress=true]
     * @returns {void}
     */
    const getByFetch = (el, items, trackProgress = true) => {
        items.push({
            url: el.getAttribute('data-src'),
            res: (url) => appendImage(el, url, trackProgress),
            rej: (err) => {
                console.error(err);
                if (trackProgress) {
                    progress.invalid('image');
                }
            },
        });
    };

    /**
     * @param {HTMLImageElement} el 
     * @param {boolean} [trackProgress=true]
     * @returns {void}
     */
    const getByDefault = (el, trackProgress = true) => {
        if (!trackProgress) {
            return;
        }

        el.onerror = () => progress.invalid('image');
        el.onload = () => {
            el.width = el.naturalWidth;
            el.height = el.naturalHeight;
            progress.complete('image');
        };

        if (el.complete && el.naturalWidth !== 0 && el.naturalHeight !== 0) {
            progress.complete('image');
        } else if (el.complete) {
            progress.invalid('image');
        }
    };

    /**
     * @param {HTMLImageElement[]} list
     * @param {boolean} [trackProgress=true]
     * @returns {Promise<void>}
     */
    const runList = async (list, trackProgress = true) => {
        const items = [];
        list.forEach((el) => el.hasAttribute('data-src') ? getByFetch(el, items, trackProgress) : getByDefault(el, trackProgress));
        await c.run(items, trackProgress ? progress.getAbort() : null);
    };

    /**
     * @returns {boolean}
     */
    const hasDataSrc = () => Array.from(images).some((i) => i.hasAttribute('data-src'));

    /**
     * @returns {Promise<void>}
     */
    const load = async () => {
        await runList(criticalImages.filter((el) => el.hasAttribute('fetchpriority')), true);
        await runList(criticalImages.filter((el) => !el.hasAttribute('fetchpriority')), true);
    };

    /**
     * @returns {Promise<void>}
     */
    const loadDeferred = async () => {
        const deferredImages = Array.from(images).filter((el) => !isCritical(el) && el.isConnected);
        await runList(deferredImages, false);
    };

    /**
     * @param {string} blobUrl 
     * @returns {void}
     */
    const download = (blobUrl) => {
        c.download(blobUrl, `${window.location.hostname}_image_${Date.now()}`);
    };

    /**
     * @returns {object}
     */
    const init = () => {
        c = cache('image').withForceCache();
        images = document.querySelectorAll('img');
        criticalImages = Array.from(images).filter(isCritical);
        criticalImages.forEach(progress.add);

        return {
            load,
            loadDeferred,
            download,
            hasDataSrc,
        };
    };

    return {
        init,
    };
})();