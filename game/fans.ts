// The fans at the window and their papers: each fan's papers are all valid, or carry one planted flaw.
import { game } from './engine.js';
import { ALL_GATES, ALL_SECTIONS, BAN_FROM_DAY, CLUBS, DAY_GAP, MEMBER_SECTIONS, MEMBER_SECTORS_FROM, VAX_AGE_FROM, ageCutoff, clubOf, dayInfo, gatesOn, type DayInfo, type RuleKey } from './days.js';
import { tk, tl, type ListKey } from './i18n.js';
import { run, OUTLETS, VIP_NAMES, VIP_SEX, type FanType } from './run.js';
import { facesFor, hairsFor, partsOk } from './fanParts.js';
import { FAN_LISTS } from './fanLines.js';
import { MAX_SEX_STREAK, bagDraw, commitShown, faceKeyOf, nextSex, recent, resetVariety, uniqueCode, variety, varietyStats } from './fanVariety.js';

export type Sex = 'M' | 'F';
export type Face = { skin: number; hair: number; style: number; mustache: boolean; glasses: boolean; sex?: Sex; head?: string; hairdo?: string };
/** A fan's papers, plus `notice`: the booth's rejection notice, printed for a fan with no ticket (never in `Fan.docs`). */
export type DocKind = 'id' | 'ticket' | 'member' | 'vip' | 'press' | 'vax' | 'notice';
export type Jersey = 'home' | 'away' | 'suit' | 'press';

export type Papers = {
    id: { name: string; sex: Sex; birth: number; city: string; expiry: number; badge: string; photo: Face; faint: boolean };
    ticket: { name: string; date: number; gate: string; section: string; code: string; crest: string; club: string; away: boolean };   // crest: the club whose crest is printed (home unless forged); club: the side the holder supports; away: an away-sector ticket
    member: { name: string; number: string; renewal: number; crest: string };
    vip: { name: string; tier: string; host: string };
    press: { name: string; outlet: string; date: number; photo: Face };
    vax: { name: string; clinic: string; date: number };
};

export type Flaw = {
    kind: string;
    rule: RuleKey;          // the rule it breaks, as the Citation Slip names it
    fields: string[];       // the fields that, tapped together, question it ('id:*' is any ID field)
    hidden: boolean;        // faint on the paper until questioned or lit by the Desk Lamp
};

export type Fan = {
    type: FanType;
    name: string;
    sex: Sex;
    face: Face;
    jersey: Jersey;
    club: string;           // an away fan's club (their jersey and ID badge); 'home' for everyone else
    papers: Papers;
    docs: DocKind[];
    flaw: Flaw | null;
    bribe: boolean;
    hello: string;
    revealed: boolean;
    late: DocKind | null;   // a paper the fan hands a few seconds after the rest (still in `docs`); null: all at once
    exempt: DocKind[];      // papers today's conditional rules do not ask of this fan (member outside NORTE/SUR, vax under 50)
    decoy: DecoyKind | null;   // a clean fan with an edge-valid paper (expires today, dose on the cut-off...): still valid
    faint: string | null;   // a date field printed faint (from day 6, clean and flawed fans alike), e.g. 'ticket:date'
    squinted: boolean;      // the player picked the faint field: it now reads
};

/** Edge-valid papers on clean fans (decoyRate): they look wrong at a glance and are not. */
export type DecoyKind = 'expiry-today' | 'vax-cutoff' | 'renewal-today' | 'accent' | 'new-gate' | 'age-cutoff';
/** The date fields one of which may be printed faint, and the paper each sits on. */
export const DATE_FIELDS = ['id:expiry', 'ticket:date', 'member:renewal', 'vax:date', 'press:date'] as const;

export const SKINS = ['#f1c9a5', '#d9a47a', '#b07850', '#7a5236'];
export const HAIRS = ['#2a1a10', '#5a3a1a', '#c8a040', '#9a9a9a', '#a03a1a'];

// First names are split by the sex they read as, so a DNI name always matches the fan at the window.
export const FIRST_M = ['Lucas', 'Diego', 'Matias', 'Facundo', 'Gonzalo', 'Santiago', 'Nicolas', 'Ezequiel', 'Hernan', 'Joaquin'] as const;
export const FIRST_F = ['Martina', 'Sofia', 'Valentina', 'Camila', 'Julieta', 'Agustina', 'Florencia', 'Lucia', 'Paula', 'Rocio'] as const;
const LAST = ['Gomez', 'Fernandez', 'Rodriguez', 'Lopez', 'Diaz', 'Martinez', 'Perez', 'Sosa', 'Romero', 'Alvarez',
    'Torres', 'Ruiz', 'Benitez', 'Acosta', 'Medina', 'Herrera', 'Suarez', 'Aguirre', 'Molina', 'Ponce'];
const CITIES = ['BUENOS AIRES', 'ROSARIO', 'LA PLATA', 'MENDOZA', 'SALTA', 'TUCUMAN', 'MAR DEL PLATA', 'CORDOBA'];
const CLINICS = ['CLINICA SAN JOSE', 'HOSPITAL ITALIANO', 'SANATORIO GUEMES', 'POLICLINICO SUR'];
const TIERS = ['GOLD', 'PLATINUM', 'PALCO'];

/** What a fan says when caught is filed under `confess.<flaw kind>` in i18n; hellos, chamuyos, fine and bluff are lists there too. */

/**
 * The share of fans who open nervous. It is the same for every fan, clean or flawed, so the tone of a hello never
 * gives a flaw away (Ema, 5 Dec 2026: no excuse greetings; flaw lines only come out when the player questions).
 */
export const NERVOUS_RATE = 0.3;

/**
 * Arrival line: neutral or nervous, at the same rates for clean and flawed fans. A neutral hello may also be one of
 * the fan type's own lines (a VIP, the press, an away fan or a fan with a banknote looks like one anyway). The old
 * `excuse.<flaw>` and `arrival.valid` pools are no longer drawn (they told the player which fan was flawed).
 */
export function greeting(fan: Fan): string
{
    if (rng().chance(NERVOUS_RATE)) return pick(tl('greet.nervous'));
    const own = tl(`hello.${fan.type}` as ListKey);
    return pick([...tl('greet.neutral'), ...own]);
}

const rng = () => game.rng;
const pick = <T>(a: ReadonlyArray<T>): T => rng().pick(a);

