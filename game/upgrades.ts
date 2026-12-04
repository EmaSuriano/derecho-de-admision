// Booth upgrades (upgrades-design.md): the shop's rules and what each upgrade does at the window and in the night.
// The numbers are in upgrades-data.ts and the words in upgradeLines.ts (Hooligan); this file is the rules.
// ?debug (or capo-debug) logs each night's purchases, confessions, winks and blocked cards to the console, for retuning.
import { createRng } from '@phaser-ae/kernel';
import { game } from './engine.js';
import { DENY_BONUS, brand } from './config.js';
import { lang, t } from './i18n.js';
import type { Fan } from './fans.js';
import { run } from './run.js';
import { capo, muchachoOf } from './capo.js';
import { GAUCHITO_SAVE, MATTIOLI_CONFESSIONS, MUCHACHO_WINKS, SHOP_UI, UPGRADE_TEXT } from './upgradeLines.js';
import { CONFESS_CHANCE, CONFESS_DENY_BONUS, CONFESS_IMMUNE, GAUCHITO_CHARGES_PER_NIGHT, GAUCHITO_WORST_FIRST, SHOP_LAST_NIGHT, TERMO_SECONDS, UPGRADES, WINK_CHANCE,
    defOf, type UpgradeId } from './upgrades-data.js';

const idx = (): 0 | 1 => (lang() === 'es' ? 1 : 0);

// ---------------------------------------------------------------- state (per run)
export type NightStats = { day: number; bought: string[]; confessions: number; confessedDenials: number; winks: number; blocked: string[]; shifts: number };
export const upgrades = {
    rng: createRng(1),
    stats: new Map<number, NightStats>(),
    force: null as null | 'confess' | 'wink' | 'none',   // debug: every roll hits ('confess'/'wink') or misses ('none')
    gauchitoUsed: 0,                                     // charges spent tonight (refilled each night)
    lastSavedNight: 0,                                   // the night the estampita last cancelled a card (0 = never): the booth greys it out the morning after
    boothShown: null as null | 'ready' | 'spent',        // what the booth last showed for the estampita, so it snuffs or relights once at a shift's start
};
const confessed = new WeakSet<Fan>();
const winked = new WeakSet<Fan>();

export function resetUpgrades(): void
{
    upgrades.rng = createRng((capo.seed ^ 0x5bd1e995) >>> 0 || 1);
    upgrades.stats.clear();
    upgrades.force = null;
    upgrades.gauchitoUsed = 0;
    upgrades.lastSavedNight = 0;
    upgrades.boothShown = null;
}
const statsOf = (day = run.day): NightStats => {
    let s = upgrades.stats.get(day);
    if (!s) { s = { day, bought: [], confessions: 0, confessedDenials: 0, winks: 0, blocked: [], shifts: 0 }; upgrades.stats.set(day, s); }
    return s;
};
const dbg = (msg: string): void => { if (capo.debug) console.log(`[upgrades] ${msg}`); };
export const owns = (id: UpgradeId): boolean => run.upgrades.includes(id);

// ---------------------------------------------------------------- words
const legacyKey = (id: UpgradeId, part: 'name' | 'detail') => (part === 'name' ? `up.${id}` : `up.${id}.detail`) as 'up.faster-stamp';
export const upgradeName = (id: UpgradeId): string => (UPGRADE_TEXT[id] ? brand(UPGRADE_TEXT[id].name[idx()]) : t(legacyKey(id, 'name')));
export const upgradeDetail = (id: UpgradeId): string => (UPGRADE_TEXT[id] ? brand(UPGRADE_TEXT[id].detail[idx()]) : t(legacyKey(id, 'detail')));
export const upgradeBlurb = (id: UpgradeId): string => (UPGRADE_TEXT[id] ? brand(UPGRADE_TEXT[id].description[idx()]) : upgradeDetail(id));
/** What the booth guy mutters to himself on buying (Hooligan's barks); the legacy two have none. */
export function upgradeBark(id: UpgradeId): string | null
{
    const b = UPGRADE_TEXT[id]?.barks[idx()];
    return b?.length ? brand(b[game.rng.int(0, b.length - 1)]) : null;
}
const ui = (k: string, vars?: Record<string, string | number>): string =>
    brand(SHOP_UI[k]?.[idx()] ?? k).replace(/\{(\w+)\}/g, (_m, v: string) => String(vars?.[v] ?? `{${v}}`));

