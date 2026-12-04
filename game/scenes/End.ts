import { game } from '../engine.js';
import { MEMBERS, familyState, memberName, resetRun, run } from '../run.js';
import { fitSize, t, type Key } from '../i18n.js';
import { MUSIC_LEVEL, playTheme } from '../sounds.js';
import { capoLine, capoTitle, epilogueOf } from '../capo.js';
import { CAPO_FROM_DAY } from '../capo-data.js';
import { showNote } from '../capoNote.js';

/** The End Screen: a newspaper summary of savings, citations and the family's fate, with Play again. */
export const End = {
    name: 'end',
    enter(): void {
        const W = game.screen.width;
        game.background.color('#1a1410');
        playTheme(MUSIC_LEVEL.end);
        game.spawn({ id: 'newspaper', texture: 'newspaper', x: W / 2, y: 560, layer: 'back' });
        const won = run.outcome === 'win';
        const kind = won ? 'win' : run.outcome === 'dismissed' ? 'dismissed' : run.outcome === 'evicted' ? 'evicted' : 'family';
        const head = t(`end.head.${kind}` as Key), sub = t(`end.sub.${kind}` as Key);
        // The Artist's v3 page sits at y 60: masthead box is screen y 99-189, the headline box 306-488 (the stats sheet starts at 442).
        const ink = '#1c1812';
        const mast = t('end.paper');
        game.text(mast, W / 2, 128, { size: fitSize(mast, 560, 46, 20), font: 'serif-bold', color: ink });
        const edition = t('end.edition', { n: run.day });
        game.text(edition, W / 2, 168, { size: fitSize(edition, 560, 15, 10), font: 'mono-bold', color: '#4a4030' });
        const words = head.split(' ');
        const half = Math.ceil(words.length / 2);
        const l1 = words.slice(0, half).join(' '), l2 = words.slice(half).join(' ');
        const hs = Math.min(40, Math.floor(600 / (Math.max(l1.length, l2.length) * 0.5)));   // a serif capital is about 0.5 of its size wide
        game.text(l1, W / 2, 334, { size: hs, font: 'serif-bold', color: ink });
        game.text(l2, W / 2, 380, { size: hs, font: 'serif-bold', color: ink });
        game.text(sub, W / 2, 422, { size: Math.min(run.outcome === 'evicted' ? 17 : 20, Math.floor(600 / (sub.length * 0.5))), font: 'serif', color: '#3a3226' });
        // a clean sheet over the baked columns and photos keeps the stats and the family legible
        const sheet = game.graphics({ id: 'sheet', layer: 'back' });
        sheet.handle.z = 1;
        sheet.draw(ctx => { ctx.fillStyle = '#00000040'; ctx.fillRect(46, 448, 636, 440); ctx.fillStyle = '#e6d8b4'; ctx.fillRect(40, 442, 640, 436); ctx.strokeStyle = '#1c1812'; ctx.lineWidth = 3; ctx.strokeRect(40, 442, 640, 436); });
        game.text(t('end.savings', { n: run.savings }), 70, 480, { size: 24, font: 'mono-bold', color: ink, align: 'left' });
        game.text(t('end.citations', { n: run.totalCitations }), 70, 516, { size: 24, font: 'mono-bold', color: ink, align: 'left' });
        game.text(t('end.days', { n: run.outcome === 'win' ? 8 : run.day }), 70, 552, { size: 24, font: 'mono-bold', color: ink, align: 'left' });
        MEMBERS.forEach((m, i) => {
            game.spawn({ id: `portrait-${m}`, texture: `portrait-${m}`, frame: 0, x: 150 + i * 210, y: 680, layer: 'world', scale: 0.8 }).setFrame(['healthy', 'hungry', 'cold', 'sick', 'lost'].indexOf(familyState(m)));
            const cap = `${memberName(m)}: ${t(`state.${familyState(m)}` as Key)}`;
            game.text(cap, 150 + i * 210, 770, { size: fitSize(cap, 196, 16, 10), font: 'mono-bold', color: ink });
        });
        const score = t('end.score', { n: won ? run.savings : 0 });
        game.text(score, W / 2, 836, { size: fitSize(score, 600, 24, 12), font: 'mono-bold', color: won ? '#1a6a2a' : '#8a1a1a' });
        const again = (): void => { resetRun(false); game.scenes.go('play'); };
        game.ui.button({ anchor: 'center', y: 520, h: 96, text: t('end.again'), style: 'good', icon: 'restart', onClick: again });
        // El capo de la barra: how the run ends with the barra and the club, from the final Respeto and Confianza
        if (run.day >= CAPO_FROM_DAY && !run.autopilot) {
            const id = epilogueOf();
            game.after(0.6, () => showNote({ title: t('capo.title.epilogue', { title: capoTitle(`epilogue.${id}`).toUpperCase() }), paras: [capoLine(`epilogue.${id}`, 0)], button: t('capo.ok') }));
        }
        if (run.autopilot) game.after(0.3, again);
        game.step('end', () => { if (game.input.keyPressed('Space') || game.input.keyPressed('Enter')) again(); });
    },
};