/** A name without its accents: "Nicolás Gómez" and "Nicolas Gomez" are the same person on the papers. */
export const plain = (name: string): string => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** The accented spelling of a name the game spells plain, or null when neither part takes an accent. */
const ACCENTS: Record<string, string> = { Matias: 'Matías', Nicolas: 'Nicolás', Hernan: 'Hernán', Joaquin: 'Joaquín', Sofia: 'Sofía', Lucia: 'Lucía', Rocio: 'Rocío',
    Gomez: 'Gómez', Fernandez: 'Fernández', Rodriguez: 'Rodríguez', Lopez: 'López', Diaz: 'Díaz', Martinez: 'Martínez', Perez: 'Pérez',
    Benitez: 'Benítez', Suarez: 'Suárez' };
export function accented(name: string): string | null
{
    const out = name.split(' ').map(w => ACCENTS[w] ?? w).join(' ');
    return out === name ? null : out;
}

/** The first-name sex of a full name, or null if it is not in the game's pools. */
export function sexOfName(name: string): Sex | null
{
    const full = plain(name.trim());
    if (VIP_SEX[full]) return VIP_SEX[full];
    const first = full.split(/\s+/)[0] ?? '';
    if ((FIRST_F as readonly string[]).includes(first)) return 'F';
    if ((FIRST_M as readonly string[]).includes(first)) return 'M';
    const vip = Object.entries(VIP_SEX).find(([n]) => n.startsWith(`${first} `));
    if (vip) return vip[1];
    // a first name with a one-letter slip (a subtle name flaw) still reads as the name it was meant to be
    const near = (pool: readonly string[]): boolean => pool.some(x => editDistance(x, first) <= 1);
    const f = near(FIRST_F), m = near(FIRST_M);
    return f !== m ? (f ? 'F' : 'M') : null;
}
/** Levenshtein distance between two short words. */
function editDistance(a: string, b: string): number
{
    const row = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
        let prev = row[0]; row[0] = i;
        for (let j = 1; j <= b.length; j++) {
            const cur = row[j];
            row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
            prev = cur;
        }
    }
    return row[b.length];
}

/** The sex filed on the face, with the old head/style guess as a fallback for a face saved before part ids existed. */
export function sexOfFace(face: Face): Sex
{
    if (face.sex === 'M' || face.sex === 'F') return face.sex;
    if (face.mustache) return 'M';
    const skin = ((face.skin % 4) + 4) % 4;
    if (skin === 1 || skin === 2) return 'M';
    if (skin === 3) return 'F';
    return ((face.style % 4) + 4) % 4 === 1 ? 'F' : 'M';
}

const pickOther = <T extends { id: string }>(pool: readonly T[], id: string | undefined): T =>
{
    const options = id != null ? pool.filter(x => x.id !== id) : [...pool];
    return pick(options.length ? options : pool);
};

export const fullName = (sex: Sex): string => `${pick(sex === 'F' ? FIRST_F : FIRST_M)} ${pick(LAST)}`;
/**
 * A new fan's own name: shuffle bags of first names and surnames, no first name or surname from the last few fans,
 * and no full name already seen this run (200 per sex, so a run of ~160 fans never needs one twice).
 */
export function freshName(sex: Sex): string
{
    const firsts = sex === 'F' ? FIRST_F : FIRST_M;
    const avoidFirst = new Set(recent(4, sex).map(s => s.first));
    const avoidLast = new Set(recent(6).map(s => s.last));
    let name = '';
    for (let i = 0; i < 12; i++) {
        name = `${bagDraw(`first-${sex}`, firsts, avoidFirst)} ${bagDraw('last', LAST, avoidLast)}`;
        if (variety.legacy || !variety.names.has(name)) break;
    }
    return name;
}

/**
 * A new fan's own face: heads and hairdos from shuffle bags per sex, never the head of the last fans of that sex
 * (up to 3, fewer if the pool is smaller), and no full face (head, hairdo, hair colour, glasses) already seen this run.
 */
export function freshFace(sex: Sex, vip = false): Face
{
    if (variety.legacy) return randomFace(sex);
    const heads = facesFor(sex), hairs = hairsFor(sex);
    const avoidHead = new Set(recent(Math.min(3, heads.length - 1), sex).map(s => s.head));
    const avoidHair = new Set(recent(Math.min(2, hairs.length - 1), sex).map(s => s.hairdo));
    let face: Face = randomFace(sex);
    for (let i = 0; i < 12; i++) {
        const headId = bagDraw(`head-${sex}`, heads.map(h => h.id), avoidHead);
        const hairId = bagDraw(`hair-${sex}`, hairs.map(h => h.id), avoidHair);
        const head = heads.find(h => h.id === headId)!, hairdo = hairs.find(h => h.id === hairId)!;
        face = { sex, head: head.id, hairdo: hairdo.id, skin: head.skinIdx, style: hairdo.styleIdx,
            hair: rng().int(0, HAIRS.length - 1), mustache: head.facialHair, glasses: vip || rng().chance(0.2) };
        if (!variety.faces.has(faceKeyOf(face))) break;
    }
    // still a seen face after the tries: walk the hair colours and glasses until it is new
    for (let k = 0; k < HAIRS.length * 2 && variety.faces.has(faceKeyOf(face)); k++)
        face = { ...face, hair: (face.hair + 1) % HAIRS.length, glasses: !vip && k % HAIRS.length === HAIRS.length - 1 ? !face.glasses : face.glasses };
    return face;
}
export { commitShown, resetVariety, MAX_SEX_STREAK };