// ---------------------------------------------------------------- the shop
export type ShopState = 'owned' | 'locked' | 'needs' | 'cant-afford' | 'buyable';
export const shopOpen = (): boolean => run.day <= SHOP_LAST_NIGHT;
export function shopState(id: UpgradeId, funds: number): ShopState
{
    const d = defOf(id);
    if (owns(id)) return 'owned';
    if (d.night > run.day) return 'locked';
    if (d.requires && !owns(d.requires)) return 'needs';
    if (funds < d.cost) return 'cant-afford';
    return 'buyable';
}
/** The shop's words for a state: "Unlocks on night 3", "Buy this first: Termo y mate", "Owned", "Can't afford it, cheapskate". */
export function stateText(id: UpgradeId, state: ShopState): string
{
    const d = defOf(id);
    if (state === 'owned') return ui('owned');
    if (state === 'locked') return ui('locked', { night: d.night });
    if (state === 'needs') return ui('needs', { item: upgradeName(d.requires ?? id) });
    if (state === 'cant-afford') return ui('cant_afford');
    return `${d.cost}`;
}
export const infoLabel = (): string => ui('info_button');
/** Buy it: the caller pays (the ledger's bills come first). False when it can't be bought now. */
export function buy(id: UpgradeId, funds: number): boolean
{
    if (shopState(id, funds) !== 'buyable') return false;
    run.upgrades.push(id);
    statsOf().bought.push(id);
    dbg(`night ${run.day}: bought ${id} for ${defOf(id).cost} (funds ${funds} -> ${funds - defOf(id).cost})`);
    return true;
}

// ---------------------------------------------------------------- Termo y mate
/** Seconds added to the calm part of the shift; the rush keeps its own length (days.ts rushAt). */
export const shiftBonus = (): number => Object.entries(TERMO_SECONDS).reduce((s, [id, sec]) => s + (owns(id as UpgradeId) ? sec ?? 0 : 0), 0);

// ---------------------------------------------------------------- Foto de Leo Mattioli
/** The highest tier owned wins (it replaces, never adds). */
const tiered = (table: Partial<Record<UpgradeId, number>>): number => {
    let best = 0;
    for (const [id, p] of Object.entries(table)) if (owns(id as UpgradeId)) best = Math.max(best, p ?? 0);
    return best;
};
export const confessChance = (): number => tiered(CONFESS_CHANCE);
export const winkChance = (): number => tiered(WINK_CHANCE);
/** Only fans whose flaw has a line from Hooligan can confess; rivals (infiltrados), flares and the capo's muchachos never do. */
export const canConfess = (fan: Fan): boolean =>
    !!fan.flaw && !(CONFESS_IMMUNE as readonly string[]).includes(fan.flaw.kind) && !muchachoOf(fan) && fan.flaw.kind in MATTIOLI_CONFESSIONS;
const roll = (p: number, kind: 'confess' | 'wink'): boolean => (upgrades.force === 'none' ? false : upgrades.force === kind ? true : upgrades.rng.between(0, 1) < p);

/** A flawed fan at the window with the photo up: his confession line when he breaks, else null. A confessing fan never offers a bribe. */
export function rollConfession(fan: Fan): string | null
{
    const p = confessChance();
    if (p <= 0 || !canConfess(fan)) return null;
    if (!roll(p, 'confess')) return null;
    confessed.add(fan);
    statsOf().confessions++;
    const pair = MATTIOLI_CONFESSIONS[fan.flaw?.kind ?? ''];
    dbg(`night ${run.day}: ${fan.name} confessed (${fan.flaw?.kind}, chance ${(p * 100).toFixed(0)}%)`);
    return brand(pair[idx()]);
}
export const hasConfessed = (fan: Fan | null | undefined): boolean => !!fan && confessed.has(fan);
/** The capo's muchachos never confess; with the photo up one may wink instead, which outs him as a muchacho but not his flaw. */
export function rollWink(fan: Fan): string | null
{
    const m = muchachoOf(fan);
    const p = winkChance();
    if (!m || m.id === 'turco' || m.flare || p <= 0) return null;   // El Turco and the day-8 flare crew ignore the photo
    if (!roll(p, 'wink')) return null;
    winked.add(fan);
    statsOf().winks++;
    dbg(`night ${run.day}: muchacho ${m.id} winked at the photo (chance ${(p * 100).toFixed(0)}%)`);
    const pool = MUCHACHO_WINKS[idx()];
    return brand(pool[upgrades.rng.int(0, pool.length - 1)]);
}
export const hasWinked = (fan: Fan | null | undefined): boolean => !!fan && winked.has(fan);
/** A correct denial of a fan who confessed pays this instead of DENY_BONUS. */
export const denyBonusFor = (fan: Fan): number => (confessed.has(fan) ? CONFESS_DENY_BONUS : DENY_BONUS);
export const noteConfessedDenial = (): void => { statsOf().confessedDenials++; };

