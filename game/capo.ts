// El capo de la barra (capo-design.md): from day 3 El Turco sends word asking the ticket booth guy to let his muchachos
// through with bad papers. Two hidden meters, Respeto (the barra) and Confianza (the club), move with every choice and
// roll weighted consequences each night that land one or two nights later. All the numbers are in capo-data.ts; this
// file is the rules. ?debug (or the capo-debug control) logs every night's meters, roll table and outcomes to the console.
import { createRng } from '@phaser-ae/kernel';
import { game } from './engine.js';
import { brand } from './config.js';
import { lang } from './i18n.js';
import { greeting, makeFan, type Fan, type Flaw } from './fans.js';
import type { DayInfo } from './days.js';
import { CAPO_LINES, CAPO_TITLES } from './capoLines.js';
import { BAND_OF, BANDS, CAPO_FROM_DAY, CAPO_LAST_DAY, CAUGHT, DELAY, DENY, DENY_ALL_EXTRA, DERBY_FLAW, EFFECTS, EPILOGUES, HIGH_AT, LET_THROUGH, LOW_AT,
    MAX_RESOLVE_PER_NIGHT, METER_MAX, METER_MIN, METER_START, MUCHACHOS, MUCHACHOS_PER_DAY, SLOT_RANGE,
    type BandId, type ConsequenceId, type EpilogueId, type MuchachoId } from './capo-data.js';
import { alive, run } from './run.js';
import { gauchitoPick, gauchitoUsed, newNightCharges } from './upgrades.js';

// ---------------------------------------------------------------- state
export type SlotKind = 'muchacho' | 'forged' | 'infiltrado' | 'soplo';
export type Slot = { at: number; kind: SlotKind; id?: MuchachoId; used: boolean };
export type NextEffects = { fila: boolean; infiltrado: boolean; soplo: boolean; inspeccion: boolean; vistaGorda: number; sinPaga: number };
export type Pending = { id: ConsequenceId; due: number; rolled: number; tick?: number };
export type Card = { id: ConsequenceId; title: string; text: string; coins: number; extra?: string; saved?: boolean };   // saved: the Estampita del Gauchito Gil cancelled it (upgrades.ts)
export type Band = 'low' | 'mid' | 'high';
export type RollRow = { band: BandId; meter: number; chance: number; roll: number; hit: ConsequenceId | null; due: number | null };
export type NightReport = {
    day: number; respeto: number; confianza: number; cards: Card[]; coins: number; note: string | null; stamp: Band | null;
    rolls: RollRow[]; pending: Pending[]; requested: number; letThrough: number; denied: number; caught: number;
};
type Today = {
    day: number; plan: MuchachoId[]; slots: Slot[]; requestKey: string | null; intro: boolean; arrivals: number;   // fans at the window so far
    seen: number; letThrough: number; denied: number; caught: number; effects: NextEffects;
};
export type Choice = { day: number; id: MuchachoId; choice: 'let-through' | 'denied'; caught: boolean; chance: number };

const blankEffects = (): NextEffects => ({ fila: false, infiltrado: false, soplo: false, inspeccion: false, vistaGorda: 0, sinPaga: 0 });
const blankToday = (day = 0): Today => ({ day, plan: [], slots: [], requestKey: null, intro: false, arrivals: 0, seen: 0, letThrough: 0, denied: 0, caught: 0, effects: blankEffects() });

/** Read a ?query flag from the page, if there is one (the engine also runs headless). */
const query = (name: string): string | null => {
    const loc = (globalThis as { location?: { search?: string } }).location;
    try { return loc?.search ? new URLSearchParams(loc.search).get(name) : null; } catch { return null; }
};

export const capo = {
    seed: 0,
    respeto: METER_START,
    confianza: METER_START,
    pending: [] as Pending[],
    protection: 0,                 // Proteccion: cancels the next citation
    next: blankEffects(),          // what tonight's results do to the next shift
    today: blankToday(),
    nightDone: 0,
    lastNight: null as NightReport | null,
    choices: [] as Choice[],
    log: [] as NightReport[],
    debug: query('debug') !== null || query('capo-debug') !== null,
    forceNext: null as MuchachoId | null,   // debug: the next fan is this muchacho
};
let rng = createRng(1);