export const randomFace = (sex: Sex = 'M'): Face =>
{
    const head = pick(facesFor(sex)), hairdo = pick(hairsFor(sex));
    return {
        sex, head: head.id, hairdo: hairdo.id, skin: head.skinIdx, style: hairdo.styleIdx,
        hair: rng().int(0, HAIRS.length - 1), mustache: head.facialHair, glasses: rng().chance(0.2),
    };
};
/** A face that is clearly someone else, or, when subtle, the same face with one small change, always of the same sex. */
function otherFace(f: Face, subtle: boolean): Face
{
    const sex = sexOfFace(f);
    if (subtle) {
        const h = pickOther(hairsFor(sex), f.hairdo);
        return { ...f, sex, hairdo: h.id, style: h.styleIdx };
    }
    const head = pickOther(facesFor(sex), f.head);
    const h = pickOther(hairsFor(sex), f.hairdo);
    return { ...f, sex, head: head.id, hairdo: h.id, skin: head.skinIdx, style: h.styleIdx, mustache: head.facialHair };
}
/** A subtle name slip: one letter off in the first name or the surname, or two letters swapped. */
function subtleName(name: string): string
{
    const [first, last] = name.split(' ');
    const way = rng().int(0, 2);
    if (way === 0) {   // keep it a name that still reads as the same sex
        const f = misspell(`${last} ${first}`).split(' ')[1];
        if (f !== first && sexOfName(`${f} ${last}`) === sexOfName(name)) return `${f} ${last}`;
    }
    if (way === 1) {
        const chars = [...last];
        for (let tries = 0; tries < 8; tries++) {
            const i = rng().int(1, chars.length - 2);
            if (chars[i] !== chars[i + 1]) { [chars[i], chars[i + 1]] = [chars[i + 1], chars[i]]; return `${first} ${chars.join('')}`; }
        }
    }
    return misspell(name);
}
/** The club (not `not`) whose two colours sit nearest this club's: a forged crest that reads right at a glance. */
function nearestClub(id: string, not: string[]): string
{
    const rgb = (h: string): number[] => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const dist = (x: string, y: string): number => rgb(x).reduce((sum, v, i) => sum + (v - rgb(y)[i]) ** 2, 0);
    const me = clubOf(id);
    const options = CLUBS.filter(c => c.id !== id && !not.includes(c.id));
    return options.reduce((best, c) => (dist(c.a, me.a) + dist(c.b, me.b) < dist(best.a, me.a) + dist(best.b, me.b) ? c : best), options[0]).id;
}
function misspell(name: string): string
{
    const [first, last] = name.split(' ');
    const swaps: Record<string, string> = { z: 's', s: 'z', e: 'a', a: 'e', i: 'y', o: 'u', r: 'rr', n: 'm' };
    const chars = [...last];
    for (let i = chars.length - 1; i > 0; i--) {
        const c = chars[i];
        if (swaps[c]) { chars[i] = swaps[c]; return `${first} ${chars.join('')}`; }
    }
    return `${first} ${last}e`;
}

type FlawMaker = {
    kind: string;
    from: number;
    fits: (f: Fan) => boolean;
    make: (f: Fan, day: DayInfo, subtle: boolean) => Flaw;
};

const shift = (subtle: boolean, near: [number, number], far: [number, number]): number =>
    subtle ? rng().int(near[0], near[1]) : rng().int(far[0], far[1]);

const FLAWS: FlawMaker[] = [
    { kind: 'expired-id', from: 1, fits: () => true, make: (f, d, s) => {
        f.papers.id.expiry = d.today - shift(s, [1, 3], [120, 1400]);   // subtle: expired yesterday, or a day or two before
        return { kind: 'expired-id', rule: 'id-expiry', fields: ['id:expiry', 'rule:id-expiry'], hidden: false };
    } },
    { kind: 'ticket-date', from: 1, fits: f => f.docs.includes('ticket'), make: (f, d, s) => {
        // subtle from day 7: a ticket for the last fecha, four days ago; otherwise a day to three off
        f.papers.ticket.date = s && d.n >= LAST_FECHA_FROM && rng().chance(0.5) ? d.today - DAY_GAP
            : d.today + (rng().chance(0.5) ? 1 : -1) * shift(s, [1, 3], [14, 60]);
        return { kind: 'ticket-date', rule: 'ticket-date', fields: ['ticket:date', 'rule:ticket-date'], hidden: false };
    } },
    { kind: 'name', from: 1, fits: f => f.docs.length > 1, make: (f, _d, s) => {
        const other = f.docs.filter(k => k !== 'id');
        const doc = pick(other);
        const changed = s ? subtleName(f.name) : fullName(f.sex);
        const p = f.papers;
        if (doc === 'ticket') p.ticket.name = changed; else if (doc === 'member') p.member.name = changed;
        else if (doc === 'vip') p.vip.name = changed; else if (doc === 'press') p.press.name = changed; else p.vax.name = changed;
        return { kind: 'name', rule: 'names', fields: ['id:name', `${doc}:name`], hidden: false };
    } },
    { kind: 'photo', from: 1, fits: () => true, make: (f, _d, s) => {
        f.papers.id.photo = otherFace(f.face, s);
        return { kind: 'photo', rule: 'photo', fields: ['id:photo', 'fan'], hidden: false };
    } },
    { kind: 'no-ticket', from: 1, fits: f => f.docs.includes('ticket') && f.type !== 'bribe', make: f => {
        f.docs = f.docs.filter(k => k !== 'ticket');
        return { kind: 'no-ticket', rule: 'basic-docs', fields: ['rule:basic-docs', 'id:*'], hidden: false };
    } },
    { kind: 'gate', from: 2, fits: f => f.docs.includes('ticket'), make: (f, d, s) => {
        const closed = ALL_GATES.filter(g => !d.gates.includes(g));
        // subtle: a closed gate whose letter sits next to an open one (B when A and C are open)
        const near = closed.filter(g => d.gates.some(o => Math.abs(o.charCodeAt(0) - g.charCodeAt(0)) === 1));
        f.papers.ticket.gate = pick(s && near.length ? near : closed);
        return { kind: 'gate', rule: 'gates', fields: ['ticket:gate', 'rule:gates'], hidden: false };
    } },
    { kind: 'ticket-crest', from: 2, fits: f => f.docs.includes('ticket'), make: (f, _d, s) => {
        // a forged ticket: another club's crest where the home crest belongs; subtle: the club whose colours are nearest home's
        f.papers.ticket.crest = s ? nearestClub('home', [f.club]) : pick(CLUBS.filter(c => c.id !== 'home' && c.id !== f.club)).id;
        return { kind: 'ticket-crest', rule: 'ticket-crest', fields: ['ticket:crest', 'rule:ticket-crest'], hidden: false };
    } },
    { kind: 'vax-old', from: 4, fits: f => f.docs.includes('vax'), make: (f, d, s) => {
        f.papers.vax.date = d.today - 365 - shift(s, [1, 3], [60, 400]);
        return { kind: 'vax-old', rule: 'vax', fields: ['vax:date', 'rule:vax'], hidden: false };
    } },
    { kind: 'no-vax', from: 4, fits: f => f.docs.includes('vax'), make: f => {
        f.docs = f.docs.filter(k => k !== 'vax');
        return { kind: 'no-vax', rule: 'vax', fields: ['rule:vax', 'id:*'], hidden: false };
    } },
    { kind: 'member-old', from: 3, fits: f => f.docs.includes('member'), make: (f, d, s) => {
        f.papers.member.renewal = d.today - shift(s, [1, 3], [40, 300]);
        return { kind: 'member-old', rule: 'member', fields: ['member:renewal', 'rule:member'], hidden: false };
    } },
    { kind: 'member-crest', from: 3, fits: f => f.docs.includes('member'), make: (f, _d, s) => {
        // a forged pass: claims a club that is not the holder's; subtle: the club whose colours are nearest
        f.papers.member.crest = s ? nearestClub(f.club, []) : pick(CLUBS.filter(c => c.id !== f.club)).id;
        return { kind: 'member-crest', rule: 'member', fields: ['member:crest', 'rule:member'], hidden: false };
    } },
    { kind: 'no-member', from: 3, fits: f => f.docs.includes('member'), make: f => {
        f.docs = f.docs.filter(k => k !== 'member');
        return { kind: 'no-member', rule: 'member', fields: ['rule:member', 'id:*'], hidden: false };
    } },
    { kind: 'unlisted', from: 5, fits: f => f.type === 'vip', make: f => {
        const pool = VIP_NAMES.filter(n => !run.lists.guests.includes(n) && sexOfName(n) === f.sex);
        const name = pick(pool.length ? pool : VIP_NAMES.filter(n => sexOfName(n) === f.sex));
        renameAll(f, name);
        return { kind: 'unlisted', rule: 'guest-list', fields: ['vip:name', 'rule:guest-list'], hidden: false };
    } },
    { kind: 'press-outlet', from: 6, fits: f => f.type === 'press', make: f => {
        f.papers.press.outlet = pick(OUTLETS.filter(o => !run.lists.press.includes(o)));
        return { kind: 'press-outlet', rule: 'press-list', fields: ['press:outlet', 'rule:press-list'], hidden: false };
    } },
    { kind: 'press-date', from: 6, fits: f => f.type === 'press', make: (f, d, s) => {
        f.papers.press.date = d.today - shift(s, [1, 4], [20, 90]);
        return { kind: 'press-date', rule: 'press-list', fields: ['press:date', 'rule:press-list'], hidden: false };
    } },
    { kind: 'city', from: 7, fits: () => true, make: f => {
        f.papers.id.city = 'CORDOBA';
        return { kind: 'city', rule: 'city-ban', fields: ['id:city', 'rule:city-ban'], hidden: false };
    } },
    { kind: 'section', from: 8, fits: f => f.docs.includes('ticket'), make: f => {
        f.papers.ticket.section = pick(['ESTE', 'OESTE']);
        return { kind: 'section', rule: 'sections', fields: ['ticket:section', 'rule:sections'], hidden: false };
    } },
];

