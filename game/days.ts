import { lang, monthName, monthNameFull, t, tk, type Key } from './i18n.js';
import { REAL_CLUBS, homeNow } from './config.js';
import { CLUB_DATA, CAPACITY_TIERS, clubData, sharesGround, tierOf, type ClubData } from './clubs.js';

// The eight match days, their dates and the Daily Rulebook: one new color-coded tab each day.

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** A date is a day number: year * 365 + day of the year (0-based). No leap years at this booth. */
export const date = (year: number, month: number, day: number): number => {
    let doy = day - 1;
    for (let m = 0; m < month - 1; m++) doy += MONTH_DAYS[m];
    return year * 365 + doy;
};

const ymd = (d: number): { year: number; month: number; day: number } => {
    const year = Math.floor(d / 365);
    let doy = d - year * 365;
    let m = 0;
    while (doy >= MONTH_DAYS[m]) { doy -= MONTH_DAYS[m]; m++; }
    return { year, month: m, day: doy + 1 };
};

export function formatDate(d: number): string
{
    const { year, month, day } = ymd(d);
    return `${String(day).padStart(2, '0')} ${monthName(month)} ${String(year).slice(-2)}`;
}

/** The match date as shown at the top of the booth: "15 March 2026" / "15 de marzo de 2026". */
export function formatHudDate(d: number): string
{
    const { year, month, day } = ymd(d);
    return t('hud.date', { d: day, month: monthNameFull(month), year });
}

export type Club = { id: string; name: string; colors: string; a: string; b: string; crest?: string; words?: [string, string] };   // `colors` is the id its colour words are filed under
/** A club's colours in words, in the current language: 'blue-and-yellow', 'azul y amarillo'. */
export const colorsOf = (c: Club): string => (c.words ? c.words[lang() === 'es' ? 1 : 0] : t(`colors.${c.colors}` as Key));
const FICTION: Club[] = [
    { id: 'home', name: 'CELESTE', colors: 'home', a: '#2a56b0', b: '#f2c218' },
    { id: 'rojinegro', name: 'ROJINEGRO', colors: 'rojinegro', a: '#d02828', b: '#141414' },
    { id: 'verdinegro', name: 'VERDINEGRO', colors: 'verdinegro', a: '#1f9a4a', b: '#141414' },
    { id: 'granate', name: 'GRANATE', colors: 'granate', a: '#8a1a3a', b: '#f0f0f0' },
    { id: 'aurinegro', name: 'AURINEGRO', colors: 'aurinegro', a: '#e8c020', b: '#141414' },
    { id: 'naranja', name: 'NARANJA', colors: 'naranja', a: '#f08a20', b: '#ffffff' },
];
/** A club as the game uses it: the real club's data under the id the rest of the game knows. */
const asClub = (d: ClubData, id: string): Club => ({ id, name: d.name, colors: id, a: d.a, b: d.b, crest: d.slug, words: d.words });
/** The real clubs: the player's own club is the id 'home'; every other crest club has its crest slug as its id. Rebuilt when the player picks a club. */
const realClubs = (): Club[] => [asClub(clubData(homeNow.slug), 'home'), ...CLUB_DATA.filter(c => c.slug !== homeNow.slug).map(c => asClub(c, c.slug))];
export const CLUBS: Club[] = REAL_CLUBS ? realClubs() : FICTION;
export const clubOf = (id: string): Club => CLUBS.find(c => c.id === id) ?? CLUBS[0];

/** Support this club from now on: it becomes the home club (and gets the stadium); the other crest clubs become the opponents. */
export function setHomeClub(slug: string): void
{
    if (!REAL_CLUBS) return;
    homeNow.slug = clubData(slug).slug;
    CLUBS.splice(0, CLUBS.length, ...realClubs());
}

