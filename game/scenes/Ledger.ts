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
import { capo } from '../capo.js';
import { formatHudDate } from '../days.js';
import { CUOTA_COST, CUOTAS, cuotaOpen, cuotaStatus, skipsLeft, tripOutcome, warnsLost } from '../trip.js';
import { HEADLINE_VARIANTS, TAPA_H, TAPA_W, paintTapa, pickHeadline, shareTapa, tapaBlob, tapaShare, type HeadlineId, type Tapa } from '../frontPage.js';
import { DAYS, EVICT_AFTER, applyNight, costs, denyBonusTotal, dismissLimit, dismissedNow, net, perfectShiftWipe, run, startDay } from '../run.js';

/**
 * The night screen (final-run-design.md v2), top to bottom: the night's front page ("la tapa", frontPage.ts) with
 * "Compartir tapa"; the ledger (the day's wages tallied with clinking coins, rent, the 5-slot cuota card for the
 * Libertadores trip, the Alcancía that carries over); and the booth shop (nights 1-7), which spends what is left after
 * the ticked bills. It also shows the running docked-citation count, so being dismissed is never a surprise.
 */
const TALLY_STEP = 0.06;

/** Where each part of the night screen sits (y of its first line). */
export const NIGHT_LAYOUT = {
    tapa: 168, share: 478, tally: 540, tonight: 712, rent: 752, cuota: 800, cuotaSlots: 846, cuotaStatus: 884, piggy: 926,
    notes: 960, evict: 1026, shop: 1046,
} as const;
const SLOT_W = 84, SLOT_H = 36, SLOT_GAP = 8;