/**
 * An away fan of today's opponent on a ban day: their club's jersey, or its badge hidden on the ID. On a shared ground (the derby at the
 * Único) they come in the home jersey with the badge faint: only the club line on the ticket gives them away.
 */
function rivalFlaw(f: Fan, subtle: boolean, twist: boolean): Flaw
{
    f.papers.id.badge = f.club;
    if (twist || (subtle && rng().chance(0.6))) {
        f.jersey = 'home';
        f.papers.id.faint = true;
        if (twist) f.papers.ticket.away = false;   // the ticket looks home-valid
        return { kind: 'rival-hidden', rule: 'rival-ban', fields: ['id:badge', 'ticket:club', 'rule:rival-ban'], hidden: true };
    }
    return { kind: 'rival', rule: 'rival-ban', fields: ['fan', 'id:badge', 'ticket:club', 'rule:rival-ban'], hidden: false };
}

function renameAll(f: Fan, name: string): void
{
    f.name = name;
    const p = f.papers;
    p.id.name = name; p.ticket.name = name; p.member.name = name; p.vip.name = name; p.press.name = name; p.vax.name = name;
}

const code = (): string => Array.from({ length: 10 }, () => String(rng().int(0, 9))).join('');

/** A fan for the window on this day: their kind (or a chosen one), their papers, and maybe one planted flaw. */
export function makeFan(day: DayInfo, type?: FanType | null, flawed?: boolean, flawKind?: string): Fan
{
    const n = day.n;
    const kind: FanType = type ?? rng().weighted<FanType>([
        ['home', 6], ['rival', day.derby ? 2.6 : n >= BAN_FROM_DAY ? 1.6 : 0.8], ['vip', n >= 5 ? 1.2 : 0], ['press', n >= 6 ? 1.2 : 0], ['bribe', n >= 3 ? 0.9 : 0],
    ]);
    // An away fan wears the opponent's colours. Days 1-2 the opponent's fans are welcome (away-sector tickets); from day 3 they are barred
    // (and some away fans are of other clubs, who may enter); on the derby day the away fans are all the rival's, all barred.
    const others = CLUBS.filter(c => c.id !== 'home' && c.id !== day.opponent.id);
    const club = kind !== 'rival' ? 'home' : day.derby || n < BAN_FROM_DAY ? day.opponent.id : rng().chance(0.7) ? day.opponent.id : pick(others).id;
    let name: string;
    let sex: Sex;
    if (kind === 'vip') {
        const guests = run.lists.guests.length ? run.lists.guests : [...VIP_NAMES];
        name = pick(guests);
        sex = sexOfName(name) ?? 'M';
    } else {
        sex = nextSex();
        name = freshName(sex);
    }
    const face = freshFace(sex, kind === 'vip');   // VIPs always wear glasses, baked in before the repeat check
    if (kind === 'vip') face.glasses = true;
    const okCities = CITIES.filter(c => n < 7 || c !== 'CORDOBA');
    const papers: Papers = {
        id: { name, sex, birth: day.today - rng().int(18 * 365, 70 * 365), city: pick(okCities), expiry: day.today + rng().int(30, 3000),
            badge: club, photo: { ...face }, faint: false },
        ticket: { name, date: day.today, gate: pick(day.gates), section: pick(day.sections), code: uniqueCode(code), crest: 'home', club, away: kind === 'rival' },
        member: { name, number: uniqueCode(() => `CEL-${rng().int(10000, 99999)}`), renewal: day.today + rng().int(20, 400), crest: club },   // the club this pass belongs to (home, or an away fan's own club)
        vip: { name, tier: pick(TIERS), host: 'J. Riquelme' },
        press: { name, outlet: pick(run.lists.press.length ? run.lists.press : OUTLETS), date: day.today, photo: { ...face } },
        vax: { name, clinic: pick(CLINICS), date: day.today - rng().int(10, 330) },
    };
    const docs: DocKind[] = ['id'];
    if (kind === 'vip') docs.push('vip');
    else if (kind === 'press') docs.push('press');
    else docs.push('ticket');
    // a debug control or El capo asking for a paper flaw: the fan is one today's rules ask that paper of
    if (flawKind && /vax/.test(flawKind)) papers.id.birth = Math.min(papers.id.birth, ageCutoff(day.today) - rng().int(0, 18 * 365));
    if (flawKind && /member/.test(flawKind)) papers.ticket.section = pick(day.sections.filter(x => MEMBER_SECTIONS.includes(x)));
    const exempt: DocKind[] = [];
    // Conditional papers: from day 4 the membership pass only for the NORTE and SUR stands, from day 6 the vaccination card only from age 50.
    if (n >= 3 && (kind === 'home' || kind === 'rival' || kind === 'bribe')) {
        if (n < MEMBER_SECTORS_FROM || MEMBER_SECTIONS.includes(papers.ticket.section)) docs.push('member'); else exempt.push('member');
    }
    if (n >= 4) {
        if (n < VAX_AGE_FROM || papers.id.birth <= ageCutoff(day.today)) docs.push('vax'); else exempt.push('vax');
    }
    const jersey: Jersey = kind === 'rival' ? 'away' : kind === 'vip' ? 'suit' : kind === 'press' ? 'press' : 'home';
    const fan: Fan = { type: kind, name, sex, face, jersey, club, papers, docs, flaw: null, bribe: kind === 'bribe', hello: '', revealed: false, late: null, exempt,
        decoy: null, faint: null, squinted: false };
    const ctl = { ...fanControl };
    fanControl.decoy = null; fanControl.faint = null; fanControl.subtle = null;
    const natural = type == null && flawed === undefined && flawKind === undefined;   // a fan from the line, not one a debug control or the tutorial chose
    if (kind === 'rival' && n >= BAN_FROM_DAY && club === day.opponent.id) {
        fan.flaw = rivalFlaw(fan, ctl.subtle ?? rng().chance(day.subtle), day.sharedGround);
        fan.faint = faintFor(fan, day, ctl.faint);
        fan.late = lateFor(fan, day, natural);
        fan.hello = greeting(fan);
        return fan;
    }
    const wantFlaw = flawed ?? rng().chance(kind === 'bribe' ? 0.75 : day.flawRate);
    if (wantFlaw) {
        const options = FLAWS.filter(m => m.from <= n && m.fits(fan) && (!flawKind || m.kind === flawKind));
        if (options.length) {
            // Later days lean on the newest rules, so each new tab gets tested.
            const maker = rng().weighted(options.map(m => [m, 1 + (m.from === n ? 2 : 0) + (m.from >= n - 1 ? 1 : 0)] as const));
            fan.flaw = maker.make(fan, day, ctl.subtle ?? rng().chance(day.subtle));
        }
    }
    if (!fan.flaw && kind !== 'bribe' && (ctl.decoy || (natural && rng().chance(day.decoyRate)))) fan.decoy = decoyFor(fan, day, ctl.decoy);
    fan.faint = faintFor(fan, day, ctl.faint);
    fan.late = lateFor(fan, day, natural);
    fan.hello = greeting(fan);
    return fan;
}