// ---------------------------------------------------------------- the fixtures
/** The club ids of the eight home match days: days 1-7 are other crest clubs (no repeats, never the classic rival), day 8 is the derby. */
let FIXTURES: string[] = [];
const FICTION_FIXTURES = ['verdinegro', 'naranja', 'rojinegro', 'granate', 'aurinegro', 'verdinegro', 'naranja', 'rojinegro'];
export const fixtures = (): readonly string[] => FIXTURES;
export function drawFixtures(shuffle: <T>(a: T[]) => T[]): string[]
{
    if (!REAL_CLUBS) { FIXTURES = FICTION_FIXTURES; return FIXTURES; }
    const rival = rivalOf(homeNow.slug).slug;
    const pool = shuffle(CLUB_DATA.filter(c => c.slug !== homeNow.slug && c.slug !== rival).map(c => c.slug));
    FIXTURES = [...pool.slice(0, 7), rival];
    return FIXTURES;
}
/** The club's classic rival (day 8) and what to call the fixture: 'clasico' for a real clásico, 'caliente' for the nearest-rival fallbacks. */
export function rivalOf(slug: string): { slug: string; kind: 'clasico' | 'caliente' }
{
    const r = clubData(slug).rival;
    return r ?? { slug: CLUB_DATA.find(c => c.slug !== slug && c.stadium)?.slug ?? 'river', kind: 'caliente' };
}
drawFixtures(a => a);   // a fixed first list until a run begins (run.ts draws a shuffled one)
export const BAN_FROM_DAY = 3;

export type RuleKey =
    | 'basic-docs' | 'ticket-date' | 'id-expiry' | 'names' | 'photo'
    | 'gates' | 'ticket-crest' | 'rival-ban' | 'vax' | 'member' | 'guest-list' | 'press-list' | 'city-ban' | 'sections' | 'flares';

export type Place = 'sunny' | 'dusk' | 'rain';

export type Tab = { title: string; color: string; rules: RuleKey[] };   // `title` is the id of the tab's name (tabTitle gives the words)
export const tabTitle = (tab: Tab): string => tk(`tab.${tab.title}`);

/** Each day's tab, added to the rulebook that morning. */
export const TABS: Tab[] = [
    { title: 'ENTRY', color: '#e8d26a', rules: ['basic-docs', 'ticket-date', 'id-expiry', 'names', 'photo'] },
    { title: 'GATES', color: '#7fc8f0', rules: ['gates', 'ticket-crest'] },
    { title: 'DERBY', color: '#e05a5a', rules: ['rival-ban', 'member'] },
    { title: 'HEALTH', color: '#7ed07e', rules: ['vax'] },
    { title: 'VIP', color: '#f0c040', rules: ['guest-list'] },
    { title: 'PRESS', color: '#6a96ec', rules: ['press-list'] },
    { title: 'FORGERY', color: '#c890ec', rules: ['city-ban'] },
    { title: 'FINAL', color: '#f09a48', rules: ['sections', 'flares'] },   // flares: El Turco's derby job (capo.ts)
];

/** Every rule the player must enforce on day n, in rulebook order, with the day's new tab marked. */
export function rulesOnDay(n: number): { key: RuleKey; tab: Tab; isNew: boolean }[]
{
    const d = Math.max(1, Math.min(TABS.length, n));
    const out: { key: RuleKey; tab: Tab; isNew: boolean }[] = [];
    for (let i = 0; i < d; i++) {
        const tab = TABS[i];
        for (const key of tab.rules) out.push({ key, tab, isNew: i === d - 1 });
    }
    return out;
}

export type DayInfo = {
    n: number;
    name: string;
    place: Place;
    today: number;
    gates: string[];
    sections: string[];
    shift: number;       // seconds the gate is open
    rush: boolean;       // a Kickoff Rush near the end of the shift
    rushAt: number;      // seconds left when the rush starts
    flawRate: number;    // chance a fan carries one planted flaw
    subtle: number;      // 0 obvious flaws … 1 subtle ones
    faded: boolean;      // papers printed in faint ink: the Desk Lamp brings them back
    arriveEvery: number; // seconds between new fans joining the line
    rushEvery: number;   // the same, in a rush
    opponent: Club;      // today's fixture: CELESTE against this club
    derby: boolean;      // the finale: the longest rush
    derbyKind: 'clasico' | 'caliente' | null;   // what the derby is called on the fixture card (day 8 only)
    sharedGround: boolean;   // day 8 only: the rival plays at your ground too, so their fans' tickets look home-valid
    lateRate: number;    // chance a fan hands one paper a few seconds late, after rummaging (fans.ts makeFan)
    decoyRate: number;   // chance a clean fan carries an edge-valid paper (expires today, dose on the cut-off...): fans.ts DECOYS
    faintRate: number;   // chance one date field on a fan's papers is printed faint, clean or flawed alike (from day 6)
    freeWarnings: number;   // the day's first citations that only warn (2, then 1 from FEWER_WARNINGS_FROM)
};

