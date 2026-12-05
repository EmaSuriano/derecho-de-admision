// The run: everything that carries from one match day to the next, in one object a debug control can set.
import { game } from './engine.js';
import { getChantOrder, pickChantForDay, resetChantOrder, setChantOrder } from './chants.js';
import { dayInfo, drawFixtures, setHomeClub, type DayLists } from './days.js';
import { DENY_BONUS, REAL_CLUBS, homeNow } from './config.js';
import { CAPACITY_TIERS, clubData, tierOf } from './clubs.js';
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
export const MEDICINE_COST = 10;
export const EVICT_AFTER = 3;          // consecutive nights without rent
export const FOOD_COST_EACH = 5;
export const HEAT_COST = [0, 8, 8, 8, 12, 12, 12, 16, 16];
/** What each upgrade costs: the table is upgrades-data.ts (the shop's prices, unlock nights and odds). */
export const UPGRADE_COST = Object.fromEntries(UPGRADES.map(u => [u.id, u.cost])) as Record<Upgrade, number>;
export const SICK_AT = 3;
export const LOST_AT = 5;

export type Member = 'partner' | 'parent' | 'child';
export const MEMBERS: Member[] = ['partner', 'parent', 'child'];
/** Who a family member is called, in the current language. */
export const memberName = (m: Member): string => t(`who.${m}` as Key);
export type FamilyState = 'healthy' | 'hungry' | 'cold' | 'sick' | 'lost';
export const FAMILY_STATES: FamilyState[] = ['healthy', 'hungry', 'cold', 'sick', 'lost'];
export type Upgrade = UpgradeId;   // faster-stamp, desk-lamp and the booth shop's five (upgrades-data.ts)
export type FanType = 'home' | 'rival' | 'vip' | 'press' | 'bribe';
export type Kin = { strain: number; need: 'hungry' | 'cold' };

export type Today = {
    pay: number; bribes: number; dock: number; citations: number;
    correct: number; wrong: number; correctDenials: number; confessedDenials: number; fans: number; missed: string[]; banked: boolean;   // confessedDenials: the correct denials of fans who confessed to Leo (they pay less)
};

export type DayLog = { day: number; fans: number; correct: number; wrong: number; correctDenials: number; income: number; cost: number; strikes: number };

export type Run = {
    day: number;
    savings: number;
    upgrades: Upgrade[];
    family: Record<Member, Kin>;
    rentMissed: number;
    totalCitations: number;
    docked: number;
    today: Today;
    lists: DayLists;
    club: string;               // the club the player supports (clubs.ts slug); it is the home club at the gate
    fixtures: string[];         // the club ids of the eight home fixtures (days 1-7 draw, day 8 the derby)
    tutorial: boolean;          // this day starts with the guided first shift
    outcome: 'win' | 'dismissed' | 'family' | 'evicted' | null;
    lastNotes: string[];
    infiniteCitations: boolean;
    unlimitedTime: boolean;
    freeNeeds: boolean;
    nextFan: FanType | null;    // a debug control sends this kind next
    nextFlawed: boolean | null; // debug: the next fan is valid (false) or carries a flaw (true); null leaves it to chance
    nextFlawKind: string | null; // debug: plant this flaw kind on the next fan
    autopilot: boolean;         // debug: a ~80%-accurate clerk plays the shift, for tuning
    log: DayLog[];              // fans handled and money made per shift, for tuning the economy
    chantOrder: string[];       // this run's shuffled crowd-chant playlist (day N plays chantOrder[N-1])
};

const newToday = (): Today => ({ pay: 0, bribes: 0, dock: 0, citations: 0, correct: 0, wrong: 0, correctDenials: 0, confessedDenials: 0, fans: 0, missed: [], banked: false });