// ---------------------------------------------------------------- subtler papers: edge-valid decoys and faint date fields
/** From this day a subtle ticket-date flaw may be a ticket for the last fecha (DAY_GAP days ago). */
export const LAST_FECHA_FROM = 7;
/** Debug: the next fan's decoy, faint field ('none' for none) and subtle flag, whatever the day's rates. Read once, by the next makeFan. */
export const fanControl: { decoy: DecoyKind | null; faint: string | null; subtle: boolean | null } = { decoy: null, faint: null, subtle: null };

/** Edge-valid papers: each keeps the fan valid by today's rules, right on the line. */
const DECOYS: { kind: DecoyKind; from: number; fits: (f: Fan, d: DayInfo) => boolean; make: (f: Fan, d: DayInfo) => void }[] = [
    { kind: 'expiry-today', from: 3, fits: () => true, make: (f, d) => { f.papers.id.expiry = d.today; } },
    { kind: 'accent', from: 3, fits: f => accented(f.name) != null && f.type !== 'vip', make: f => { f.papers.id.name = accented(f.name)!; } },
    { kind: 'renewal-today', from: 3, fits: f => f.docs.includes('member'), make: (f, d) => { f.papers.member.renewal = d.today; } },
    { kind: 'new-gate', from: 3, fits: (f, d) => f.docs.includes('ticket') && newGates(d).length > 0, make: (f, d) => { f.papers.ticket.gate = pick(newGates(d)); } },
    { kind: 'vax-cutoff', from: 4, fits: f => f.docs.includes('vax'), make: (f, d) => { f.papers.vax.date = d.today - 365; } },
    // turns 50 today and carries the card, or turns 50 tomorrow and needs none
    { kind: 'age-cutoff', from: VAX_AGE_FROM, fits: f => f.docs.includes('vax') || f.exempt.includes('vax'), make: (f, d) => {
        f.papers.id.birth = f.docs.includes('vax') ? ageCutoff(d.today) : ageCutoff(d.today) + 1;
    } },
];
/** The gates open today that were shut on the day before. */
const newGates = (d: DayInfo): string[] => d.n < 2 ? [] : d.gates.filter(g => !gatesOn(d.n - 1).includes(g));
function decoyFor(fan: Fan, day: DayInfo, want: DecoyKind | null): DecoyKind | null
{
    // debug: a forced accent decoy on a name that takes none gets a name that does (same sex)
    if (want === 'accent' && !accented(fan.name) && fan.type !== 'vip') renameAll(fan, `${fan.sex === 'F' ? 'Sofia' : 'Nicolas'} ${fan.name.split(' ')[1] ?? 'Gomez'}`);
    const options = DECOYS.filter(m => (want ? m.kind === want : m.from <= day.n) && m.fits(fan, day));
    if (!options.length) return null;
    const m = pick(options);
    m.make(fan, day);
    return m.kind;
}
/** A date field printed faint, from day 6: any date field on a paper this fan carries, clean or flawed alike. */
function faintFor(fan: Fan, day: DayInfo, want: string | null): string | null
{
    if (want === 'none') return null;
    const options = DATE_FIELDS.filter(k => fan.docs.includes(k.split(':')[0] as DocKind));
    if (want) return (options as readonly string[]).includes(want) ? want : null;
    return options.length && rng().chance(day.faintRate) ? pick(options) : null;
}

