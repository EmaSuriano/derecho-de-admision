import { game } from '../engine.js';
import { resetRun, run } from '../run.js';
import { fitSize, t, type Key } from '../i18n.js';
import { homeName } from '../config.js';
import { MUSIC_LEVEL, playTheme } from '../sounds.js';
import { capoLine, capoTitle, epilogueOf } from '../capo.js';
import { CAPO_FROM_DAY } from '../capo-data.js';
import { wrapProp } from '../capoNote.js';
import { CUOTAS } from '../trip.js';

/**
 * The End Screen: the last front page, about you (final-run-design.md v2). After night 8 it is the trip's ending,
 * "Estuve ahí" (all 5 cuotas paid) or "La vi por la tele"; being fired or evicted is still a game over. The paper's
 * masthead is the nightly front page's (frontPage.ts), the stats sit on a clean sheet, and El capo's epilogue is a
 * flavour line under the ending card.
 */
export const End = {
    name: 'end',
    enter(): void {
        const W = game.screen.width;
        game.background.color('#1a1410');
        playTheme(MUSIC_LEVEL.end);
        game.spawn({ id: 'newspaper', texture: 'newspaper', x: W / 2, y: 560, layer: 'back' });
        const kind = run.outcome === 'trip' ? 'trip' : run.outcome === 'tv' ? 'tv' : run.outcome === 'evicted' ? 'evicted' : 'dismissed';
        const vars = { club: homeName(), n: run.cuotas, total: CUOTAS };
        const head = t(`end.head.${kind}` as Key, vars), sub = t(`end.sub.${kind}` as Key, vars);
        // The Artist's v3 page sits at y 60: masthead box is screen y 99-189, the headline box 306-488 (the stats sheet starts at 442).
        const ink = '#1c1812';
        const mast = t('tapa.masthead');
        game.text(mast, W / 2, 128, { size: fitSize(mast, 560, 46, 20), font: 'serif-bold', color: ink });
        const edition = t('end.edition', { n: Math.min(run.day, 8) });
        game.text(edition, W / 2, 168, { size: fitSize(edition, 560, 15, 10), font: 'mono-bold', color: '#4a4030' });
        const words = head.split(' ');
        const half = Math.ceil(words.length / 2);
        const l1 = words.slice(0, half).join(' '), l2 = words.slice(half).join(' ');
        const hs = Math.min(44, Math.floor(600 / (Math.max(l1.length, l2.length) * 0.5)));   // a serif capital is about 0.5 of its size wide
        game.text(l1, W / 2, 334, { size: hs, font: 'serif-bold', color: kind === 'trip' ? '#1a5a2a' : ink });
        game.text(l2, W / 2, 380, { size: hs, font: 'serif-bold', color: kind === 'trip' ? '#1a5a2a' : ink });
        const subLines = wrapProp(sub, 600);
        subLines.slice(0, 2).forEach((l, i) => game.text(l, W / 2, (subLines.length > 1 ? 412 : 422) + i * 22, { size: Math.min(18, Math.floor(600 / (l.length * 0.5))), font: 'serif', color: '#3a3226' }));
        // a clean sheet over the baked columns and photos keeps the stats legible
        const sheet = game.graphics({ id: 'sheet', layer: 'back' });
        sheet.handle.z = 1;
        sheet.draw(ctx => { ctx.fillStyle = '#00000040'; ctx.fillRect(46, 448, 636, 440); ctx.fillStyle = '#e6d8b4'; ctx.fillRect(40, 442, 640, 436); ctx.strokeStyle = '#1c1812'; ctx.lineWidth = 3; ctx.strokeRect(40, 442, 640, 436); });
        const stat = (s: string, y: number, color = ink): void => { game.text(s, 70, y, { size: fitSize(s, 580, 24, 14), font: 'mono-bold', color, align: 'left' }); };
        stat(t('end.cuotas', { n: run.cuotas, total: CUOTAS }), 486, run.cuotas >= CUOTAS ? '#1a6a2a' : '#8a1a1a');
        stat(t('end.savings', { n: run.savings }), 524);
        stat(t('end.citations', { n: run.totalCitations }), 562);
        stat(t('end.days', { n: run.outcome === 'trip' || run.outcome === 'tv' ? 8 : run.day }), 600);
        // El capo de la barra: the run's epilogue from the final Respeto and Confianza, a flavour line under the ending card
        if (run.day >= CAPO_FROM_DAY) {
            const id = epilogueOf();
            const title = capoTitle(`epilogue.${id}`).toUpperCase();
            game.text(t('capo.title.epilogue', { title }), 70, 664, { size: fitSize(t('capo.title.epilogue', { title }), 580, 20, 12), font: 'mono-bold', color: '#2a3a6a', align: 'left' });
            wrapProp(capoLine(`epilogue.${id}`, 0), 560).slice(0, 7).forEach((l, i) => game.text(l, 70, 698 + i * 24, { size: 17, font: 'serif', color: '#3a3226', align: 'left' }));
        }
        const again = (): void => { resetRun(false); game.scenes.go('play'); };
        game.ui.button({ anchor: 'center', y: 520, h: 96, text: t('end.again'), style: 'good', icon: 'restart', onClick: again });
        if (run.autopilot) game.after(0.3, again);
        game.step('end', () => { if (game.input.keyPressed('Space') || game.input.keyPressed('Enter')) again(); });
    },
};
