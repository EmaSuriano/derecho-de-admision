// The run: everything that carries from one match day to the next, in one object a debug control can set.
import { game } from './engine.js';
import { getChantOrder, pickChantForDay, resetChantOrder, setChantOrder } from './chants.js';
import { dayInfo, drawFixtures, rampControl, setHomeClub, type DayLists } from './days.js';
import { DENY_BONUS, REAL_CLUBS, homeNow } from './config.js';
import { CAPACITY_TIERS, clubData, tierOf } from './clubs.js';
import { CUOTA_COST, cuotaOpen } from './trip.js';
import { tintHomeArt, untintHomeArt } from './artsrc.js';
import { t, type Key } from './i18n.js';
import { capoStartDay, resetCapo } from './capo.js';
import { CONFESS_DENY_BONUS, UPGRADES, type UpgradeId } from './upgrades-data.js';
import { resetUpgrades } from './upgrades.js';
import { resetVariety } from './fanVariety.js';

export const DAYS = 8;
export const START_SAVINGS = 5;
export const FREE_WARNINGS = 2;        // each day's first citations only warn; from day 5 one (days.ts freeWarningsOn, DayInfo.freeWarnings)
export const DISMISS_LIMIT = 7;        // docked citations across the run before dismissal (5 before the ramp: `cheat ramp legacy`)
export const LEGACY_DISMISS_LIMIT = 5;
/** A perfect shift (no mistake, no slip of any kind, at least this many fans) wipes one strike off the run total, never below 0. */
export const PERFECT_SHIFT_FANS = 8;
/** The run's dismissal limit: DISMISS_LIMIT, or the old 5 under `cheat ramp legacy`. */
export const dismissLimit = (): number => rampControl.legacy ? LEGACY_DISMISS_LIMIT : DISMISS_LIMIT;
export const PAY_PER_FAN = 5;
export { DENY_BONUS };
export const RUSH_BONUS = 2;
export const CITATION_DOCK = 5;
/** From this day the dock grows within the shift (Papers, Please style): the day's docked citations cost DOCK_STEPS in turn, the last one repeating. */
export const DOCK_ESCALATES_FROM = 5;
export const DOCK_STEPS = [5, 5, 10, 15];
/** What the day's `nth` docked citation (1, 2, ...) costs on day `day`: a flat CITATION_DOCK before DOCK_ESCALATES_FROM. */
export const citationDock = (day: number, nth: number): number =>
    (day < DOCK_ESCALATES_FROM || rampControl.legacy) ? CITATION_DOCK : DOCK_STEPS[Math.min(DOCK_STEPS.length, Math.max(1, nth)) - 1];
export const PAY_PER_EXTRA_DOC = 1;    // tuning option: extra pay per paper beyond the two a fan always shows (off: the designer's flat +5)
export const BRIBE_PAY = 15;
export const RENT_COST = 25;
export const EVICT_AFTER = 3;          // consecutive nights without rent
/** What each upgrade costs: the table is upgrades-data.ts (the shop's prices, unlock nights and odds). */
export const UPGRADE_COST = Object.fromEntries(UPGRADES.map(u => [u.id, u.cost])) as Record<Upgrade, number>;
export { CUOTA_COST, CUOTAS } from './trip.js';

export type Upgrade = UpgradeId;   // faster-stamp, desk-lamp and the booth shop's five (upgrades-data.ts)
export type FanType = 'home' | 'rival' | 'vip' | 'press' | 'bribe';

export type Today = {
    pay: number; bribes: number; dock: number; citations: number; docks: number;   // docks: today's docked citations (the escalating dock's count)
    correct: number; wrong: number; correctDenials: number; confessedDenials: number; fans: number; missed: string[]; banked: boolean;   // confessedDenials: the correct denials of fans who confessed to Leo (they pay less)
    wiped: boolean;           // tonight's perfect shift wiped a strike (perfectShiftWipe, shown on the night screen)
    admittedFlawed: number;   // fans with a flaw the clerk let in by mistake (a forged ticket, a banned fan...): the front page's "one got through"
};

export type DayLog = { day: number; fans: number; correct: number; wrong: number; correctDenials: number; income: number; cost: number; strikes: number; wiped?: boolean };