// ---------------------------------------------------------------- conditional papers (difficulty ramp, 5 Dec 2026)
/** From this day the membership pass is asked only of fans in these sections; ESTE and OESTE need none. */
export const MEMBER_SECTORS_FROM = 4;
export const MEMBER_SECTIONS = ['NORTE', 'SUR'];
/** From this day the vaccination card is asked only of fans aged VAX_AGE or more (read the DNI birth date). */
export const VAX_AGE_FROM = 6;
export const VAX_AGE = 50;
/** From this day a deny needs a reason: the rule the fan broke, picked from today's rules (Ema, 5 Dec 2026). */
export const REASON_FROM_DAY = 6;
/** From this day the player can ask a fan for a paper: a rule in the book, then the empty pass tray. */
export const ASK_FROM_DAY = 5;
/** The day's late-paper rate: none on days 1-2, then a little more each day (docs/design/rules-and-documents.md). */
const LATE_RATE = [0, 0, 0.10, 0.15, 0.20, 0.25, 0.30, 0.30];
/** The first day with edge-valid clean fans; from it the rulebook says accents and an expiry date of today are fine. */
export const DECOYS_FROM = 3;
/** Edge-valid clean fans by day (difficulty ramp): a blind deny loses coins. */
const DECOY_RATE = [0, 0, 0.10, 0.15, 0.20, 0.25, 0.30, 0.35];
/** One faint date field by day, from day 6: the same share for clean and flawed fans, so faint ink is no tell. */
const FAINT_RATE = [0, 0, 0, 0, 0, 0.25, 0.30, 0.35];

// ---------------------------------------------------------------- the day ramp: numbers (difficulty ramp, 5 Dec 2026)
/** Share of fans with one planted flaw, by day (was min(0.62, 0.32 + day×0.04)). */
const FLAW_RATE = [0.36, 0.40, 0.46, 0.50, 0.55, 0.60, 0.64, 0.66];
/** Share of flaws in their subtle form, by day (was 0, 0, .3, .3, .55, .55, .85, .85). */
const SUBTLE_RATE = [0, 0.15, 0.35, 0.45, 0.60, 0.70, 0.85, 0.95];
/** Seconds between fans joining the line at spawn ×1.0: 7.6 on day 1 down to 3.4 on day 8 (was max(4, 8 − 0.4d)). */
export const arriveEveryOn = (d: number): number => Math.max(3.2, 8.2 - 0.6 * d);
/** The same in the rush: 2.25 on day 3 down to 1.0 on day 8 (was max(1.2, 3 − 0.2d), 1.1 on day 8). */
export const rushEveryOn = (d: number): number => Math.max(1.0, 3.0 - 0.25 * d);
/** From this day a shift has one free warning instead of two. */
export const FEWER_WARNINGS_FROM = 5;
export const freeWarningsOn = (d: number): number => (d >= FEWER_WARNINGS_FROM ? 1 : 2);
/** Debug (`cheat ramp legacy`): the numbers before the ramp, for tuning runs that compare the two. */
export const rampControl = { legacy: false };
/** The birth date (day number) on or before which a fan is VAX_AGE or older on `today`. */
export const ageCutoff = (today: number, age = VAX_AGE): number => today - age * 365;

const opponentId = (d: number): string => (FIXTURES[d - 1] ?? FICTION_FIXTURES[d - 1]);

const GATES = [['A', 'B', 'C', 'D'], ['A', 'C'], ['B', 'C'], ['A', 'B'], ['C', 'D'], ['A', 'D'], ['B', 'D'], ['A', 'C']];

export const ALL_GATES = ['A', 'B', 'C', 'D'];
/** The gates open on day n (1-8). */
export const gatesOn = (n: number): string[] => GATES[Math.max(1, Math.min(8, n)) - 1];
export const ALL_SECTIONS = ['NORTE', 'SUR', 'ESTE', 'OESTE'];
export const FIRST_DAY = date(2026, 3, 7);
export const DAY_GAP = 4;

