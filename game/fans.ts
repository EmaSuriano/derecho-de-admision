// The fans at the window and their papers: each fan's papers are all valid, or carry one planted flaw.
import { game } from './engine.js';
import { ALL_GATES, ALL_SECTIONS, BAN_FROM_DAY, CLUBS, type DayInfo, type RuleKey } from './days.js';
import { tk, tl, type ListKey } from './i18n.js';
import { run, OUTLETS, VIP_NAMES, type FanType } from './run.js';

export type Face = { skin: number; hair: number; style: number; mustache: boolean; glasses: boolean };
export type DocKind = 'id' | 'ticket' | 'member' | 'vip' | 'press' | 'vax';
export type Jersey = 'home' | 'away' | 'suit' | 'press';

export type Papers = {
    id: { name: string; birth: number; city: string; expiry: number; badge: string; photo: Face; faint: boolean };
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
    face: Face;
    jersey: Jersey;
    club: string;           // an away fan's club (their jersey and ID badge); 'home' for everyone else
    papers: Papers;
    docs: DocKind[];
    flaw: Flaw | null;
    bribe: boolean;
    hello: string;
    revealed: boolean;
};

export const SKINS = ['#f1c9a5', '#d9a47a', '#b07850', '#7a5236'];
export const HAIRS = ['#2a1a10', '#5a3a1a', '#c8a040', '#9a9a9a', '#a03a1a'];
export const STYLES = 4;

const FIRST = ['Lucas', 'Martina', 'Diego', 'Sofia', 'Matias', 'Valentina', 'Facundo', 'Camila', 'Gonzalo', 'Julieta',
    'Santiago', 'Agustina', 'Nicolas', 'Florencia', 'Ezequiel', 'Lucia', 'Hernan', 'Paula', 'Joaquin', 'Rocio'];
const LAST = ['Gomez', 'Fernandez', 'Rodriguez', 'Lopez', 'Diaz', 'Martinez', 'Perez', 'Sosa', 'Romero', 'Alvarez',
    'Torres', 'Ruiz', 'Benitez', 'Acosta', 'Medina', 'Herrera', 'Suarez', 'Aguirre', 'Molina', 'Ponce'];
const CITIES = ['BUENOS AIRES', 'ROSARIO', 'LA PLATA', 'MENDOZA', 'SALTA', 'TUCUMAN', 'MAR DEL PLATA', 'CORDOBA'];
const CLINICS = ['CLINICA SAN JOSE', 'HOSPITAL ITALIANO', 'SANATORIO GUEMES', 'POLICLINICO SUR'];
const TIERS = ['GOLD', 'PLATINUM', 'PALCO'];

/** What a fan says when caught is filed under `confess.<flaw kind>` in i18n; hellos, fine and bluff are lists there too. */

const rng = () => game.rng;
const pick = <T>(a: ReadonlyArray<T>): T => rng().pick(a);

