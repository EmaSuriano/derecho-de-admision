// The run: everything that carries from one match day to the next, in one object a debug control can set.
import { game } from './engine.js';
import { getChantOrder, pickChantForDay, resetChantOrder, setChantOrder } from './chants.js';
import { dayInfo, drawFixtures, setHomeClub, type DayLists } from './days.js';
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
export const FREE_WARNINGS = 2;        // each day's first citations only warn
export const DISMISS_LIMIT = 5;        // docked citations across the run before dismissal
export const PAY_PER_FAN = 5;
export { DENY_BONUS };
export const RUSH_BONUS = 2;
export const CITATION_DOCK = 5;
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
    pay: number; bribes: number; dock: number; citations: number;
    correct: number; wrong: number; correctDenials: number; confessedDenials: number; fans: number; missed: string[]; banked: boolean;   // confessedDenials: the correct denials of fans who confessed to Leo (they pay less)
    admittedFlawed: number;   // fans with a flaw the clerk let in by mistake (a forged ticket, a banned fan...): the front page's "one got through"
};

export type DayLog = { day: number; fans: number; correct: number; wrong: number; correctDenials: number; income: number; cost: number; strikes: number };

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
    vitalicio: { name: string; number: string }[];   // the run's Vitalicio list (lifetime members and their numbers): it only grows
    vitalicioDay: number;       // the last day the list was grown for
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
    log: DayLog[];              // fans handled and money made per shift, for tuning the economy
    chantOrder: string[];       // this run's shuffled crowd-chant playlist (day N plays chantOrder[N-1])
};

const newToday = (): Today => ({ pay: 0, bribes: 0, dock: 0, citations: 0, correct: 0, wrong: 0, correctDenials: 0, confessedDenials: 0, fans: 0, missed: [], banked: false, admittedFlawed: 0 });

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
    lists: { guests: [], vitalicio: [], press: [] },
    vitalicio: [],
    vitalicioDay: 0,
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
    const keep = { infiniteCitations: run.infiniteCitations, unlimitedTime: run.unlimitedTime, freeNeeds: run.freeNeeds, autopilot: run.autopilot, log: run.log };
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

/** The club's lifetime members (socios vitalicios): the names a Vitalicio card can carry. More than the list ever holds, so an unlisted card can use a real-looking name. */
export const VIP_SEX: Record<string, 'M' | 'F'> = {
    'Ruben Castillo': 'M', 'Ines Bianchi': 'F', 'Carlos Ferro': 'M', 'Delfina Ortiz': 'F', 'Mauro Paz': 'M',
    'Elena Vidal': 'F', 'Tomas Quiroga': 'M', 'Lara Montes': 'F', 'Victor Sanz': 'M', 'Pilar Rey': 'F',
    'Hugo Benitez': 'M', 'Norma Acosta': 'F', 'Raul Gimenez': 'M', 'Silvia Rojas': 'F', 'Oscar Medina': 'M',
    'Beatriz Sosa': 'F', 'Alberto Luna': 'M', 'Graciela Ponce': 'F',
};
export const VIP_NAMES = Object.keys(VIP_SEX);
export const OUTLETS = ['EL TABLÓN', 'TYC RADIO', 'LA PELOTA', 'GOL TV', 'RADIO CANCHA', 'EL GRAFICO'];

// ---------------------------------------------------------------- the Vitalicio list (Ema, 5 Dec 2026)
/** The first day Vitalicio cards come to the window (the VITALICIO tab), with VITALICIO_START names on the list. */
export const VITALICIO_FROM = 5;
export const VITALICIO_START = 4;
/** A lifetime member's number, as the list and the card print it. */
export const vitalicioNumber = (): string => String(game.rng.int(1000, 9999));
/**
 * The run's Vitalicio list, grown up to day n: VITALICIO_START names on its first day, then 1-2 more each match day.
 * It is the run's, not the day's: a name stays on it. Days skipped by a debug jump are grown in turn, so day 7 always has 6-8 names.
 */
export function growVitalicio(n: number): void
{
    while (run.vitalicioDay < n) {
        const d = ++run.vitalicioDay;
        if (d < VITALICIO_FROM) continue;
        const add = d === VITALICIO_FROM ? VITALICIO_START : game.rng.int(1, 2);
        const free = game.rng.shuffle(VIP_NAMES.filter(name => !run.vitalicio.some(v => v.name === name)));
        for (const name of free.slice(0, add)) {
            let number = vitalicioNumber();
            while (run.vitalicio.some(v => v.number === number)) number = vitalicioNumber();
            run.vitalicio.push({ name, number });
        }
    }
}

/** The morning of match day n: the tally starts at nothing and the day's lists are drawn up. */
export function startDay(n: number): void
{
    run.day = n;
    run.today = newToday();
    growVitalicio(n);
    const press = game.rng.shuffle([...OUTLETS]).slice(0, 3);
    run.lists = { guests: run.vitalicio.map(v => v.name), vitalicio: run.vitalicio.map(v => ({ ...v })), press };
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