// ---------------------------------------------------------------- Estampita del Gauchito Gil
/** Of the bad cards landing tonight, the worst one the estampita cancels (one charge a night), or null. */
export function gauchitoPick<T extends { id: string }>(landing: readonly T[]): T | null
{
    if (!owns('estampita-gauchito') || upgrades.gauchitoUsed >= GAUCHITO_CHARGES_PER_NIGHT) return null;
    let best: T | null = null, rank = Infinity;
    for (const c of landing) {
        const r = (GAUCHITO_WORST_FIRST as readonly string[]).indexOf(c.id);
        if (r >= 0 && r < rank) { best = c; rank = r; }
    }
    return best;
}
/** Call when the estampita has cancelled a card (the caller greys it out). */
export function gauchitoUsed(day: number, id: string): void
{
    upgrades.gauchitoUsed++;
    upgrades.lastSavedNight = day;
    statsOf(day).blocked.push(id);
    dbg(`night ${day}: the estampita cancelled ${id}`);
}
export const newNightCharges = (): void => { upgrades.gauchitoUsed = 0; };

/**
 * What the booth shows for the estampita at the start of the shift of `day`. The charge itself is spent and refilled in capoNight() (once per
 * night, as designed); the booth only mirrors it: the card is greyed out ('spent') on the shift after the night it saved you and lit ('ready')
 * otherwise. 'snuff' / 'relight' are the one-off change from one to the other at the start of that shift. A purely visual state: it never decides a block.
 */
export type EstampitaLook = 'hidden' | 'ready' | 'spent' | 'snuff' | 'relight';
export function estampitaLook(day: number): EstampitaLook
{
    if (!owns('estampita-gauchito')) { upgrades.boothShown = null; return 'hidden'; }
    const want = upgrades.lastSavedNight > 0 && upgrades.lastSavedNight === day - 1 ? 'spent' : 'ready';
    const was = upgrades.boothShown;
    upgrades.boothShown = want;
    if (was === 'ready' && want === 'spent') return 'snuff';
    if (was === 'spent' && want === 'ready') return 'relight';
    return want;
}
export const gauchitoStamp = (): string => brand(GAUCHITO_SAVE.stamp[idx()]);
export const gauchitoLine = (): string => brand(GAUCHITO_SAVE.line[idx()]);

// ---------------------------------------------------------------- the log
export function logShiftStart(day: number): void { statsOf(day).shifts++; }
export function logNight(day: number): void
{
    const s = upgrades.stats.get(day);
    if (!s || !capo.debug) return;
    console.log(`[upgrades] night ${day}: owned ${run.upgrades.join(', ') || 'none'}; bought ${s.bought.join(', ') || '-'}; confessions ${s.confessions} (confessed denials ${s.confessedDenials}); winks ${s.winks}; cards cancelled ${s.blocked.join(', ') || '-'}; shift +${shiftBonus()}s`);
}

// ---------------------------------------------------------------- the audit (debug: shop-audit)
/** Does every number in Hooligan's `detail` texts agree with the data table? Returns the mismatches (empty = all agree). */
export function auditShop(): string[]
{
    const out: string[] = [];
    const nums = (s: string, re: RegExp): number[] => [...s.matchAll(re)].map(m => Number(m[1]));
    for (const d of UPGRADES) {
        const txt = UPGRADE_TEXT[d.id];
        if (!txt) continue;
        for (const l of [0, 1] as const) {
            const where = `${d.id}/${l ? 'es' : 'en'}`, det = txt.detail[l];
            const cost = nums(det, /(?:Costs|Cuesta) (\d+)/g), night = nums(det, /(?:night|noche) (\d+)/g);
            if (cost[0] !== d.cost) out.push(`${where}: detail says cost ${cost[0]}, table ${d.cost}`);
            if (night[0] !== d.night) out.push(`${where}: detail says night ${night[0]}, table ${d.night}`);
            if (/(?:Requires|Necesit)/.test(det) !== !!d.requires) out.push(`${where}: prerequisite in the detail differs from the table (${d.requires ?? 'none'})`);
            const secs = nums(det, /\+(\d+) (?:seconds|segundos)/g);
            const wantSecs = TERMO_SECONDS[d.id];
            if (wantSecs !== undefined && secs[0] !== wantSecs && !nums(det, /(?:another|otros) \+(\d+)/g).includes(wantSecs)) out.push(`${where}: detail says +${secs[0]}s, table +${wantSecs}s`);
            const pct = nums(det, /(\d+)%/g);
            const wantPct = [CONFESS_CHANCE[d.id], WINK_CHANCE[d.id]].filter((x): x is number => x !== undefined).map(x => Math.round(x * 100));
            if (wantPct.length && wantPct.some(p => !pct.includes(p))) out.push(`${where}: detail percentages ${pct.join('/') || 'none'}, table ${wantPct.join('/')}`);
            if (d.id === 'foto-mattioli') {
                const bon = nums(det, /\+(\d+)/g);
                if (!bon.includes(CONFESS_DENY_BONUS) || !bon.includes(DENY_BONUS)) out.push(`${where}: detail pays +${bon.join(' / +')}, table +${CONFESS_DENY_BONUS} instead of +${DENY_BONUS}`);
            }
        }
    }
    const total = UPGRADES.filter(u => !u.legacy).reduce((n, u) => n + u.cost, 0);
    if (total !== 107) out.push(`the five purchases cost ${total}, the design says 107`);
    return out;
}