// ---------------------------------------------------------------- late papers and asking for a paper
/** Debug: the next fan's late paper ('none' for none), whatever the day's rate. Read once, by the next makeFan. */
export const lateControl: { next: DocKind | 'none' | null } = { next: null };
/** Which paper a flaw sits on (its first paper field), or null for a missing paper, the face or an ID field. */
const flawPaper = (f: Fan): DocKind | null => {
    for (const k of f.flaw?.fields ?? []) {
        const doc = k.split(':')[0] as DocKind;
        if (doc !== 'id' && f.docs.includes(doc) && k.includes(':') && !k.startsWith('rule:')) return doc;
    }
    return null;
};
/** From this day a flawed fan's late paper is the one that carries the flaw (Pope: newly given papers may carry errors). */
export const LATE_FLAW_FROM = 7;
/**
 * The paper this fan hands late, if any: day 3 clean fans only (the first ones), days 4-6 any fan and any paper but the ID,
 * from day 7 a flawed fan's late paper is the flawed one, so its arrival clears nothing.
 */
function lateFor(f: Fan, day: DayInfo, natural: boolean): DocKind | null
{
    const forced = lateControl.next;
    lateControl.next = null;
    if (forced) return forced !== 'none' && f.docs.includes(forced) && forced !== 'id' ? forced : null;
    if (!natural || day.lateRate <= 0 || !rng().chance(day.lateRate)) return null;
    if (day.n === 3 && f.flaw) return null;
    const options = f.docs.filter(k => k !== 'id');
    if (!options.length) return null;
    if (day.n >= LATE_FLAW_FROM && f.flaw) return flawPaper(f) ?? pick(options);
    return pick(options);
}

/** The paper each rule is about, for asking a fan for it (a rule in the book, then the empty tray). */
export const RULE_PAPER: Record<RuleKey, DocKind> = {
    'basic-docs': 'ticket', 'ticket-date': 'ticket', 'gates': 'ticket', 'ticket-crest': 'ticket', 'sections': 'ticket', 'flares': 'ticket',
    'id-expiry': 'id', 'names': 'id', 'photo': 'id', 'rival-ban': 'id', 'city-ban': 'id',
    'member': 'member', 'vax': 'vax', 'guest-list': 'vip', 'press-list': 'press',
};
/**
 * The fan's answer when asked for a paper: hand it over now (a late paper still in the pocket), say it is already on the
 * tray, or "no me corresponde". That last line is the same for a fan today's rules exempt and for a fan who should have it.
 */
export function askFor(fan: Fan, kind: DocKind, handed: boolean): { line: string; gives: boolean }
{
    if (!fan.docs.includes(kind)) return { line: pick(tl('ask.none')), gives: false };
    if (!handed && fan.late === kind) return { line: pick(tl('late.found')), gives: true };
    return { line: pick(tl('ask.given')), gives: false };
}

/** What the fan says when two fields are questioned, and whether it caught their flaw. */
export function answer(fan: Fan, a: string, b: string): { line: string; caught: boolean }
{
    const flaw = fan.flaw;
    if (flaw && a !== b) {
        const match = (k: string): boolean => flaw.fields.includes(k) || (flaw.fields.includes('id:*') && k.startsWith('id:'));
        if (match(a) && match(b) && !(a.startsWith('id:') && b.startsWith('id:'))) return { line: tk(`confess.${flaw.kind === 'rival-hidden' ? 'rival' : flaw.kind}`), caught: true };
    }
    return { line: pick(tl(flaw ? 'bluff' : 'fine')), caught: false };
}

/** Names and faces that should match this fan's sex: the person, the DNI, the photo, and every paper. A planted name-mismatch still keeps the same sex. */
export function genderMismatch(fan: Fan): string | null
{
    const sex = fan.sex;
    const check = (label: string, got: Sex | null, face?: Face): string | null =>
        got !== sex ? `${fan.name} (${label}=${got ?? '?'}, want ${sex}, head=${(face ?? fan.face).head} hair=${(face ?? fan.face).hairdo})` : null;
    const parts = (label: string, face: Face): string | null => {
        const faceSex = sexOfFace(face);
        if (!face.head || !face.hairdo) return `${fan.name} (${label} missing part ids)`;
        if (!partsOk(faceSex, face.head, face.hairdo)) return `${fan.name} (${label} parts ${face.head}/${face.hairdo} not ok for ${faceSex})`;
        if (faceSex === 'F' && (face.head === '2' || face.head === '3' || face.hairdo === '3')) {
            return `${fan.name} (${label} woman got forbidden part head=${face.head} hair=${face.hairdo})`;
        }
        return null;
    };
    const hits = [
        check('face', sexOfFace(fan.face), fan.face),
        parts('face', fan.face),
        check('id.sex', fan.papers.id.sex),
        check('id.photo', sexOfFace(fan.papers.id.photo), fan.papers.id.photo),
        parts('id.photo', fan.papers.id.photo),
        check('name', sexOfName(fan.name)),
        check('id.name', sexOfName(fan.papers.id.name)),
        check('ticket', sexOfName(fan.papers.ticket.name)),
        check('member', sexOfName(fan.papers.member.name)),
        check('vip', sexOfName(fan.papers.vip.name)),
        check('press', sexOfName(fan.papers.press.name)),
        check('press.photo', sexOfFace(fan.papers.press.photo), fan.papers.press.photo),
        parts('press.photo', fan.papers.press.photo),
        check('vax', sexOfName(fan.papers.vax.name)),
    ].filter((x): x is string => x !== null);
    return hits[0] ?? null;
}

/** Generate `count` fans across all eight days and report any name/face/sex mismatches. */
export function auditFanGenders(count = 200): string
{
    const bad: string[] = [];
    for (let i = 0; i < count; i++) {
        const fan = makeFan(dayInfo((i % 8) + 1));
        const err = genderMismatch(fan);
        if (err) bad.push(err);
    }
    return bad.length ? `${bad.length}/${count} mismatches: ${bad.slice(0, 8).join(' | ')}` : `${count} fans, 0 mismatches`;
}

const FORBIDDEN_WOMEN = { heads: new Set(['2', '3']), hair: '3' };