export const fullName = (): string => `${pick(FIRST)} ${pick(LAST)}`;
export const randomFace = (): Face => ({
    skin: rng().int(0, SKINS.length - 1), hair: rng().int(0, HAIRS.length - 1), style: rng().int(0, STYLES - 1),
    mustache: rng().chance(0.25), glasses: rng().chance(0.2),
});
/** A face that is clearly someone else, or, when subtle, the same face with one small change. */
function otherFace(f: Face, subtle: boolean): Face
{
    // The photos use the Artist's four heads (skin) and four hairstyles (style): subtle is the same head with another hairstyle, a stranger is another head AND hairstyle.
    if (subtle) return { ...f, style: (f.style + rng().int(1, STYLES - 1)) % STYLES };
    return { ...f, skin: (f.skin + rng().int(1, SKINS.length - 1)) % SKINS.length, style: (f.style + rng().int(1, STYLES - 1)) % STYLES };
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
        f.papers.id.expiry = d.today - shift(s, [1, 12], [120, 1400]);
        return { kind: 'expired-id', rule: 'id-expiry', fields: ['id:expiry', 'rule:id-expiry'], hidden: false };
    } },
    { kind: 'ticket-date', from: 1, fits: f => f.docs.includes('ticket'), make: (f, d, s) => {
        f.papers.ticket.date = d.today + (rng().chance(0.5) ? 1 : -1) * shift(s, [1, 3], [14, 60]);
        return { kind: 'ticket-date', rule: 'ticket-date', fields: ['ticket:date', 'rule:ticket-date'], hidden: false };
    } },
    { kind: 'name', from: 1, fits: f => f.docs.length > 1, make: (f, _d, s) => {
        const other = f.docs.filter(k => k !== 'id');
        const doc = pick(other);
        const changed = s ? misspell(f.name) : fullName();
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
    { kind: 'gate', from: 2, fits: f => f.docs.includes('ticket'), make: (f, d) => {
        f.papers.ticket.gate = pick(ALL_GATES.filter(g => !d.gates.includes(g)));
        return { kind: 'gate', rule: 'gates', fields: ['ticket:gate', 'rule:gates'], hidden: false };
    } },
    { kind: 'ticket-crest', from: 2, fits: f => f.docs.includes('ticket'), make: f => {
        f.papers.ticket.crest = pick(CLUBS.filter(c => c.id !== 'home' && c.id !== f.club)).id;   // a forged ticket: another club's crest where the home crest belongs
        return { kind: 'ticket-crest', rule: 'ticket-crest', fields: ['ticket:crest', 'rule:ticket-crest'], hidden: false };
    } },
    { kind: 'vax-old', from: 4, fits: f => f.docs.includes('vax'), make: (f, d, s) => {
        f.papers.vax.date = d.today - 365 - shift(s, [1, 15], [60, 400]);
        return { kind: 'vax-old', rule: 'vax', fields: ['vax:date', 'rule:vax'], hidden: false };
    } },
    { kind: 'no-vax', from: 4, fits: f => f.docs.includes('vax'), make: f => {
        f.docs = f.docs.filter(k => k !== 'vax');
        return { kind: 'no-vax', rule: 'vax', fields: ['rule:vax', 'id:*'], hidden: false };
    } },
    { kind: 'member-old', from: 3, fits: f => f.docs.includes('member'), make: (f, d, s) => {
        f.papers.member.renewal = d.today - shift(s, [1, 10], [40, 300]);
        return { kind: 'member-old', rule: 'member', fields: ['member:renewal', 'rule:member'], hidden: false };
    } },
    { kind: 'member-crest', from: 3, fits: f => f.docs.includes('member'), make: f => {
        f.papers.member.crest = pick(CLUBS.filter(c => c.id !== 'home')).id;
        return { kind: 'member-crest', rule: 'member', fields: ['member:crest', 'rule:member'], hidden: false };
    } },
    { kind: 'no-member', from: 3, fits: f => f.docs.includes('member'), make: f => {
        f.docs = f.docs.filter(k => k !== 'member');
        return { kind: 'no-member', rule: 'member', fields: ['rule:member', 'id:*'], hidden: false };
    } },
    { kind: 'unlisted', from: 5, fits: f => f.type === 'vip', make: f => {
        const name = pick(VIP_NAMES.filter(n => !run.lists.guests.includes(n)));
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
    const face = randomFace();
    if (kind === 'vip') face.glasses = true;
    const name = kind === 'vip' ? pick(run.lists.guests.length ? run.lists.guests : VIP_NAMES) : fullName();
    const okCities = CITIES.filter(c => n < 7 || c !== 'CORDOBA');
    const papers: Papers = {
        id: { name, birth: day.today - rng().int(18 * 365, 70 * 365), city: pick(okCities), expiry: day.today + rng().int(30, 3000),
            badge: club, photo: { ...face }, faint: false },
        ticket: { name, date: day.today, gate: pick(day.gates), section: pick(day.sections), code: code(), crest: 'home', club, away: kind === 'rival' },
        member: { name, number: `CEL-${rng().int(10000, 99999)}`, renewal: day.today + rng().int(20, 400), crest: 'home' },
        vip: { name, tier: pick(TIERS), host: 'J. Riquelme' },
        press: { name, outlet: pick(run.lists.press.length ? run.lists.press : OUTLETS), date: day.today, photo: { ...face } },
        vax: { name, clinic: pick(CLINICS), date: day.today - rng().int(10, 330) },
    };
    const docs: DocKind[] = ['id'];
    if (kind === 'vip') docs.push('vip');
    else if (kind === 'press') docs.push('press');
    else docs.push('ticket');
    if (n >= 3 && (kind === 'home' || kind === 'rival' || kind === 'bribe')) docs.push('member');
    if (n >= 4) docs.push('vax');
    const jersey: Jersey = kind === 'rival' ? 'away' : kind === 'vip' ? 'suit' : kind === 'press' ? 'press' : 'home';
    const fan: Fan = { type: kind, name, face, jersey, club, papers, docs, flaw: null, bribe: kind === 'bribe', hello: pick(tl(`hello.${kind}` as ListKey)), revealed: false };
    if (kind === 'rival' && n >= BAN_FROM_DAY && club === day.opponent.id) {
        fan.flaw = rivalFlaw(fan, rng().chance(day.subtle), day.sharedGround);
        return fan;
    }
    const wantFlaw = flawed ?? rng().chance(kind === 'bribe' ? 0.75 : day.flawRate);
    if (wantFlaw) {
        const options = FLAWS.filter(m => m.from <= n && m.fits(fan) && (!flawKind || m.kind === flawKind));
        if (options.length) {
            // Later days lean on the newest rules, so each new tab gets tested.
            const maker = rng().weighted(options.map(m => [m, 1 + (m.from === n ? 2 : 0) + (m.from >= n - 1 ? 1 : 0)] as const));
            fan.flaw = maker.make(fan, day, rng().chance(day.subtle));
        }
    }
    return fan;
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

export const SECTIONS = ALL_SECTIONS;