export type Run = {
    day: number;
    savings: number;
    upgrades: Upgrade[];
    cuotas: number;             // Libertadores trip cuotas paid (trip.ts): 5 of 70, at most one a night
    cuotaNights: number[];      // the night each cuota was paid on (the cuota card's slots)
    rentMissed: number;
    totalCitations: number;
    docked: number;
    today: Today;
    lists: DayLists;
    club: string;               // the club the player supports (clubs.ts slug); it is the home club at the gate
    fixtures: string[];         // the club ids of the eight home fixtures (days 1-7 draw, day 8 the derby)
    tutorial: boolean;          // this day starts with the guided first shift
    outcome: 'trip' | 'tv' | 'dismissed' | 'evicted' | null;   // after night 8: Estuve ahí (all 5 cuotas) or La vi por la tele
    lastNotes: string[];
    infiniteCitations: boolean;
    unlimitedTime: boolean;
    freeNeeds: boolean;         // debug: rent costs nothing (the cuotas still do)
    nextFan: FanType | null;    // a debug control sends this kind next
    nextFlawed: boolean | null; // debug: the next fan is valid (false) or carries a flaw (true); null leaves it to chance
    nextFlawKind: string | null; // debug: plant this flaw kind on the next fan
    autopilot: boolean;         // debug: a ~80%-accurate clerk plays the shift, for tuning
    autoAccuracy: [number, number];
    keepJob: boolean;           // debug: five docked strikes do not dismiss (tuning runs measure the money past it); dismissedOn notes the day they would have
    dismissedOn: number | null;   // debug: the autopilot's accuracy on day 1 and day 8, straight line between (cheat autopilot-accuracy)
    log: DayLog[];              // fans handled and money made per shift, for tuning the economy
    chantOrder: string[];       // this run's shuffled crowd-chant playlist (day N plays chantOrder[N-1])
};

const newToday = (): Today => ({ pay: 0, bribes: 0, dock: 0, citations: 0, docks: 0, correct: 0, wrong: 0, correctDenials: 0, confessedDenials: 0, fans: 0, missed: [], banked: false, wiped: false, admittedFlawed: 0 });

const fresh = (): Run => ({
    day: 1,
    savings: START_SAVINGS,
    upgrades: [],
    cuotas: 0,
    cuotaNights: [],
    rentMissed: 0,
    totalCitations: 0,
    docked: 0,
    today: newToday(),
    lists: { guests: [], press: [] },
    club: homeNow.slug,
    fixtures: [],
    tutorial: false,
    outcome: null,
    lastNotes: [],
    infiniteCitations: false,
    unlimitedTime: false,
    freeNeeds: false,
    nextFan: null,
    nextFlawed: null,
    nextFlawKind: null,
    autopilot: false,
    autoAccuracy: [0.8, 0.8],
    keepJob: false,
    dismissedOn: null,
    log: [],
    chantOrder: [],
});

export const run: Run = fresh();

/** Make this club the home club: its colours and crest on the papers, its stadium at the gate. Saved, so the next launch offers it first. */
export function chooseClub(slug: string): void
{
    setHomeClub(slug);
    run.club = homeNow.slug;
    if (REAL_CLUBS) { const c = clubData(homeNow.slug); if (c.slug === 'boca') untintHomeArt(); else tintHomeArt(c.a, c.b); game.save.write('club', homeNow.slug); }
}

/** The club saved from the last game (call at boot, after the pictures are decoded). */
export const savedClub = (): string => game.save.read<string>('club', 'boca');

/** A new run from day one, supporting `club` (the saved or current one when none is given). The debug switches stay as the tester set them. */
export function resetRun(tutorial: boolean, club?: string): void
{
    const keep = { infiniteCitations: run.infiniteCitations, unlimitedTime: run.unlimitedTime, freeNeeds: run.freeNeeds, autopilot: run.autopilot, autoAccuracy: run.autoAccuracy, keepJob: run.keepJob, log: run.log };
    const slug = club ?? run.club ?? homeNow.slug;
    Object.assign(run, fresh(), keep);
    resetChantOrder();   // a new run gets a new shuffled playlist
    resetCapo();
    resetUpgrades();
    resetVariety();
    chooseClub(slug);
    run.fixtures = [...drawFixtures(a => game.rng.shuffle([...a]))];
    run.tutorial = tutorial;
    startDay(1);
}