/** Debug: force tonight's headline (null: the priority list decides). */
export const tapaDebug = { force: null as HeadlineId | null, last: null as Tapa | null };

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
            perfectShiftWipe();   // a perfect shift takes a strike off before the tally shows it
            run.log.push({ day: run.day, fans: today.fans, correct: today.correct, wrong: today.wrong, correctDenials: today.correctDenials, income: net(), cost: c.rent, strikes: run.docked, wiped: today.wiped });
            if (run.log.length > 400) run.log.shift();
        }
        // El capo de la barra, after pay: what was due lands, tonight's rolls are made (once a day; see capo.ts)
        const night = capoNight(run.day);
        logNight(run.day);
        const L = NIGHT_LAYOUT, R = 22, y0 = L.tally;
        t(tr('ledger.pay'), 110, y0, 18); const payText = t('0', 620, y0, 18, '#7a5a00', 'right');
        t(tr('ledger.bribes'), 110, y0 + R, 18); t(`+${today.bribes}`, 620, y0 + R, 18, '#2a6a2a', 'right');
        t(tr('ledger.denials', { n: today.correctDenials }), 110, y0 + R * 2, 18); t(`+${denyBonusTotal()}`, 620, y0 + R * 2, 18, '#2a6a2a', 'right');
        t(tr('ledger.citations', { n: today.citations }), 110, y0 + R * 3, 18); t(`-${today.dock}`, 620, y0 + R * 3, 18, '#a02020', 'right');
        const max = dismissLimit();
        t(tr('ledger.strikes', { max }), 110, y0 + R * 4, 18, run.docked >= max - 1 ? '#a02020' : ink);
        t(`${run.docked}/${max}`, 620, y0 + R * 4, 18, run.docked >= max - 1 ? '#a02020' : ink, 'right');
        t(tr('ledger.handled', { n: today.fans, ok: today.correct }), 110, y0 + R * 5 - 2, 14, '#5a4a38');
        t(tr('ledger.savings'), 110, y0 + R * 6 + 4, 20); const saveText = t(String(run.savings), 620, y0 + R * 6 + 4, 20, ink, 'right');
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

        // tonight's bills: rent, then tonight's cuota for the trip (one a night, never ahead; trip.ts)
        const paid = { rent: true, cuota: false };
        const cuotaCan = cuotaOpen(run.cuotas, run.day);
        const spend = (): number => (paid.rent ? c.rent : 0) + (paid.cuota ? CUOTA_COST : 0);
        // pay what the savings cover, rent first, then the cuota
        if (c.rent > run.savings) paid.rent = false;
        paid.cuota = cuotaCan && run.savings - spend() >= CUOTA_COST;
        t(tr('ledger.tonight'), 110, L.tonight, 20);
        const evictText = t('', 110, L.evict, 15, '#a02020');
        game.spawn({ id: 'icon-rent', texture: 'icon-rent', x: 128, y: L.rent, layer: 'world' });
        t(`${tr('need.rent')}  ${c.rent}`, 168, L.rent);
        const rentToggle = game.ui.toggle({ anchor: 'top-left', x: 520, y: L.rent - 20, w: 96, h: 40, value: paid.rent ? 1 : 0, onChange: v => {
            const want = v >= 0.5;
            if (want && run.savings - spend() < c.rent) { rentToggle.ui.value = 0; game.sound.play('buzz'); return; }
            paid.rent = want; game.sound.play('select'); refresh();
        } });
        // the cuota card: five slots, the ones paid stamped with their night, tonight's lit when ticked
        const cuotaTitle = tr('cuota.title', { cost: CUOTA_COST });
        t(cuotaTitle, 110, L.cuota, fitSize(cuotaTitle, 400, 18, 12));
        const cuotaToggle = game.ui.toggle({ anchor: 'top-left', x: 520, y: L.cuota - 20, w: 96, h: 40, value: paid.cuota ? 1 : 0, disabled: !cuotaCan, onChange: v => {
            const want = v >= 0.5;
            if (want && (!cuotaCan || run.savings - spend() < CUOTA_COST)) { cuotaToggle.ui.value = 0; game.sound.play('buzz'); return; }
            paid.cuota = want; game.sound.play(want ? 'coin' : 'select'); refresh();
        } });
        const paintSlots = (): void => {
            game.paint('cuota-slots', CUOTAS * (SLOT_W + SLOT_GAP), SLOT_H + 4, ctx => {
                for (let i = 0; i < CUOTAS; i++) {
                    const x = i * (SLOT_W + SLOT_GAP) + 2, y = 2;
                    const night = run.cuotaNights[i];
                    const tonight = i === run.cuotas && paid.cuota;
                    ctx.fillStyle = night ? '#2f6a3a' : tonight ? '#e8a23a' : '#00000010';
                    ctx.fillRect(x, y, SLOT_W, SLOT_H);
                    ctx.strokeStyle = night ? '#1d4426' : tonight ? '#8a4a00' : '#5a4a3880'; ctx.lineWidth = 2;
                    if (!night && !tonight) ctx.setLineDash([5, 4]);
                    ctx.strokeRect(x, y, SLOT_W, SLOT_H); ctx.setLineDash([]);
                    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                    ctx.fillStyle = night ? '#f4ecd2' : tonight ? '#2a1a08' : '#8a7a68';
                    ctx.save();
                    ctx.beginPath(); ctx.rect(x + 2, y + 1, SLOT_W - 4, SLOT_H - 2); ctx.clip();
                    const label = night ? tr('cuota.paidOn', { n: night }) : tonight ? tr('cuota.tonight') : String(i + 1);
                    const words = label.split(/\s+/).filter(Boolean);
                    const cx = x + SLOT_W / 2, maxW = SLOT_W - 8;
                    const fit = (s: string, size: number, yy: number): void => {
                        let z = size; ctx.font = `bold ${z}px monospace`;
                        while (z > 8 && ctx.measureText(s).width > maxW) { z--; ctx.font = `bold ${z}px monospace`; }
                        ctx.fillText(s, cx, yy);
                    };
                    if (night && words.length > 1) { fit(words[0], 11, y + 13); fit(words.slice(1).join(' '), 11, y + 26); }
                    else fit(label, 15, y + SLOT_H / 2 + 1);
                    ctx.restore();
                }
            });
        };
        paintSlots();
        game.spawn({ id: 'cuota-slots', texture: 'cuota-slots', x: 110 + (CUOTAS * (SLOT_W + SLOT_GAP)) / 2, y: L.cuotaSlots, layer: 'world' });
        const statusText = t('', 110, L.cuotaStatus, 15, '#5a4a38');
        // the Alcancía: what carries over to tomorrow once tonight's bills (and any shopping) are out
        game.spawn({ id: 'icon-piggy', texture: game.ui.icon('piggy-bank'), x: 128, y: L.piggy, width: 34, height: 34, layer: 'world', tint: '#b0607a' });
        t(tr('ledger.piggy'), 168, L.piggy, 22);
        const piggyText = t('', 620, L.piggy, 22, ink, 'right');

        // the front page: one headline, picked by the spec's priority list; the cuota news follows the cuota switch
        const bestBefore = run.log.filter(l => l.day < run.day).reduce((m, l) => Math.max(m, l.correctDenials ?? 0), 0);
        const facts = () => ({
            night: run.day, requested: night?.requested ?? 0, letThrough: night?.letThrough ?? 0, denied: night?.denied ?? 0, caught: night?.caught ?? 0,
            admittedFlawed: today.admittedFlawed ?? 0, fans: today.fans, wrong: today.wrong, citations: today.citations, dock: today.dock,
            correctDenials: today.correctDenials, bestDenialsBefore: bestBefore, docked: run.docked, dismissAt: dismissLimit(),
            cuotasBefore: run.cuotas, payingTonight: paid.cuota,
        });
        const tapaNow = (): Tapa => ({
            id: tapaDebug.force ?? pickHeadline(facts()), variant: Math.abs(run.day + capo.seed) % HEADLINE_VARIANTS, night: run.day,
            date: formatHudDate(day.today), rival: day.opponent.name, cuotasAfter: run.cuotas + (paid.cuota ? 1 : 0), rentWarning: run.rentMissed >= EVICT_AFTER - 1,
        });
        let tapa = tapaNow();
        paintTapa(tapa);
        game.spawn({ id: 'tapa', texture: 'tapa', x: W / 2, y: L.tapa + TAPA_H / 2, layer: 'world', z: 1, width: TAPA_W, height: TAPA_H });
        let ready: Blob | null = null, readyFor = '';
        const prepare = (): void => {   // the PNG is made ahead so the share runs inside the tap's user activation
            const key = JSON.stringify(tapa);
            if (key === readyFor) return;
            readyFor = key; ready = null;
            void tapaBlob(tapa).then(b => { if (readyFor === key) ready = b; });
        };
        const shareMsg = t('', 110, L.share + 24, 14, '#2a6a2a');
        game.ui.button({ anchor: 'top-left', x: 440, y: L.share, w: 220, h: 48, text: tr('tapa.share'), icon: 'share', onClick: () => {
            if (gone || tapaShare.busy) return;
            void shareTapa(tapa, ready).then(r => {
                if (gone) return;
                shareMsg.text = r === 'shared' ? tr('tapa.shared') : r === 'downloaded' ? tr('tapa.downloaded') : '';
                game.after(2.5, () => { if (!gone) shareMsg.text = ''; });
            });
        } });

        const refresh = (): void => {
            saveText.text = String(run.savings);
            piggyText.text = String(run.savings - spend());
            const streak = paid.rent ? 0 : run.rentMissed + 1;
            evictText.text = streak >= EVICT_AFTER ? tr('ledger.evict3') : streak === 2 ? tr('ledger.evict2') : streak === 1 ? tr('ledger.evict1') : '';
            evictText.scale = fitSize(evictText.text, 560, 15, 10) / 15;
            const st = cuotaStatus(run.cuotas, run.day);
            const shownSt = st === 'lost' && !warnsLost(run.cuotas, run.day) ? 'on-track' : st;
            statusText.text = tr(`cuota.status.${shownSt}` as 'cuota.status.lost', { n: run.cuotas + (paid.cuota ? 1 : 0), total: CUOTAS, left: skipsLeft(run.cuotas + (paid.cuota ? 1 : 0), run.day) });
            statusText.color = shownSt === 'lost' ? '#a02020' : shownSt === 'last-chance' ? '#9a5a00' : shownSt === 'all-paid' ? '#2a6a2a' : '#5a4a38';
            statusText.scale = fitSize(statusText.text, 560, 15, 10) / 15;
            paintSlots();
            const next = tapaNow();
            if (JSON.stringify(next) !== JSON.stringify(tapa)) { tapa = next; paintTapa(tapa); }
            tapaDebug.last = tapa;
            prepare();
        };
        // the barra and the club: tonight's results in a line (the full notes come up over the ledger), the club's stamp on the tally
        const capoLines: string[] = [];
        if (night && (night.stamp || night.cards.length)) {
            const parts = night.cards.map(c => c.saved ? `${c.title} (${tr('shop.ledger.cancelled')})` : `${c.title}${c.extra && /^\d/.test(c.extra) ? ` ${c.extra}` : ''}${c.coins ? ` ${c.coins > 0 ? '+' : ''}${c.coins}` : ''}`);
            capoLines.push(`${tr('capo.ledger')}: ${parts.length ? parts.join(' · ') : tr('capo.ledger.none')}`);
        }
        if (night?.stamp) game.spawn({ id: 'capo-stamp', texture: paintClubStamp(night.stamp, tr(`capo.stamp.${night.stamp}` as 'capo.stamp.low')), x: 455, y: L.tally + 84, layer: 'world', z: 2, scale: 0.8 });
        const savedCard = night?.cards.find(c => c.saved);
        // a perfect shift wiped a strike (perfectShiftWipe at the tally; the strikes row already counts it): a green line after the barra's
        const wipeLine = today.wiped ? [tr('night.strikeWiped', { n: run.docked, max })] : [];
        const lineTexts = [...capoLines, ...wipeLine, ...run.lastNotes].slice(0, 3).map((n, i) => t(n, 110, L.notes + i * 21, fitSize(n, 540, 15, 10),
            i < capoLines.length ? '#2a3a6a' : i < capoLines.length + wipeLine.length ? '#2a6a2a' : '#8a2a1a'));
        // the Estampita del Gauchito Gil cancelled a card: its card flies onto that card's name on the line, a flash, the line greys out, the stamp thuds in (perkProps.ts)
        let saveFx = false;
        if (savedCard && capoLines.length) {
            const line = lineTexts[0], full = capoLines[0], part = `${savedCard.title} (${tr('shop.ledger.cancelled')})`;
            const charW = line.width / Math.max(1, full.length), from = Math.max(0, full.indexOf(part));
            const stamp = game.spawn({ id: 'up-save-stamp', texture: paintSaveStamp(gauchitoStamp().toUpperCase()), x: 500, y: L.notes + 40, layer: 'world', z: 3, scale: 0.9, visible: false });
            saveFx = !run.autopilot;
            if (saveFx) ledgerSaveFx({ x: 110 + (from + part.length / 2) * charW, y: line.y }, 110 + (from + part.length) * charW,
                () => { line.alpha = 0.45; },
                () => { stamp.visible = true; stamp.scale = 1.4; game.tween.to(stamp, { scale: 0.9 }, { duration: 0.18, ease: 'easeOutQuad' }); });
            else stamp.visible = true;
        }

        // booth upgrades: the shop (shop.ts) opens over the ledger; it sells what the coins left after the bills can buy, nights 1-7
        shopBridge.ctx = null; resetShop();
        if (shopOpen()) {
            const shopCtx = { funds: () => run.savings - spend(), pay: (c: number) => { run.savings -= c; }, changed: refresh };
            shopBridge.ctx = shopCtx;
            game.ui.button({ anchor: 'top-left', x: 50, y: L.shop, w: 620, h: 60, text: tr('shop.open'), style: 'warn', icon: 'shop', onClick: () => { if (!gone) openShop(shopCtx); } });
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
            if (dismissedNow()) { run.outcome = 'dismissed'; game.scenes.go('end'); return; }   // an Expediente can be the last strike
            if (run.rentMissed >= EVICT_AFTER) { run.outcome = 'evicted'; game.scenes.go('end'); return; }
            if (run.day >= DAYS) { run.outcome = tripOutcome(run.cuotas); game.scenes.go('end'); return; }   // Estuve ahí or La vi por la tele
            startDay(run.day + 1);
            game.scenes.go('play');
        };
        game.ui.button({ anchor: 'bottom', y: -50, h: 96, text: run.day >= DAYS ? tr('ledger.finish') : tr('ledger.continue'), style: 'good', icon: 'play', onClick: go });
        // debug autopilot: carry on by itself with the default bills
        if (run.autopilot) game.after(0.3, go);
    },
};
