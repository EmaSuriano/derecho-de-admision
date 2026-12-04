// Debug controls for the booth upgrades shop (window.game.cheats.run('shop-…')). Add ?debug to the page URL to log each night's
// purchases, confessions, winks and cancelled cards to the console (or toggle it with capo-debug).
import { game } from './engine.js';
import { run } from './run.js';
import { booth, shift } from './scenes/Play.js';
import { capo } from './capo.js';
import { paintBubble } from './papers.js';
import { UPGRADES, type UpgradeId } from './upgrades-data.js';
import { MATTIOLI_CONFESSIONS, MUCHACHO_WINKS } from './upgradeLines.js';
import type { EstampitaLook } from './upgrades.js';
import { auditShop, hasConfessed, hasWinked, confessChance, shiftBonus, shopState, upgrades, winkChance } from './upgrades.js';
import { openShop, showDetail, shopBridge, shopIsOpen } from './shop.js';

const ids = UPGRADES.map(u => u.id as string);
const need = (): string | null => (shopBridge.ctx ? null : 'open the ledger first (screen ledger, or shop-night n)');

const LOOKS = ['ready', 'spent', 'snuff', 'relight'];
const inPlay = (): boolean => game.scenes.stack.includes('play');

export function addUpgradesDebug(): void
{
    addPerkDebug();
    game.cheats.add({ name: 'shop-night', does: 'Go to the ledger of night n with this many coins in the savings (bills still to pay), without banking the day again', args: 'n (1-8), coins (default 60)', run: (n, coins) => {
        run.day = Math.max(1, Math.min(8, Number(n) || 1));
        run.savings = coins !== undefined ? Number(coins) : 60;
        run.today.banked = true;
        game.scenes.go('ledger');
        return `ledger night ${run.day}, ${run.savings} coins`;
    } });
    game.cheats.add({ name: 'shop-open', does: 'Open the shop window on the ledger', run: () => { const e = need(); if (e) return e; if (!shopIsOpen()) openShop(shopBridge.ctx!); return 'shop open'; } });
    game.cheats.add({ name: 'shop-detail', does: 'Open the detail panel of an upgrade (the info button\'s panel)', args: ids.join(', '), run: id => {
        const e = need(); if (e) return e;
        showDetail((ids.includes(id) ? id : ids[0]) as UpgradeId, shopBridge.ctx!);
        return `detail ${id}`;
    } });
    game.cheats.add({ name: 'shop-give', does: 'Own an upgrade for free (or all, or clear)', args: `${ids.join(', ')}, all, clear`, run: id => {
        if (id === 'clear') run.upgrades.length = 0;
        else if (id === 'all') { for (const u of ids) if (!run.upgrades.includes(u as UpgradeId)) run.upgrades.push(u as UpgradeId); }
        else if (ids.includes(id) && !run.upgrades.includes(id as UpgradeId)) run.upgrades.push(id as UpgradeId);
        return `owned: ${run.upgrades.join(', ') || 'none'}`;
    } });
    game.cheats.add({ name: 'shop-force', does: 'Make every photo roll hit (confess or wink) or miss (none); off for the real odds', args: 'confess, wink, none, off', run: v => {
        upgrades.force = v === 'confess' || v === 'wink' || v === 'none' ? v : null;
        return `photo rolls: ${upgrades.force ?? 'real odds'}`;
    } });
    game.cheats.add({ name: 'shop-state', does: 'Each item\'s state, what is owned, the Termo bonus, the photo odds and the shift clock (JSON)', run: () => JSON.stringify({
        day: run.day, savings: run.savings, owned: run.upgrades, termoSeconds: shiftBonus(), confessChance: confessChance(), winkChance: winkChance(), gauchitoUsedTonight: upgrades.gauchitoUsed,
        states: Object.fromEntries(UPGRADES.map(u => [u.id, shopState(u.id, shopBridge.ctx ? shopBridge.ctx.funds() : run.savings)])),
        clock: shift ? { left: Math.round(shift.clock * 10) / 10, total: shift.total, rush: shift.rush } : null, shopOpen: shopIsOpen(),
        fan: shift?.fan ? { type: shift.fan.type, flaw: shift.fan.flaw?.kind ?? null, confessed: hasConfessed(shift.fan), winked: hasWinked(shift.fan), bribeShown: !!shift.bribe, hello: shift.fan.hello } : null,
        citations: run.today.citations, correctDenials: run.today.correctDenials, confessedDenials: run.today.confessedDenials, phase: shift?.phase ?? null,
        stats: [...upgrades.stats.values()], capoDebug: capo.debug,
    }) });
    game.cheats.add({ name: 'shop-audit', does: 'Check that every number in the detail texts agrees with the data table (upgrades-data.ts)', run: () => {
        const bad = auditShop();
        return bad.length ? `MISMATCH: ${bad.join(' | ')}` : 'detail texts agree with the table';
    } });
    game.cheats.add({ name: 'shop-lines-audit', does: 'Paint every confession and wink as a speech bubble and report any that do not fit', run: () => {
        const bad: string[] = [];
        const check = (id: string, text: string): void => { const b = paintBubble(text, 'fan'); if (!b.fits) bad.push(`${id} (${b.size}px, ${b.lines.length} lines)`); };
        for (const [kind, pair] of Object.entries(MATTIOLI_CONFESSIONS)) for (const l of [0, 1] as const) check(`confess.${kind}/${l ? 'es' : 'en'}`, pair[l]);
        for (const l of [0, 1] as const) MUCHACHO_WINKS[l].forEach((w, i) => check(`wink.${i + 1}/${l ? 'es' : 'en'}`, w));
        return bad.length ? `OVERFLOW: ${bad.join(', ')}` : 'all bubbles fit';
    } });
}

