import { game } from '../engine.js';
import { MUSIC_LEVEL, playTheme } from '../sounds.js';
import { dayInfo } from '../days.js';
import { REAL_CLUBS, stadiumLine } from '../config.js';
import { fitSize, t as tr } from '../i18n.js';
import { capoNight } from '../capo.js';
import { paintClubStamp } from '../capoArt.js';
import { showNote, type NotePara } from '../capoNote.js';
import { openShop, resetShop, shopBridge } from '../shop.js';
import { gauchitoLine, gauchitoStamp, logNight, shopOpen } from '../upgrades.js';
import { paintSaveStamp } from '../upgradeArt.js';
import { SAVE_FX, ledgerSaveFx } from '../perkProps.js';
import { DAYS, DISMISS_LIMIT, EVICT_AFTER, FAMILY_STATES, FOOD_COST_EACH, MEDICINE_COST, MEMBERS, alive, applyNight, costs, denyBonusTotal, familyNote, familyState, net, run, startDay } from '../run.js';

/**
 * The End-of-Day Family Ledger: the day's pay is tallied with clinking coins, then rent, food and heat are chosen
 * (and medicine for the sick), the family's portraits and notes show how they are, and spare wages can buy booth
 * upgrades. It also shows the running docked-citation count, so being dismissed is never a surprise.
 */
const TALLY_STEP = 0.06;

export function ledgerRows(): { need: 'rent' | 'food' | 'heat'; y: number }[]
{
    return [{ need: 'rent', y: 392 }, { need: 'food', y: 456 }, { need: 'heat', y: 520 }];
}