function partRollError(label: string, face: Face, want: Sex): string | null
{
    const sex = sexOfFace(face);
    if (sex !== want) return `${label} sex=${sex} want=${want} head=${face.head} hair=${face.hairdo}`;
    if (!face.head || !face.hairdo) return `${label} missing part ids`;
    if (!partsOk(sex, face.head, face.hairdo)) return `${label} parts ${face.head}/${face.hairdo} not ok for ${sex}`;
    if (sex === 'F' && (FORBIDDEN_WOMEN.heads.has(face.head) || face.hairdo === FORBIDDEN_WOMEN.hair)) {
        return `${label} woman got forbidden part head=${face.head} hair=${face.hairdo}`;
    }
    return null;
}

/**
 * Roll `count` faces (plus mismatch photos and planted photo-flaw fans) and report any woman who got
 * a male-only part (hair-3, face-2, face-3) or any other pool violation.
 */
export function auditFanParts(count = 20000): string
{
    const bad: string[] = [];
    let women = 0, men = 0;
    for (let i = 0; i < count; i++) {
        const sex: Sex = i % 2 === 0 ? 'F' : 'M';
        if (sex === 'F') women++; else men++;
        const face = randomFace(sex);
        for (const [label, f] of [['random', face], ['subtle', otherFace(face, true)], ['stranger', otherFace(face, false)]] as const) {
            const err = partRollError(label, f, sex);
            if (err) bad.push(err);
        }
    }
    const fans = Math.min(2000, count);
    for (let i = 0; i < fans; i++) {
        const fan = makeFan(dayInfo((i % 8) + 1), undefined, true, 'photo');
        const err = genderMismatch(fan) ?? partRollError('makeFan', fan.face, fan.sex) ?? partRollError('makeFan.photo', fan.papers.id.photo, fan.sex);
        if (err) bad.push(err);
        // A planted photo flaw must stay the same sex and actually look like someone else.
        if (fan.flaw?.kind === 'photo' && fan.face.head === fan.papers.id.photo.head && fan.face.hairdo === fan.papers.id.photo.hairdo) {
            bad.push(`${fan.name} photo flaw reused head=${fan.face.head} hair=${fan.face.hairdo}`);
        }
    }
    const head = `${count} randomFace rolls (${women} women, ${men} men) + subtle/stranger photos + ${fans} photo-flaw fans`;
    return bad.length ? `${bad.length} violations: ${bad.slice(0, 8).join(' | ')} (${head})` : `${head}, 0 violations`;
}

export const SECTIONS = ALL_SECTIONS;

/**
 * Simulate `runs` runs of `perDay` fans a day over the eight days and report the repeats, with the smart random
 * or the old independent picks (`legacy`). The live run's memory is put back afterwards.
 */
export function auditFanVariety(runs = 20, perDay = 20, legacy = false): string
{
    const keep = { seen: variety.seen, log: variety.log, faces: new Set(variety.faces), names: new Set(variety.names), codes: new Set(variety.codes), bags: new Map(variety.bags), legacy: variety.legacy };
    const total: Record<string, number> = {};
    let worst = 0;
    variety.legacy = legacy;
    for (let r = 0; r < runs; r++) {
        resetVariety();
        for (let d = 1; d <= 8; d++) for (let i = 0; i < perDay; i++) commitShown(makeFan(dayInfo(d)));
        const st = varietyStats(variety.log);
        for (const [k, v] of Object.entries(st)) total[k] = (total[k] ?? 0) + v;
        worst = Math.max(worst, st.maxSexStreak);
    }
    Object.assign(variety, keep);
    const avg = (k: string): string => (total[k] / runs).toFixed(1);
    return `${legacy ? 'legacy' : 'smart'} ${runs} runs x ${8 * perDay} fans, per run: dupFace ${avg('dupFace')}, dupName ${avg('dupName')}, `
        + `b2bHead ${avg('b2bHead')}, headIn5 ${avg('headIn5')}, b2bFirst ${avg('b2bFirst')}, b2bLast ${avg('b2bLast')}, `
        + `sexStreaksOver3 ${avg('sexStreaksOver3')}, maxSexStreak ${worst}, women ${(100 * total.women / total.fans).toFixed(0)}%`;
}
export const fansLog = () => variety.log;

/**
 * Greet `perDay` fans a day over the eight days and compare clean and flawed fans: the share who open nervous, and
 * whether any hello came from an old excuse or "all in order" pool (there should be none).
 */
export function auditGreetings(perDay = 200): string
{
    const nervous = new Set(tl('greet.nervous'));
    const tells = new Set<string>([...tl('arrival.valid')]);
    for (const k of Object.keys(FAN_LISTS)) if (k.startsWith('excuse.')) for (const l of tl(k as ListKey)) tells.add(l);
    const keep = { seen: variety.seen, log: variety.log, faces: new Set(variety.faces), names: new Set(variety.names), codes: new Set(variety.codes), bags: new Map(variety.bags), legacy: variety.legacy };
    const n = { clean: 0, flawed: 0, cleanNervous: 0, flawedNervous: 0, tells: 0 };
    for (let d = 1; d <= 8; d++) for (let i = 0; i < perDay; i++) {
        const fan = makeFan(dayInfo(d));
        const side = fan.flaw ? 'flawed' : 'clean';
        n[side]++;
        if (nervous.has(fan.hello)) n[side === 'clean' ? 'cleanNervous' : 'flawedNervous']++;
        if (tells.has(fan.hello)) n.tells++;
    }
    Object.assign(variety, keep);
    const pc = (a: number, b: number): string => (b ? (100 * a / b).toFixed(1) : '0');
    return `greetings ${n.clean + n.flawed} fans: clean ${n.clean} nervous ${pc(n.cleanNervous, n.clean)}%, flawed ${n.flawed} nervous ${pc(n.flawedNervous, n.flawed)}%, tells ${n.tells}`;
}

/**
 * Make `perDay` fans a day over the eight days and check the conditional papers: a general fan carries the membership
 * pass only when today's rule asks it (NORTE/SUR from day 4), the vaccination card only when asked (50+ from day 6),
 * unless a planted no-X flaw dropped it. Also the late-paper share, and late papers on flawed fans (none on day 3;
 * from day 7 the late paper is the flawed one when the flaw sits on a paper). `bad` counts rule breaks; it should be 0.
 */