const clamp = (v: number): number => Math.max(METER_MIN, Math.min(METER_MAX, v));
const bump = (respeto: number, confianza: number): void => { capo.respeto = clamp(capo.respeto + respeto); capo.confianza = clamp(capo.confianza + confianza); };
const chance = (p: number): boolean => rng.between(0, 1) < p;
function weighted<T>(table: readonly (readonly [T, number])[]): T
{
    const total = table.reduce((t, [, w]) => t + w, 0);
    let r = rng.between(0, total);
    for (const [v, w] of table) { if ((r -= w) < 0) return v; }
    return table[table.length - 1][0];
}
function shuffle<T>(a: T[]): T[]
{
    for (let i = a.length - 1; i > 0; i--) { const j = rng.int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
}
export const bandOf = (v: number): Band => (v <= LOW_AT ? 'low' : v >= HIGH_AT ? 'high' : 'mid');

// ---------------------------------------------------------------- dialogue (Hooligan's capo-lines.json, see capoLines.ts)
/** A line for a beat in the current language: index i, or a random pick (the same index in both languages). */
export function capoLine(beat: string, i?: number): string
{
    const pools = CAPO_LINES[beat];
    if (!pools) return beat;
    const pool = pools[lang() === 'es' ? 1 : 0];
    const k = i ?? game.rng.int(0, pool.length - 1);
    return brand(pool[Math.max(0, Math.min(pool.length - 1, k))]);
}
export const capoTitle = (key: string): string => { const v = CAPO_TITLES[key]; return v ? v[lang() === 'es' ? 1 : 0] : key; };
export const muchachoName = (id: MuchachoId | 'turco'): string => (id === 'turco' ? 'El Turco' : capoTitle(`muchacho.${id}`));

// ---------------------------------------------------------------- the run
/** A new run: both meters back to the middle, a fresh seed (?capoSeed=123 repeats a run's capo rolls). */
export function resetCapo(): void
{
    const fixed = Number(query('capoSeed'));
    capo.seed = Number.isFinite(fixed) && query('capoSeed') !== null ? fixed : game.rng.int(1, 0x7fffffff);
    rng = createRng(capo.seed);
    Object.assign(capo, { respeto: METER_START, confianza: METER_START, pending: [], protection: 0, next: blankEffects(), today: blankToday(), nightDone: 0,
        lastNight: null, choices: [], log: [], forceNext: null });
    dbg(`new run, seed ${capo.seed}`);
}

/** The morning of day n: the effects tonight's results set up take hold, and the capo's request (who comes, and when) is drawn. */
export function capoStartDay(n: number): void
{
    const effects = capo.next;
    capo.next = blankEffects();
    const t = blankToday(n);
    t.effects = effects;
    if (n >= CAPO_FROM_DAY && n <= CAPO_LAST_DAY) {
        const [lo, hi] = MUCHACHOS_PER_DAY[n] ?? [1, 1];
        const count = rng.int(lo, hi);
        t.plan = shuffle(MUCHACHOS.map(m => m.id)).slice(0, count);
        t.intro = n === CAPO_FROM_DAY;
        t.requestKey = CAPO_LINES[`capo.request.day${n}.${count}`] ? `capo.request.day${n}.${count}` : `capo.request.day${n}`;
    }
    const kinds: { kind: SlotKind; id?: MuchachoId }[] = [
        ...t.plan.map(id => ({ kind: 'muchacho' as const, id })),
        ...(effects.fila ? Array.from({ length: EFFECTS.filaForged }, () => ({ kind: 'forged' as const })) : []),
        ...(effects.infiltrado ? [{ kind: 'infiltrado' as const }] : []),
        ...(effects.soplo ? [{ kind: 'soplo' as const }] : []),
    ];
    const spots = shuffle(Array.from({ length: SLOT_RANGE[1] - SLOT_RANGE[0] + 1 }, (_, i) => SLOT_RANGE[0] + i));
    t.slots = kinds.map((k, i) => ({ ...k, at: spots[i % spots.length] + Math.floor(i / spots.length) * spots.length, used: false })).sort((a, b) => a.at - b.at);
    capo.today = t;
    if (t.plan.length || kinds.length) dbg(`day ${n}: request ${t.plan.join(', ') || '-'}; slots ${t.slots.map(s => `${s.at}:${s.id ?? s.kind}`).join(' ')}; effects ${JSON.stringify(effects)}`);
}

// ---------------------------------------------------------------- the shift
const muchachos = new WeakMap<Fan, { id: MuchachoId | 'turco'; flare: boolean }>();
const soplos = new WeakSet<Fan>();
/** Which muchacho this fan is (or El Turco on day 8), if any: the booth and the tells (capoArt.ts) ask. */
export const muchachoOf = (fan: Fan | null | undefined): { id: MuchachoId | 'turco'; flare: boolean } | null => (fan ? muchachos.get(fan) ?? null : null);
export const isSoplo = (fan: Fan | null | undefined): boolean => !!fan && soplos.has(fan);
/** Today's muchachos still to come, with how many fans away each is (for the tells in the queue). */
export const upcoming = (arrivals = capo.today.arrivals): { id: MuchachoId; ahead: number }[] =>
    capo.today.slots.filter(s => s.kind === 'muchacho' && !s.used && s.id).map(s => ({ id: s.id as MuchachoId, ahead: Math.max(0, s.at - arrivals) }));

const FLARE_FLAW = (): Flaw => ({ kind: DERBY_FLAW, rule: 'flares', fields: ['fan', 'rule:flares'], hidden: false });

/** A muchacho for the window: a man in the home kit with his own real flaw (on the derby, a flare), and his own words. */
export function makeMuchacho(day: DayInfo, id: MuchachoId): Fan
{
    const def = MUCHACHOS.find(m => m.id === id) ?? MUCHACHOS[0];
    const type = def.bribe ? 'bribe' : 'home';
    let fan = makeFan(day, type, !day.derby, day.derby ? undefined : def.flaw);
    for (let i = 0; i < 30 && (fan.sex !== 'M' || (!day.derby && fan.flaw?.kind !== def.flaw)); i++) fan = makeFan(day, type, !day.derby, day.derby ? undefined : def.flaw);
    if (day.derby) fan.flaw = FLARE_FLAW();
    fan.hello = capoLine(`muchacho.${id}.window`);
    muchachos.set(fan, { id, flare: day.derby });
    return fan;
}
/** El Turco himself, at the window on the derby (no papers: he only talks). */
export function makeTurco(day: DayInfo): Fan
{
    let fan = makeFan(day, 'home', false);
    for (let i = 0; i < 30 && fan.sex !== 'M'; i++) fan = makeFan(day, 'home', false);
    fan.face.mustache = true; fan.face.glasses = false;
    muchachos.set(fan, { id: 'turco', flare: false });
    return fan;
}
/** An away fan of today's opponent with near-perfect papers: home kit, the badge faint on the DNI. Admitting him is a citation. */
function makeInfiltrado(day: DayInfo): Fan
{
    let fan = makeFan(day, 'rival', true);
    for (let i = 0; i < 30 && fan.club !== day.opponent.id; i++) fan = makeFan(day, 'rival', true);
    fan.jersey = 'home'; fan.papers.id.badge = fan.club; fan.papers.id.faint = true; fan.papers.ticket.away = false;
    fan.flaw = { kind: 'rival-hidden', rule: 'rival-ban', fields: ['id:badge', 'ticket:club', 'rule:rival-ban'], hidden: true };
    fan.hello = greeting(fan);
    return fan;
}

/** The fan the capo puts at the window as the next arrival, or null for an ordinary fan. */
export function capoFan(day: DayInfo, arrivals = capo.today.arrivals): Fan | null
{
    if (capo.forceNext) { const id = capo.forceNext; capo.forceNext = null; return makeMuchacho(day, id); }
    const slot = capo.today.day === day.n ? capo.today.slots.find(s => !s.used && s.at <= arrivals) : undefined;
    if (!slot) return null;
    slot.used = true;
    if (slot.kind === 'muchacho' && slot.id) return makeMuchacho(day, slot.id);
    if (slot.kind === 'infiltrado') return makeInfiltrado(day);
    const fan = makeFan(day, 'home', true, slot.kind === 'forged' ? 'ticket-crest' : undefined);
    if (slot.kind === 'soplo') soplos.add(fan);
    return fan;
}

/** Let a muchacho through: Respeto up, and a roll to see whether the police/club catch it. */
export function letThrough(fan: Fan): { caught: boolean; chance: number }
{
    const m = muchachoOf(fan);
    const t = capo.today;
    const p = Math.min(1, CAUGHT.base + CAUGHT.perOtherLetThrough * t.letThrough + (t.effects.inspeccion ? CAUGHT.inspection : 0) + (m?.flare ? CAUGHT.derby : 0));
    const caught = chance(p);
    t.seen++; t.letThrough++;
    bump(LET_THROUGH.respeto, 0);
    if (caught) { t.caught++; bump(0, CAUGHT.confianza); }
    if (m && m.id !== 'turco') capo.choices.push({ day: t.day, id: m.id, choice: 'let-through', caught, chance: p });
    dbg(`let through ${m?.id}: caught ${caught} (chance ${(p * 100).toFixed(0)}%) -> R ${capo.respeto} C ${capo.confianza}`);
    return { caught, chance: p };
}
/** Deny a muchacho: the barra notices, the club approves. */
export function denyMuchacho(fan: Fan): void
{
    const m = muchachoOf(fan);
    const t = capo.today;
    t.seen++; t.denied++;
    bump(DENY.respeto, DENY.confianza);
    if (m && m.id !== 'turco') capo.choices.push({ day: t.day, id: m.id, choice: 'denied', caught: false, chance: 0 });
    dbg(`denied ${m?.id} -> R ${capo.respeto} C ${capo.confianza}`);
}
/** Proteccion: the next citation is squared by the barra. True when one was used up. */
export function useProtection(): boolean { if (capo.protection <= 0) return false; capo.protection--; dbg('Proteccion used: citation cancelled'); return true; }
/** Today's free warnings: none on an Inspection day, one more with Vista gorda. */
export const capoWarnings = (base: number): number => (capo.today.effects.inspeccion ? EFFECTS.inspectionWarnings : base) + capo.today.effects.vistaGorda;
/** Sin paga: the shift's first admits pay nothing. True when this admit is one of them. */
export function unpaidAdmit(): boolean { if (capo.today.effects.sinPaga <= 0) return false; capo.today.effects.sinPaga--; return true; }
export const lineFaster = (): number => (capo.today.effects.fila ? EFFECTS.filaSpawn : 1);

// ---------------------------------------------------------------- the night
function apply(p: Pending, day: number): Card
{
    const key = `consequence.${p.id}`;
    const card: Card = { id: p.id, title: capoTitle(key), text: capoLine(key, 0), coins: 0 };
    switch (p.id) {
        case 'vidrio-roto': card.coins = EFFECTS.vidrioRoto; break;
        case 'impuesto-barra':
            card.coins = EFFECTS.impuesto;
            if ((p.tick ?? 1) < EFFECTS.impuestoNights) capo.pending.push({ id: 'impuesto-barra', due: day + 1, rolled: p.rolled, tick: (p.tick ?? 1) + 1 });
            card.extra = `${p.tick ?? 1}/${EFFECTS.impuestoNights}`;
            break;
        case 'fila-caliente': capo.next.fila = true; break;
        case 'infiltrado': capo.next.infiltrado = true; break;
        case 'soplo': capo.next.soplo = true; break;
        case 'proteccion': capo.protection++; break;
        case 'sobre': card.coins = EFFECTS.sobre; break;
        case 'olla-popular': {
            const worst = alive().sort((a, b) => run.family[b].strain - run.family[a].strain)[0];
            if (worst) run.family[worst].strain = Math.max(0, run.family[worst].strain + EFFECTS.ollaStrain);
            break;
        }
        case 'multa': card.coins = EFFECTS.multa; break;
        case 'inspeccion': capo.next.inspeccion = true; break;
        case 'sin-paga': capo.next.sinPaga = EFFECTS.sinPagaAdmits; break;
        case 'expediente': run.docked += EFFECTS.expediente; run.totalCitations += EFFECTS.expediente; break;
        case 'bono-del-club': card.coins = EFFECTS.bonoClub; break;
        case 'vista-gorda': capo.next.vistaGorda += EFFECTS.vistaGorda; break;
        case 'inspector-amigo': {
            const i = capo.pending.findIndex(q => BAND_OF[q.id] === 'club-police');
            if (i >= 0) card.extra = capoTitle(`consequence.${capo.pending.splice(i, 1)[0].id}`);
            break;
        }
        default: break;   // amenaza: a note only
    }
    return card;
}

/** A card the estampita cancelled: it shows greyed out and does nothing (no coins, no later nights of an impuesto). */
function savedCard(p: Pending): Card
{
    const key = `consequence.${p.id}`;
    return { id: p.id, title: capoTitle(key), text: capoLine(key, 0), coins: 0, saved: true };
}

/**
 * The night after day n, on the ledger after pay: what is due lands (at most two; the impuesto's second night rides
 * along), then each band whose meter is far enough out rolls on its table, each hit landing one or two nights later.
 * Runs once per day; a second call returns the same report.
 */
export function capoNight(day: number): NightReport | null
{
    if (capo.nightDone === day) return capo.lastNight;
    capo.nightDone = day;
    const t = capo.today.day === day ? capo.today : blankToday(day);
    const denied = new Set(capo.choices.filter(c => c.day === day && c.choice === 'denied').map(c => c.id));
    const passed = new Set(capo.choices.filter(c => c.day === day && c.choice === 'let-through').map(c => c.id));
    if (t.plan.length && t.plan.every(id => denied.has(id) && !passed.has(id))) bump(DENY_ALL_EXTRA.respeto, 0);   // every one of the day's muchachos turned away
    // what is due tonight
    const due = capo.pending.filter(p => p.due <= day).sort((a, b) => a.due - b.due || a.rolled - b.rolled);
    capo.pending = capo.pending.filter(p => p.due > day);
    const cards: Card[] = [];
    let counted = 0;
    const landing: Pending[] = [];
    for (const p of due) {
        const tick = (p.tick ?? 1) > 1;
        if (!tick && counted >= MAX_RESOLVE_PER_NIGHT) { capo.pending.push({ ...p, due: day + 1 }); continue; }
        if (!tick) counted++;
        landing.push(p);
    }
    // the Estampita del Gauchito Gil (upgrades.ts): one charge a night cancels the worst bad card that lands; the meters have already moved
    newNightCharges();
    const saved = gauchitoPick(landing);
    for (const p of landing) {
        if (p === saved) { gauchitoUsed(day, p.id); cards.push(savedCard(p)); } else cards.push(apply(p, day));
    }
    const coins = cards.reduce((s, c) => s + c.coins, 0);
    if (coins) run.savings = Math.max(0, run.savings + coins);
    // tonight's rolls (none after the last day: nothing could land)
    const rolls: RollRow[] = [];
    if (day >= CAPO_FROM_DAY && day < CAPO_LAST_DAY) {
        for (const b of BANDS) {
            const v = capo[b.meter];
            if (!b.when(v)) { rolls.push({ band: b.id, meter: v, chance: 0, roll: -1, hit: null, due: null }); continue; }
            const p = Math.min(1, b.chance(v));
            const roll = rng.between(0, 1);
            let hit: ConsequenceId | null = null, at: number | null = null;
            if (roll < p) { hit = weighted(b.table); at = day + weighted(DELAY); capo.pending.push({ id: hit, due: at, rolled: day }); }
            rolls.push({ band: b.id, meter: v, chance: p, roll, hit, due: at });
        }
    }
    const active = day >= CAPO_FROM_DAY;
    const report: NightReport = {
        day, respeto: capo.respeto, confianza: capo.confianza, cards, coins,
        note: t.plan.length ? capoLine(`capo.night.${bandOf(capo.respeto)}`) : null,
        stamp: active ? bandOf(capo.confianza) : null,
        rolls, pending: capo.pending.map(p => ({ ...p })), requested: t.plan.length, letThrough: t.letThrough, denied: t.denied, caught: t.caught,
    };
    capo.lastNight = report;
    if (active || cards.length) { capo.log.push(report); logNight(report); }
    return report;
}

/** The run's epilogue, from the final meters. */
export const epilogueOf = (r = capo.respeto, c = capo.confianza): EpilogueId => (EPILOGUES.find(e => e.when(r, c)) ?? EPILOGUES[EPILOGUES.length - 1]).id;

// ---------------------------------------------------------------- debug log
function dbg(msg: string): void { if (capo.debug) console.log(`[capo] ${msg}`); }
function logNight(r: NightReport): void
{
    if (!capo.debug) return;
    console.log(`[capo] night ${r.day}: Respeto ${r.respeto} (${bandOf(r.respeto)}), Confianza ${r.confianza} (${bandOf(r.confianza)}); muchachos ${r.requested}, let through ${r.letThrough}, caught ${r.caught}, denied ${r.denied}; coins ${r.coins >= 0 ? '+' : ''}${r.coins}; protection ${capo.protection}`);
    for (const b of BANDS) {
        const row = r.rolls.find(x => x.band === b.id);
        const total = b.table.reduce((t, [, w]) => t + w, 0);
        const odds = b.table.map(([id, w]) => `${id} ${Math.round(w / total * 100)}%`).join(', ');
        console.log(`[capo]   ${b.id.padEnd(17)} ${b.meter} ${row?.meter ?? '-'} | chance ${row && row.chance ? `${Math.round(row.chance * 100)}%` : 'off'} | roll ${row && row.roll >= 0 ? row.roll.toFixed(3) : '-'}`
            + ` | ${row?.hit ? `HIT ${row.hit}, lands night ${row.due}` : 'no hit'} | table: ${odds}`);
    }
    if (r.cards.length) console.log(`[capo] resolved: ${r.cards.map(c => `${c.id}${c.saved ? ' (cancelled by the estampita)' : ''}${c.extra ? ` (${c.extra})` : ''}${c.coins ? ` ${c.coins > 0 ? '+' : ''}${c.coins}` : ''}`).join(', ')}`);
    console.log(`[capo] pending: ${r.pending.map(p => `${p.id}@${p.due}`).join(', ') || 'none'}; next day: ${JSON.stringify(capo.next)}`);
}
