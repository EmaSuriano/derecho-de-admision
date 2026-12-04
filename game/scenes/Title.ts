import { game } from '../engine.js';
import { newGame } from './TeamSelect.js';
import { muteToggle } from '../mute.js';
import { MUSIC_LEVEL, playTheme } from '../sounds.js';
import { fitSize, t, toggleLang } from '../i18n.js';

/** The title: the stadium gatehouse, Start, How to Play (the guided first shift again) and Mute. */

export const Title = {
    name: 'title',
    enter(): void {
        const W = game.screen.width;
        game.background.picture('title-art', 'cover');
        game.text(t('title.1'), W / 2, 150, { size: 64, font: 'mono-bold', color: '#f2c218', stroke: { color: '#1a1410', width: 6 } });
        game.text(t('title.2'), W / 2, 232, { size: 96, font: 'mono-bold', color: '#5a8cf0', stroke: { color: '#10183a', width: 7 } });
        game.text(t('title.sub'), W / 2, 300, { size: fitSize(t('title.sub'), 680, 20, 12), font: 'mono-bold', color: '#ffffff', stroke: { color: '#000000', width: 3 } });
        const start = (tutorial: boolean): void => newGame(tutorial);   // team select first, then the run
        const seen = game.save.read('tutorial-seen', false);
        game.ui.button({ anchor: 'center', y: 280, h: 100, text: t('btn.start'), style: 'good', icon: 'play', onClick: () => start(!seen) });
        game.ui.button({ anchor: 'center', y: 395, h: 80, text: t('btn.how'), style: 'blue', icon: 'question', onClick: () => start(true) });
        muteToggle({ anchor: 'center', y: 495 });
        game.ui.button({ anchor: 'center', y: 590, h: 64, text: t('btn.lang'), style: 'flat', onClick: () => { toggleLang(); game.scenes.go('title'); } });
        playTheme(MUSIC_LEVEL.title);   // the theme starts at the first tap or key if the browser held it back
        game.step('title', () => {
            if (game.input.keyPressed('Space') || game.input.keyPressed('Enter')) start(!seen);
            const pad = game.input.gamepads[0];
            if (pad?.connected && pad.button('start')) start(!seen);
        });
    },
};