const fresh = (): Run => ({
    day: 1,
    savings: START_SAVINGS,
    upgrades: [],
    family: { partner: { strain: 0, need: 'hungry' }, parent: { strain: 0, need: 'hungry' }, child: { strain: 0, need: 'hungry' } },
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

export const VIP_SEX: Record<string, 'M' | 'F'> = {
    'Ruben Castillo': 'M', 'Ines Bianchi': 'F', 'Carlos Ferro': 'M', 'Delfina Ortiz': 'F', 'Mauro Paz': 'M',
    'Elena Vidal': 'F', 'Tomas Quiroga': 'M', 'Lara Montes': 'F', 'Victor Sanz': 'M', 'Pilar Rey': 'F',
};
export const VIP_NAMES = Object.keys(VIP_SEX);
export const OUTLETS = ['OLE DIARIO', 'TYC RADIO', 'LA PELOTA', 'GOL TV', 'RADIO CANCHA', 'EL GRAFICO'];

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

export function familyState(m: Member): FamilyState
{
    const k = run.family[m];
    if (k.strain >= LOST_AT) return 'lost';
    if (k.strain >= SICK_AT) return 'sick';
    if (k.strain >= 1) return k.need;
    return 'healthy';
}

export function setFamilyState(m: Member, s: FamilyState): void
{
    const k = run.family[m];
    k.strain = s === 'healthy' ? 0 : s === 'sick' ? SICK_AT : s === 'lost' ? LOST_AT : 1;
    if (s === 'hungry' || s === 'cold') k.need = s;
}

export const alive = (): Member[] => MEMBERS.filter(m => familyState(m) !== 'lost');

export type Costs = { rent: number; food: number; heat: number };
export function costs(): Costs
{
    if (run.freeNeeds) return { rent: 0, food: 0, heat: 0 };
    return { rent: REAL_CLUBS ? CAPACITY_TIERS[tierOf(clubData(homeNow.slug))].rent : RENT_COST, food: FOOD_COST_EACH * Math.max(1, alive().length), heat: HEAT_COST[run.day] ?? 12 };
}

/** What the day earned, after citation deductions. */
export const denyBonusTotal = (): number => run.today.correctDenials * DENY_BONUS - run.today.confessedDenials * (DENY_BONUS - CONFESS_DENY_BONUS);
export const net = (): number => Math.max(0, run.today.pay + run.today.bribes + denyBonusTotal() - run.today.dock);

/**
 * The night: the chosen needs are paid, an unmet one strains the family. Food weighs on the child, heat on the
 * elder mother (twice as hard). Rent unpaid a second night running strains everyone; the third is eviction. A fully
 * paid night heals 1 strain, but a sick member does not drop below the sick line without medicine.
 */
export function applyNight(paid: { rent: boolean; food: boolean; heat: boolean; med: boolean }): string[]
{
    const c = costs();
    run.savings = Math.max(0, run.savings - (paid.rent ? c.rent : 0) - (paid.food ? c.food : 0) - (paid.heat ? c.heat : 0) - (paid.med ? MEDICINE_COST : 0));
    const notes: string[] = [];
    if (run.freeNeeds) {
        for (const m of alive()) run.family[m].strain = 0;
        run.rentMissed = 0;
        return notes;
    }
    const full = paid.rent && paid.food && paid.heat;
    const rentHurts = !paid.rent && run.rentMissed >= 1;
    for (const m of alive()) {
        const k = run.family[m];
        const sick = k.strain >= SICK_AT;
        let add = 0;
        if (!paid.food) { add += m === 'child' ? 2 : 1; k.need = 'hungry'; }
        if (!paid.heat) { add += m === 'parent' ? 2 : 1; if (paid.food || m === 'parent') k.need = 'cold'; }
        if (rentHurts) add += 1;
        if (add > 0) k.strain = Math.min(LOST_AT, k.strain + add);
        else if (full) k.strain = Math.max(sick && !paid.med ? SICK_AT : 0, k.strain - 1);
        if (k.strain >= LOST_AT) notes.push(t('night.gone', { who: memberName(m) }));
        else if (sick && full && !paid.med && k.strain === SICK_AT) notes.push(t('night.needmed', { who: memberName(m) }));
    }
    run.rentMissed = paid.rent ? 0 : run.rentMissed + 1;
    if (!paid.rent) {
        if (run.rentMissed >= EVICT_AFTER) notes.push(t('night.evict'));
        else if (run.rentMissed === 2) notes.push(t('night.final'));
        else notes.push(t('night.knock'));
    }
    return notes;
}

/** A line from the family about one member, as the ledger shows it. */
export function familyNote(m: Member): string
{
    const s = familyState(m);
    const who = memberName(m);
    if (s === 'healthy') return m === 'child' ? t('note.healthy.child') : t('note.healthy', { who });
    if (s === 'hungry') return m === 'child' ? t('note.hungry.child') : t('note.hungry', { who });
    if (s === 'cold') return m === 'parent' ? t('note.cold.parent') : t('note.cold', { who });
    if (s === 'sick') return t('note.sick', { who });
    return t('note.lost', { who });
}
