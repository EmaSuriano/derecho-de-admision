import { game } from '../engine.js';
import { resetRun } from '../run.js';
import { muteToggle, volumeSlider } from '../mute.js';
import { t, toggleLang } from '../i18n.js';
import { booth } from './Play.js';

/** The Pause Menu over the booth: Resume, Mute, Volume, Main menu and Restart Run. */
export const Pause = {
    name: 'pause',
    enter(): void {
        const W = game.screen.width, H = game.screen.height;
        game.ui.panel({ anchor: 'center', w: W, h: H, safeArea: false, style: { fill: '#000000a0', radius: 0, border: 0, bevel: 0, gloss: 0, shadow: 0 } });
        // title 56 + pad 48 + 80+72+56+64+72+72 + 5*14 gaps = 590
        const menu = game.ui.window({ anchor: 'center', w: Math.min(W - 96, 460), h: 590, title: t('pause.title'), titleHeight: 56, layout: { padding: 24, gap: 14, align: 'stretch' } });
        game.ui.button({ parent: menu, h: 80, text: t('pause.resume'), style: 'good', icon: 'play', onClick: () => game.scenes.pop() });
        const mute = muteToggle({ parent: menu });
        volumeSlider({ parent: menu, w: Math.min(W - 96, 460) - 84 }, mute);   // the window's frame inset eats more than its padding
        game.ui.button({ parent: menu, h: 64, text: t('btn.lang'), style: 'flat', onClick: () => { toggleLang(); booth.relang(); booth.reopenPause = true; game.scenes.pop(); } });
        game.ui.button({ parent: menu, h: 72, text: t('pause.menu'), style: 'flat', icon: 'back', onClick: () => openLeaveConfirm() });
        game.ui.button({ parent: menu, h: 72, text: t('pause.restart'), style: 'warn', icon: 'restart', onClick: () => { resetRun(false); game.scenes.go('play'); } });
        menu.ui.relayout();
        menu.ui.y = -H;
        game.tween.to(menu.ui, { y: 0 }, { duration: 0.35, ease: 'easeOutBack' });

        // A confirm replaces the pause window over the same dimmer. The run itself is only in memory
        // (club, language, mute and tutorial-seen are the only saved keys), so leaving loses every day's
        // progress, not just today's shift. The confirm is not a ui.modal: a modal swallows Esc and B.
        let leave: ReturnType<typeof game.ui.window> | null = null;
        let backHeld = true;   // ignore a B/Back already down when the menu (or the confirm) opens
        const padCancelHeld = (): boolean => {
            const pad = game.kernel.input.gamepads[0];
            return !!pad?.connected && (pad.button('b') || pad.button('back'));
        };
        const hideMenu = (hidden: boolean): void => {
            menu.ui.hidden = hidden;
            for (const child of menu.ui.children) {
                child.ui.hidden = hidden;
                child.ui.disabled = hidden;
            }
        };
        const closeLeaveConfirm = (): void => {
            if (!leave) return;
            const dlg = leave;
            leave = null;
            dlg.kill();
            hideMenu(false);
            backHeld = padCancelHeld();
        };
        const openLeaveConfirm = (): void => {
            if (leave) return;
            hideMenu(true);
            // title 56 + pad 48 + 52+52+72+64 + 3*14 = 386
            const dlg = game.ui.window({
                anchor: 'center', w: Math.min(W - 80, 500), h: 386,
                title: t('pause.leave.title'), titleHeight: 56,
                layout: { padding: 24, gap: 14, align: 'stretch' },
            });
            game.ui.label({ parent: dlg, h: 52, text: t('pause.leave.body1'), style: 'label' });
            game.ui.label({ parent: dlg, h: 52, text: t('pause.leave.body2'), style: 'label' });
            game.ui.button({ parent: dlg, h: 72, text: t('pause.leave.confirm'), style: 'bad', icon: 'back', onClick: () => { closeLeaveConfirm(); game.scenes.go('title'); } });
            game.ui.button({ parent: dlg, h: 64, text: t('pause.leave.cancel'), style: 'flat', onClick: closeLeaveConfirm });
            dlg.ui.relayout();
            leave = dlg;
            backHeld = padCancelHeld();
        };

        game.step('pause', () => {
            const padCancel = padCancelHeld();
            const padEdge = padCancel && !backHeld;
            backHeld = padCancel;
            const esc = game.input.keyPressed('Escape') || game.kernel.input.keyPressed('Escape');
            if (leave) {
                if (esc || padEdge) closeLeaveConfirm();
                return;
            }
            if (esc || game.input.keyPressed('KeyP') || padEdge) game.scenes.pop();
        });
    },
};