export function auditPapers(perDay = 300): string
{
    const keep = { seen: variety.seen, log: variety.log, faces: new Set(variety.faces), names: new Set(variety.names), codes: new Set(variety.codes), bags: new Map(variety.bags), legacy: variety.legacy };
    const rows: string[] = [], examples: string[] = [];
    let bad = 0;
    for (let d = 1; d <= 8; d++) {
        const day = dayInfo(d);
        let late = 0, lateFlawed = 0, lateOnFlaw = 0, exemptM = 0, exemptV = 0;
        for (let i = 0; i < perDay; i++) {
            const fan = makeFan(day);
            const general = fan.type === 'home' || fan.type === 'rival' || fan.type === 'bribe';
            const wantM = general && d >= 3 && (d < MEMBER_SECTORS_FROM || MEMBER_SECTIONS.includes(fan.papers.ticket.section));
            const wantV = d >= 4 && (d < VAX_AGE_FROM || fan.papers.id.birth <= ageCutoff(day.today));
            const hasM = fan.docs.includes('member'), hasV = fan.docs.includes('vax');
            const why = (w: string): void => { bad++; if (examples.length < 4) examples.push(`d${d} ${w} ${fan.type} ${fan.flaw?.kind ?? 'clean'} ${fan.papers.ticket.section} [${fan.docs}]`); };
            if (hasM !== wantM && !(wantM && fan.flaw?.kind === 'no-member') && fan.flaw?.kind !== 'section') why('member');
            if (hasV !== wantV && !(wantV && fan.flaw?.kind === 'no-vax')) why('vax');
            if (fan.exempt.includes('member')) exemptM++;
            if (fan.exempt.includes('vax')) exemptV++;
            if (fan.late) {
                late++;
                if (!fan.docs.includes(fan.late) || fan.late === 'id') why('late-doc');
                if (fan.flaw) { lateFlawed++; if (flawPaper(fan) === fan.late) lateOnFlaw++; if (d === 3) why('late-flawed'); if (d >= LATE_FLAW_FROM && flawPaper(fan) && flawPaper(fan) !== fan.late) why('late-not-flaw'); }
            }
        }
        const pc = (a: number): string => (100 * a / perDay).toFixed(0);
        rows.push(`d${d} late ${pc(late)}% (flawed ${lateFlawed}, on flaw ${lateOnFlaw}) exempt member ${pc(exemptM)}% vax ${pc(exemptV)}%`);
    }
    Object.assign(variety, keep);
    return `papers bad ${bad} | ${rows.join(' | ')}${examples.length ? ` | e.g. ${examples.join('; ')}` : ''}`;
}

/** The paper checks the booth can make by itself (dates, gate, crests, names; not the face, lists or bans): what a fan breaks today. */
export function paperBreaks(fan: Fan, day: DayInfo): string[]
{
    const p = fan.papers, out: string[] = [];
    if (p.id.expiry < day.today) out.push('id-expiry');
    for (const k of fan.docs) {
        if (k === 'id') continue;
        if (plain(p[k as Exclude<DocKind, 'notice'>].name) !== plain(p.id.name)) out.push(`names:${k}`);
    }
    if (fan.docs.includes('ticket')) {
        if (p.ticket.date !== day.today) out.push('ticket-date');
        if (!day.gates.includes(p.ticket.gate)) out.push('gates');
        if (p.ticket.crest !== 'home') out.push('ticket-crest');
    }
    if (fan.docs.includes('member')) {
        if (p.member.renewal < day.today) out.push('member-renewal');
        if (p.member.crest !== fan.club) out.push('member-crest');
    }
    if (fan.docs.includes('vax') && p.vax.date < day.today - 365) out.push('vax-date');
    if (day.n >= VAX_AGE_FROM && !fan.docs.includes('vax') && p.id.birth <= ageCutoff(day.today)) out.push('vax-age');
    return out;
}

/** Flaw kinds paperBreaks can see on its own. */
const CHECKED_FLAWS = ['expired-id', 'ticket-date', 'name', 'gate', 'ticket-crest', 'vax-old', 'member-old', 'member-crest'];

/**
 * Debug audit for the subtler papers: n natural fans a day for eight days. Decoys must stay valid (paperBreaks empty),
 * checked flaws must still break a rule, subtle date flaws must sit 1-3 days off, and faint fields must be no tell
 * (the same share on clean and flawed fans).
 */
export function auditFlaws(perDay = 300): string
{
    const keep = { seen: variety.seen, log: variety.log, faces: new Set(variety.faces), names: new Set(variety.names), codes: new Set(variety.codes), bags: new Map(variety.bags), legacy: variety.legacy };
    const rows: string[] = [], examples: string[] = [];
    let bad = 0;
    for (let d = 1; d <= 8; d++) {
        const day = dayInfo(d);
        let clean = 0, decoys = 0, flawed = 0, faintClean = 0, faintFlawed = 0, near = 0, dated = 0, lastFecha = 0;
        const kinds: Record<string, number> = {};
        for (let i = 0; i < perDay; i++) {
            const fan = makeFan(day);
            const breaks = paperBreaks(fan, day);
            const why = (w: string): void => { bad++; if (examples.length < 5) examples.push(`d${d} ${w} ${fan.flaw?.kind ?? fan.decoy ?? 'clean'} [${breaks}]`); };
            if (!fan.flaw) {
                clean++;
                if (fan.faint) faintClean++;
                if (fan.decoy) { decoys++; kinds[fan.decoy] = (kinds[fan.decoy] ?? 0) + 1; }
                if (breaks.length) why('clean-breaks');
            } else {
                flawed++;
                if (fan.faint) faintFlawed++;
                if (CHECKED_FLAWS.includes(fan.flaw.kind) && !breaks.length) why('flaw-unseen');
                const off = fan.flaw.kind === 'expired-id' ? day.today - fan.papers.id.expiry
                    : fan.flaw.kind === 'ticket-date' ? Math.abs(day.today - fan.papers.ticket.date)
                    : fan.flaw.kind === 'member-old' ? day.today - fan.papers.member.renewal
                    : fan.flaw.kind === 'vax-old' ? day.today - 365 - fan.papers.vax.date : null;
                if (off != null) { dated++; if (off <= 3) near++; if (off === DAY_GAP && fan.flaw.kind === 'ticket-date') lastFecha++; }
            }
        }
        const pc = (a: number, of: number): string => of ? (100 * a / of).toFixed(0) : '0';
        rows.push(`d${d} decoy ${pc(decoys, clean)}% of clean (${Object.entries(kinds).map(([k, v]) => `${k} ${v}`).join(', ')}) faint clean ${pc(faintClean, clean)}% flawed ${pc(faintFlawed, flawed)}% dates near ${pc(near, dated)}% last-fecha ${lastFecha}`);
    }
    Object.assign(variety, keep);
    return `flaws bad ${bad} | ${rows.join(' | ')}${examples.length ? ` | e.g. ${examples.join('; ')}` : ''}`;
}