export const Ledger = {
    name: 'ledger',
    enter(): void {
        const W = game.screen.width;
        const day = dayInfo(run.day);
        game.background.color('#120c08');
        game.spawn({ id: 'ledger-paper', texture: 'ledger-paper', x: W / 2, y: 640, layer: 'back' });
        const ink = '#2a2018';
        const t = (s: string, x: number, y: number, size = 20, color = ink, align: 'left' | 'center' | 'right' = 'left') =>
            game.text(s, x, y, { size, font: 'mono-bold', color, align });
        t(tr('ledger.title', { n: day.n, name: day.name.toUpperCase() }), W / 2, 121, fitSize(tr('ledger.title', { n: day.n, name: day.name.toUpperCase() }), 600, 24, 14), '#f4ecd2', 'center');   // the v2 paper has a green banner
        if (REAL_CLUBS) t(stadiumLine(), W / 2, 144, fitSize(stadiumLine(), 560, 13, 9), '#d8e8c8', 'center');   // the home stadium, under the title at y 90-150 for the title

        // the tally
        const today = run.today;
        const c = costs();
        if (!today.banked) {
            today.banked = true;
            run.savings += net();
            run.log.push({ day: run.day, fans: today.fans, correct: today.correct, wrong: today.wrong, correctDenials: today.correctDenials, income: net(), cost: c.rent + FOOD_COST_EACH * MEMBERS.length + c.heat, strikes: run.docked });
            if (run.log.length > 400) run.log.shift();
        }
        // El capo de la barra, after pay: what was due lands, tonight's rolls are made (once a day; see capo.ts)
        const night = capoNight(run.day);
        logNight(run.day);
        t(tr('ledger.pay'), 110, 178); const payText = t('0', 620, 178, 20, '#7a5a00', 'right');
        t(tr('ledger.bribes'), 110, 202); t(`+${today.bribes}`, 620, 202, 20, '#2a6a2a', 'right');
        t(tr('ledger.denials', { n: today.correctDenials }), 110, 226); t(`+${denyBonusTotal()}`, 620, 226, 20, '#2a6a2a', 'right');
        t(tr('ledger.citations', { n: today.citations }), 110, 250); t(`-${today.dock}`, 620, 250, 20, '#a02020', 'right');
        t(tr('ledger.strikes', { max: DISMISS_LIMIT }), 110, 274, 20, run.docked >= DISMISS_LIMIT - 1 ? '#a02020' : ink);
        t(`${run.docked}/${DISMISS_LIMIT}`, 620, 274, 20, run.docked >= DISMISS_LIMIT - 1 ? '#a02020' : ink, 'right');
        t(tr('ledger.handled', { n: today.fans, ok: today.correct }), 110, 298, 16, '#5a4a38');
        t(tr('ledger.savings'), 110, 328, 22); const saveText = t(String(run.savings), 620, 328, 22, ink, 'right');
        let shown = 0;
        let gone = false;
        const tally = game.every(TALLY_STEP, () => {
            if (gone) return;
            if (shown >= today.pay) { tally.cancel(); return; }
            shown = Math.min(today.pay, shown + 1);
            payText.text = String(shown);
            if (shown % 2 === 0) game.sound.play('coin');
        });
        playTheme(MUSIC_LEVEL.ledger);

        // tonight's needs
        const paid = { rent: true, food: true, heat: true, med: false };
        const sickCount = alive().filter(m => familyState(m) === 'sick').length;
        const spend = (): number => (paid.rent ? c.rent : 0) + (paid.food ? c.food : 0) + (paid.heat ? c.heat : 0) + (paid.med ? MEDICINE_COST : 0);
        // pay what the savings cover, rent first
        let left = run.savings;
        for (const k of ['rent', 'food', 'heat'] as const) { if (c[k] > left) paid[k] = false; else left -= c[k]; }
        t(tr('ledger.tonight'), 110, 360, 22);
        const afterText = t('', 620, 360, 20, ink, 'right');
        const evictText = t('', 110, 962, 15, '#a02020');
        const refresh = (): void => {
            afterText.text = tr('ledger.left', { n: run.savings - spend() });
            saveText.text = String(run.savings);
            const streak = paid.rent ? 0 : run.rentMissed + 1;
            evictText.text = streak >= EVICT_AFTER ? tr('ledger.evict3') : streak === 2 ? tr('ledger.evict2') : streak === 1 ? tr('ledger.evict1') : '';
            evictText.scale = fitSize(evictText.text, 560, 15, 10) / 15;
        };
        for (const row of ledgerRows()) {
            const k = row.need, y = row.y;
            game.spawn({ id: `icon-${k}`, texture: `icon-${k}`, x: 128, y, layer: 'world' });
            t(`${tr(`need.${k}` as 'need.rent')}  ${c[k]}`, 168, y);
            const tg = game.ui.toggle({ anchor: 'top-left', x: 520, y: y - 20, w: 96, h: 40, value: paid[k] ? 1 : 0, onChange: v => {
                const want = v >= 0.5;
                if (want && run.savings - spend() < c[k]) { tg.ui.value = 0; game.sound.play('buzz'); return; }
                paid[k] = want; game.sound.play('select'); refresh();
            } });
        }
        // medicine for the sick: without it a sick member never gets better than sick
        t(sickCount ? tr('ledger.medicine', { n: MEDICINE_COST }) : tr('ledger.nomed'), 168, 584, sickCount ? 20 : 16, sickCount ? ink : '#8a7a68');
        game.spawn({ id: 'icon-medicine', texture: 'icon-medicine', x: 128, y: 584, layer: 'world' });
        const mg = game.ui.toggle({ anchor: 'top-left', x: 520, y: 564, w: 96, h: 40, value: 0, disabled: sickCount === 0, onChange: v => {
            const want = v >= 0.5;
            if (want && run.savings - spend() < MEDICINE_COST) { mg.ui.value = 0; game.sound.play('buzz'); return; }
            paid.med = want; game.sound.play('select'); refresh();
        } });

        // the family
        t(tr('ledger.family'), 110, 646, 22);
        MEMBERS.forEach((m, i) => {
            const x = 150 + i * 200;
            const p = game.spawn({ id: `portrait-${m}`, texture: `portrait-${m}`, x, y: 754, layer: 'world' });
            p.setFrame(FAMILY_STATES.indexOf(familyState(m)));
            const words = familyNote(m).split(' ');
            const mid = Math.ceil(words.length / 2);
            const l1 = words.slice(0, mid).join(' '), l2 = words.slice(mid).join(' ');
            const sz = Math.min(fitSize(l1, 190, 14, 10), fitSize(l2, 190, 14, 10));
            t(l1, x, 859, sz, ink, 'center');
            t(l2, x, 879, sz, ink, 'center');
        });
        // the barra and the club: tonight's results in a line (the full notes come up over the ledger), the club's stamp on the tally
        const capoLines: string[] = [];
        if (night && (night.stamp || night.cards.length)) {
            const parts = night.cards.map(c => c.saved ? `${c.title} (${tr('shop.ledger.cancelled')})` : `${c.title}${c.extra && /^\d/.test(c.extra) ? ` ${c.extra}` : ''}${c.coins ? ` ${c.coins > 0 ? '+' : ''}${c.coins}` : ''}`);
            capoLines.push(`${tr('capo.ledger')}: ${parts.length ? parts.join(' · ') : tr('capo.ledger.none')}`);
        }
        if (night?.stamp) game.spawn({ id: 'capo-stamp', texture: paintClubStamp(night.stamp, tr(`capo.stamp.${night.stamp}` as 'capo.stamp.low')), x: 455, y: 304, layer: 'world', z: 2, scale: 0.8 });
        const savedCard = night?.cards.find(c => c.saved);
        const lineTexts = [...capoLines, ...run.lastNotes].slice(0, 3).map((n, i) => t(n, 110, 903 + i * 21, fitSize(n, 540, 15, 10), i < capoLines.length ? '#2a3a6a' : '#8a2a1a'));
        // the Estampita del Gauchito Gil cancelled a card: its card flies onto that card's name on the line, a flash, the line greys out, the stamp thuds in (perkProps.ts)
        let saveFx = false;
        if (savedCard && capoLines.length) {
            const line = lineTexts[0], full = capoLines[0], part = `${savedCard.title} (${tr('shop.ledger.cancelled')})`;
            const charW = line.width / Math.max(1, full.length), from = Math.max(0, full.indexOf(part));
            const stamp = game.spawn({ id: 'up-save-stamp', texture: paintSaveStamp(gauchitoStamp().toUpperCase()), x: 500, y: 944, layer: 'world', z: 3, scale: 0.9, visible: false });
            saveFx = !run.autopilot;
            if (saveFx) ledgerSaveFx({ x: 110 + (from + part.length / 2) * charW, y: line.y }, 110 + (from + part.length) * charW,
                () => { line.alpha = 0.45; },
                () => { stamp.visible = true; stamp.scale = 1.4; game.tween.to(stamp, { scale: 0.9 }, { duration: 0.18, ease: 'easeOutQuad' }); });
            else stamp.visible = true;
        }

        // booth upgrades: the shop (shop.ts) opens over the ledger; it sells what the coins left after the bills can buy, nights 1-7
        shopBridge.ctx = null; resetShop();
        if (shopOpen()) {
            t(tr('ledger.upgrades'), 110, 995, 22);
            const shopCtx = { funds: () => run.savings - spend(), pay: (c: number) => { run.savings -= c; }, changed: refresh };
            shopBridge.ctx = shopCtx;
            game.ui.button({ anchor: 'top-left', x: 50, y: 1020, w: 620, h: 60, text: tr('shop.open'), style: 'warn', icon: 'shop', onClick: () => { if (!gone) openShop(shopCtx); } });
        }
        refresh();
        // the notes that came under the door tonight: El Turco's word, then each card that landed
        if (night && (night.note || night.cards.length) && !run.autopilot) {
            const paras: NotePara[] = [
                ...(night.note ? [`${tr('capo.from')} ${night.note}`] : []),
                ...night.cards.flatMap((c): NotePara[] => c.saved
                    ? [{ text: `${c.title.toUpperCase()}: ${c.text}`, color: '#8c8c8c' }, { text: `★ ${gauchitoLine()}`, color: '#e8c25a' }]
                    : [`${c.title.toUpperCase()}${c.coins ? ` (${c.coins > 0 ? '+' : ''}${c.coins})` : ''}: ${c.text}${c.extra && !/^\d/.test(c.extra) ? ` ${tr('capo.removed', { what: c.extra })}` : ''}`]),
            ];
            game.after(saveFx ? SAVE_FX.noteAt : 0.4, () => { if (!gone) showNote({ title: tr('capo.title.night'), paras, button: tr('capo.ok') }); });
        }

        // on to the next day
        const go = (): void => {
            if (gone) return;
            gone = true;
            shopBridge.ctx = null;
            run.lastNotes = applyNight(paid);
            if (run.docked >= DISMISS_LIMIT && !run.infiniteCitations) { run.outcome = 'dismissed'; game.scenes.go('end'); return; }   // an Expediente can be the last strike
            if (run.rentMissed >= EVICT_AFTER) { run.outcome = 'evicted'; game.scenes.go('end'); return; }
            if (alive().length === 0) { run.outcome = 'family'; game.scenes.go('end'); return; }
            if (run.day >= DAYS) { run.outcome = 'win'; game.scenes.go('end'); return; }
            startDay(run.day + 1);
            game.scenes.go('play');
        };
        game.ui.button({ anchor: 'bottom', y: -50, h: 96, text: run.day >= DAYS ? tr('ledger.finish') : tr('ledger.continue'), style: 'good', icon: 'play', onClick: go });
        // debug autopilot: carry on by itself with the default bills
        if (run.autopilot) game.after(0.3, go);
    },
};
