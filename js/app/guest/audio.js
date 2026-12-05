import { util } from '../../common/util.js';

export const audio = (() => {

    const statePlay = '<i class="fa-solid fa-circle-pause spin-button"></i>';
    const statePause = '<i class="fa-solid fa-circle-play"></i>';

    /**
     * @param {boolean} [playOnOpen=true]
     * @returns {void}
     */
    const load = (playOnOpen = true) => {

        const url = document.body.getAttribute('data-audio');
        if (!url) {
            return;
        }

        const music = document.getElementById('button-music');
        if (!music) {
            return;
        }

        const audioEl = new Audio();
        audioEl.loop = true;
        audioEl.muted = false;
        audioEl.autoplay = false;
        audioEl.controls = false;
        audioEl.preload = 'auto';
        audioEl.src = url;

        let isPlay = false;

        /**
         * @returns {Promise<void>}
         */
        const play = async () => {
            if (!navigator.onLine || !music) {
                return;
            }

            music.disabled = true;
            try {
                await audioEl.play();
                isPlay = true;
                music.disabled = false;
                music.innerHTML = statePlay;
            } catch (err) {
                isPlay = false;
                music.disabled = false;
                music.innerHTML = statePause;
                util.notify(err).error();
            }
        };

        /**
         * @returns {void}
         */
        const pause = () => {
            isPlay = false;
            audioEl.pause();
            music.innerHTML = statePause;
        };

        document.addEventListener('undangan.open', () => {
            music.classList.remove('d-none');

            if (playOnOpen) {
                play();
            }
        });

        music.addEventListener('offline', pause);
        music.addEventListener('click', () => isPlay ? pause() : play());
    };

    /**
     * @returns {object}
     */
    const init = () => {
        return {
            load,
        };
    };

    return {
        init,
    };
})();