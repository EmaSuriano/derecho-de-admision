import { game } from '../engine.js';
import { newGame } from './TeamSelect.js';
import { muteToggle, volumeSlider } from '../mute.js';
import { MUSIC_LEVEL, playTheme } from '../sounds.js';
import { fitSize, t, toggleLang } from '../i18n.js';

/** The title: the stadium gatehouse, Start, How to Play (the guided first shift again), Mute and Volume. */

export const Title = {
    name: 'title',
    enter(): void {
        const W = game.screen.width;
        game.background.picture('title-art', 'cover');
        game.text(t('title.1'), W / 2, 140, { size: fitSize(t('title.1'), 680, 64, 36), font: 'mono-bold', color: '#f4f7fb', stroke: { color: '#0a1a3a', width: 6 } });
        game.text(t('title.2'), W / 2, 222, { size: fitSize(t('title.2'), 680, 96, 48), font: 'mono-bold', color: '#74d0f5', stroke: { color: '#0a1a3a', width: 7 } });
        game.text(t('title.sub'), W / 2, 290, { size: fitSize(t('title.sub'), 680, 20, 12), font: 'mono-bold', color: '#ffffff', stroke: { color: '#000000', width: 3 } });
        const start = (tutorial: boolean): void => newGame(tutorial);   // team select first, then the run
        const seen = game.save.read('tutorial-seen', false);
        game.ui.button({ anchor: 'center', y: 250, h: 100, text: t('btn.start'), style: 'good', icon: 'play', onClick: () => start(!seen) });
        game.ui.button({ anchor: 'center', y: 355, h: 80, text: t('btn.how'), style: 'blue', icon: 'question', onClick: () => start(true) });
        const mute = muteToggle({ anchor: 'center', y: 440 });
        volumeSlider({ anchor: 'center', y: 515 }, mute);
        game.ui.button({ anchor: 'center', y: 592, h: 64, text: t('btn.lang'), style: 'flat', onClick: () => { toggleLang(); game.scenes.go('title'); } });
        playTheme(MUSIC_LEVEL.title);   // the theme starts at the first tap or key if the browser held it back
        game.step('title', () => {
            if (game.input.keyPressed('Space') || game.input.keyPressed('Enter')) start(!seen);
            const pad = game.input.gamepads[0];
            if (pad?.connected && pad.button('start')) start(!seen);
        });
    },
};
