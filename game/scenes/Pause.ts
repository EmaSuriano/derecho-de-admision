import { game } from '../engine.js';
import { resetRun } from '../run.js';
import { muteToggle } from '../mute.js';
import { t, toggleLang } from '../i18n.js';
import { booth } from './Play.js';

/** The Pause Menu over the booth: Resume, Mute and Restart Run. */
export const Pause = {
    name: 'pause',
    enter(): void {
        const W = game.screen.width, H = game.screen.height;
        game.ui.panel({ anchor: 'center', w: W, h: H, safeArea: false, style: { fill: '#000000a0', radius: 0, border: 0, bevel: 0, gloss: 0, shadow: 0 } });
        const menu = game.ui.window({ anchor: 'center', w: Math.min(W - 96, 460), h: 'auto', title: t('pause.title'), titleHeight: 56, layout: { padding: 24, gap: 14, align: 'stretch' } });
        game.ui.button({ parent: menu, h: 80, text: t('pause.resume'), style: 'good', icon: 'play', onClick: () => game.scenes.pop() });
        muteToggle({ parent: menu });
        game.ui.button({ parent: menu, h: 64, text: t('btn.lang'), style: 'flat', onClick: () => { toggleLang(); booth.relang(); booth.reopenPause = true; game.scenes.pop(); } });
        game.ui.button({ parent: menu, h: 72, text: t('pause.restart'), style: 'warn', icon: 'restart', onClick: () => { resetRun(false); game.scenes.go('play'); } });
        menu.ui.y = -H;
        game.tween.to(menu.ui, { y: 0 }, { duration: 0.35, ease: 'easeOutBack' });
        game.step('pause', () => {
            if (game.input.keyPressed('Escape') || game.input.keyPressed('KeyP')) game.scenes.pop();
        });
    },
};