export function dayInfo(n: number): DayInfo
{
    const d = Math.max(1, Math.min(8, n));
    const spawn = REAL_CLUBS ? CAPACITY_TIERS[tierOf(clubData(homeNow.slug))].spawn : 1;
    return {
        n: d,
        name: tk(`day.${d}`),
        place: d <= 3 ? 'sunny' : d <= 6 ? 'dusk' : 'rain',
        today: FIRST_DAY + (d - 1) * DAY_GAP,
        gates: GATES[d - 1],
        sections: d === 8 ? ['NORTE', 'SUR'] : ALL_SECTIONS,
        shift: d === 1 ? 120 : d === 8 ? 125 : 110,
        rush: d >= 3,
        rushAt: d === 8 ? 40 : d === 7 ? 35 : 30,   // the rush is the last 30 to 40 s; the final's is the longest
        flawRate: rampControl.legacy ? Math.min(0.62, 0.32 + d * 0.04) : FLAW_RATE[d - 1],
        subtle: rampControl.legacy ? (d <= 2 ? 0 : d <= 4 ? 0.3 : d <= 6 ? 0.55 : 0.85) : SUBTLE_RATE[d - 1],
        faded: d >= 7,
        arriveEvery: (rampControl.legacy ? Math.max(4, 8 - d * 0.4) : arriveEveryOn(d)) / spawn,   // a bigger ground, a denser line (clubs.ts CAPACITY_TIERS)
        rushEvery: (rampControl.legacy ? (d === 8 ? 1.1 : Math.max(1.2, 3 - d * 0.2)) : rushEveryOn(d)) / spawn,
        opponent: clubOf(opponentId(d)),
        derby: d === 8,
        derbyKind: d === 8 && REAL_CLUBS ? rivalOf(homeNow.slug).kind : null,
        sharedGround: d === 8 && REAL_CLUBS && sharesGround(clubData(homeNow.slug), clubData(rivalOf(homeNow.slug).slug)),
        lateRate: LATE_RATE[d - 1],
        decoyRate: DECOY_RATE[d - 1],
        faintRate: FAINT_RATE[d - 1],
        freeWarnings: rampControl.legacy ? 2 : freeWarningsOn(d),
    };
}

/** The day's own lists: who is on the guest list, which outlets the press may come from. */
export type DayLists = { guests: string[]; press: string[] };

/** The words a rule shows in the rulebook on day n. */
export function ruleText(key: RuleKey, day: DayInfo, lists: DayLists): string
{
    const opp = day.opponent.name, colors = colorsOf(day.opponent);
    switch (key) {
        case 'ticket-date': return t('rule.ticket-date', { date: formatDate(day.today) });
        case 'gates': return t('rule.gates', { gates: day.gates.join(', ') });
        case 'rival-ban': return t('rule.rival-ban', { opp, colors });
        case 'vax': return day.n >= VAX_AGE_FROM
            ? t('rule.vax.age', { date: formatDate(day.today - 365), age: VAX_AGE, born: formatDate(ageCutoff(day.today)) })
            : t('rule.vax', { date: formatDate(day.today - 365) });
        case 'member': return day.n >= MEMBER_SECTORS_FROM ? t('rule.member.sections', { sections: MEMBER_SECTIONS.join(', ') }) : t('rule.member');
        case 'guest-list': return t('rule.guest-list', { list: lists.guests.join(', ') });
        case 'press-list': return t('rule.press-list', { list: lists.press.join(', ') });
        // from day 3 some clean fans sit right on the line (fans.ts DECOYS): the book spells the edge out
        case 'names': return day.n >= DECOYS_FROM ? `${tk('rule.names')} ${t('rule.names.accents')}` : tk('rule.names');
        case 'id-expiry': return day.n >= DECOYS_FROM ? `${tk('rule.id-expiry')} ${t('rule.id-expiry.today')}` : tk('rule.id-expiry');
        default: return tk(`rule.${key}`);
    }
}

/** The short name of a rule, as a Citation Slip prints it. */
export const ruleShort = (key: RuleKey): string => tk(`short.${key}`);