export const VIP_SEX: Record<string, 'M' | 'F'> = {
    'Ruben Castillo': 'M', 'Ines Bianchi': 'F', 'Carlos Ferro': 'M', 'Delfina Ortiz': 'F', 'Mauro Paz': 'M',
    'Elena Vidal': 'F', 'Tomas Quiroga': 'M', 'Lara Montes': 'F', 'Victor Sanz': 'M', 'Pilar Rey': 'F',
};
export const VIP_NAMES = Object.keys(VIP_SEX);
export const OUTLETS = ['EL TABLÓN', 'TYC RADIO', 'LA PELOTA', 'GOL TV', 'RADIO CANCHA', 'EL GRAFICO'];

/** The morning of match day n: the tally starts at nothing and the day's lists are drawn up. */
export function startDay(n: number): void
{
    run.day = n;
    run.today = newToday();
    const guests = game.rng.shuffle([...VIP_NAMES]).slice(0, 5);
    const press = game.rng.shuffle([...OUTLETS]).slice(0, 3);
    run.lists = { guests, press };
    void dayInfo(n);
    capoStartDay(n);   // El Turco's request for the day, and what last night's consequences set up
    if (run.chantOrder.length) setChantOrder(run.chantOrder);
    pickChantForDay(n);   // day N of this run's shuffled playlist (no repeats until the list is exhausted)
    run.chantOrder = [...getChantOrder()];
}

export const has = (u: Upgrade): boolean => run.upgrades.includes(u);

export type Costs = { rent: number };
export function costs(): Costs
{
    if (run.freeNeeds) return { rent: 0 };
    return { rent: REAL_CLUBS ? CAPACITY_TIERS[tierOf(clubData(homeNow.slug))].rent : RENT_COST };
}

/** A perfect shift: at least PERFECT_SHIFT_FANS fans, no wrong call and no slip of any kind (warnings, docks, a caught let-through, a squared one). */
export const isPerfectShift = (t: Today = run.today): boolean => t.fans >= PERFECT_SHIFT_FANS && t.wrong === 0 && t.missed.length === 0;

/** At the night tally (once a day): a perfect shift takes one strike off the run total, never below 0. Not under `cheat ramp legacy`. */
export function perfectShiftWipe(): boolean
{
    if (rampControl.legacy || run.docked <= 0 || !isPerfectShift()) return false;
    run.docked--;
    run.today.wiped = true;
    return true;
}

/** Has the run reached dismissal (dismissLimit() docked strikes)? With the keepJob debug switch it only notes the day. */
export function dismissedNow(): boolean
{
    if (run.infiniteCitations || run.docked < dismissLimit()) return false;
    run.dismissedOn ??= run.day;
    return !run.keepJob;
}

/** What the day earned, after citation deductions. */
export const denyBonusTotal = (): number => run.today.correctDenials * DENY_BONUS - run.today.confessedDenials * (DENY_BONUS - CONFESS_DENY_BONUS);
export const net = (): number => Math.max(0, run.today.pay + run.today.bribes + denyBonusTotal() - run.today.dock);

/**
 * The night: rent and tonight's cuota are paid if ticked. Rent unpaid a second night running is a warning; the third
 * is eviction. A cuota is one of the five for the Libertadores trip (trip.ts): at most one a night, never ahead.
 */
export function applyNight(paid: { rent: boolean; cuota: boolean }): string[]
{
    const c = costs();
    const cuota = paid.cuota && cuotaOpen(run.cuotas, run.day) && run.savings - (paid.rent ? c.rent : 0) >= CUOTA_COST;
    run.savings = Math.max(0, run.savings - (paid.rent ? c.rent : 0) - (cuota ? CUOTA_COST : 0));
    if (cuota) { run.cuotas++; run.cuotaNights.push(run.day); }
    const notes: string[] = [];
    if (run.freeNeeds) { run.rentMissed = 0; return notes; }
    run.rentMissed = paid.rent ? 0 : run.rentMissed + 1;
    if (!paid.rent) {
        if (run.rentMissed >= EVICT_AFTER) notes.push(t('night.evict'));
        else if (run.rentMissed === 2) notes.push(t('night.final'));
        else notes.push(t('night.knock'));
    }
    return notes;
}