/** The booth perks' visuals (perkProps.ts): every state reachable from a cheat. */
function addPerkDebug(): void
{
    game.cheats.add({ name: 'perk-state', does: 'The desk props on screen: photo / termo tier, estampita look, stamp collar, and the estampita state logic (JSON)', run: () => JSON.stringify({
        day: run.day, booth: booth.perks ? booth.perks.state : 'not at the booth', owned: run.upgrades,
        estampita: { lastSavedNight: upgrades.lastSavedNight, boothShown: upgrades.boothShown, gauchitoUsedTonight: upgrades.gauchitoUsed },
    }) });
    game.cheats.add({ name: 'perk-estampita', does: 'Show the estampita prop in a state: lit, greyed out (spent), snuffing out, or relighting (needs the estampita owned)', args: LOOKS.join(', '), run: l => {
        if (!booth.perks || !inPlay()) return 'open the booth first (match-day n, or screen play)';
        if (booth.perks.state.estampita === 'hidden') return 'own it first: shop-give estampita-gauchito, then screen play';
        booth.perks.estampita((LOOKS.includes(l) ? l : 'ready') as EstampitaLook);
        return `estampita ${l}`;
    } });
    game.cheats.add({ name: 'perk-trigger', does: 'Play the photo\'s effect now: the glint, halo and check of a confession, or the cool glint and star of a wink (needs a photo)', args: 'confess, wink', run: k => {
        if (!booth.perks || !inPlay()) return 'open the booth first';
        if (!booth.perks.state.photo) return 'own a photo first: shop-give foto-mattioli, then screen play';
        if (k === 'wink') booth.perks.wink(); else booth.perks.confess();
        return `photo ${k === 'wink' ? 'wink' : 'confess'} effect`;
    } });
    game.cheats.add({ name: 'perk-morning-after', does: 'Pretend the estampita saved you last night and open this booth: once the briefing is confirmed (start-shift) it snuffs out once, then stays greyed (off: it relights)', args: 'on, off', run: v => {
        run.upgrades.includes('estampita-gauchito') || run.upgrades.push('estampita-gauchito');
        if (v === 'off') upgrades.lastSavedNight = 0; else upgrades.lastSavedNight = Math.max(1, run.day - 1);
        if (v !== 'off' && upgrades.boothShown !== 'ready') upgrades.boothShown = 'ready';
        if (v === 'off' && upgrades.boothShown !== 'spent') upgrades.boothShown = 'spent';
        game.scenes.go('play');
        return `night ${run.day}: confirm the briefing (start-shift) and the estampita ${v === 'off' ? 'relights' : 'snuffs out'}`;
    } });
    game.cheats.add({ name: 'perk-ledger', does: 'Own the estampita, queue a multa and an amenaza for tonight and open the ledger: the card flies in, the flash, the greyed line, the stamp (club run: club boca 4 first)', run: () => {
        run.upgrades.includes('estampita-gauchito') || run.upgrades.push('estampita-gauchito');
        capo.pending.push({ id: 'amenaza', due: run.day, rolled: run.day }, { id: 'multa', due: run.day, rolled: run.day });
        capo.nightDone = 0;
        run.today.banked = true;
        game.scenes.go('ledger');
        return `ledger of night ${run.day}`;
    } });
}
