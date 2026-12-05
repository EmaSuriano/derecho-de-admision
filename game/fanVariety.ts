// "Smart random" for the fans at the window (Ema: the same face, name or sex kept coming up).
// Plain independent picks from small pools repeat a lot: 7 men's heads, 9 women's heads, 10 first names per sex.
// Here every pool is a shuffle bag (each item once before any repeats), recent picks are kept out of the next
// draws, a full face or full name is not reused within a run while the pools allow it, and the sex of the next
// fan is a coin flip that cannot run more than MAX_SEX_STREAK in a row. Every draw still goes through game.rng,
// so a seeded run replays the same line of fans.
// Only the fans who actually reach the window are remembered (commitShown): a fan generated and thrown away
// (El capo rerolling for a muchacho, the booth's placeholder picture) does not count as "seen".
import { game } from './engine.js';
import type { Sex } from './fanParts.js';

export const MAX_SEX_STREAK = 3;
const RECENT = 12;   // how many shown fans are remembered for the back-to-back rules

export type Seen = { sex: Sex; head: string; hairdo: string; faceKey: string; name: string; first: string; last: string };

export const variety = {
    legacy: false,                       // true = the old independent picks (the audit's "before")
    seen: [] as Seen[],                  // the last RECENT fans at the window, newest last
    faces: new Set<string>(),            // every full face shown this run
    names: new Set<string>(),            // every full name shown this run
    codes: new Set<string>(),            // ticket codes and membership numbers handed out this run
    bags: new Map<string, string[]>(),
    log: [] as (Seen & { type: string })[],   // every fan shown this run, in order (fans-dump, the e2e spec)
};

/** A new run: forget every fan. */
export function resetVariety(): void
{
    variety.seen = []; variety.log = []; variety.faces.clear(); variety.names.clear(); variety.codes.clear(); variety.bags.clear();
}

/** Draw from a shuffle bag, skipping anything in `avoid` while something else is left in the bag. */
export function bagDraw(key: string, pool: readonly string[], avoid: ReadonlySet<string> = new Set()): string
{
    if (variety.legacy) return game.rng.pick(pool);
    let bag = variety.bags.get(key);
    if (!bag || !bag.length) {
        bag = game.rng.shuffle([...pool]);
        variety.bags.set(key, bag);
    }
    let i = bag.findIndex(x => !avoid.has(x));
    if (i < 0) {
        // everything left in the bag is too recent: pull a fresh item from the whole pool instead, if one is allowed
        const fresh = pool.filter(x => !avoid.has(x));
        if (fresh.length) return game.rng.pick(fresh);
        i = 0;
    }
    return bag.splice(i, 1)[0];
}

/** The last `n` shown fans (optionally of one sex), newest last. */
export const recent = (n: number, sex?: Sex): Seen[] => variety.seen.filter(s => !sex || s.sex === sex).slice(-n);

/** The sex of the next ordinary fan: a fair coin, nudged toward balance, never more than MAX_SEX_STREAK in a row. */
export function nextSex(): Sex
{
    if (variety.legacy) return game.rng.chance(0.5) ? 'F' : 'M';
    const last = variety.seen.slice(-MAX_SEX_STREAK);
    if (last.length === MAX_SEX_STREAK && last.every(s => s.sex === last[0].sex)) return last[0].sex === 'F' ? 'M' : 'F';
    const ten = variety.seen.slice(-10);
    const lean = ten.filter(s => s.sex === 'M').length - ten.filter(s => s.sex === 'F').length;   // more men lately: lean to women
    const pF = Math.max(0.3, Math.min(0.7, 0.5 + lean * 0.05));
    return game.rng.chance(pF) ? 'F' : 'M';
}

/** A number not handed out before in this run (tries a few times, then accepts a repeat). */
export function uniqueCode(make: () => string): string
{
    let c = make();
    for (let i = 0; i < 20 && !variety.legacy && variety.codes.has(c); i++) c = make();
    variety.codes.add(c);
    return c;
}

/** A fan reached the window: remember their face and name for the rest of the run. */
export function commitShown(f: { type?: string; sex: Sex; name: string; face: { head?: string; hairdo?: string; hair: number; glasses: boolean } }): void
{
    const [first = '', ...rest] = f.name.split(' ');
    const faceKey = faceKeyOf(f.face);
    variety.faces.add(faceKey);
    variety.names.add(f.name);
    const seen: Seen = { sex: f.sex, head: f.face.head ?? '', hairdo: f.face.hairdo ?? '', faceKey, name: f.name, first, last: rest.join(' ') };
    variety.seen.push(seen);
    variety.log.push({ ...seen, type: f.type ?? 'home' });
    if (variety.seen.length > RECENT) variety.seen.shift();
}

export const faceKeyOf = (f: { head?: string; hairdo?: string; hair: number; glasses: boolean }): string => `${f.head}|${f.hairdo}|${f.hair}|${f.glasses ? 1 : 0}`;

/** Duplicate statistics over a list of shown fans (one run, in order). VIP guests come from a fixed list and are left out of the name checks. */
export function varietyStats(log: (Seen & { type: string })[]): Record<string, number>
{
    const faces = new Set<string>(), names = new Set<string>();
    const st = { fans: log.length, dupFace: 0, dupName: 0, b2bHead: 0, headIn5: 0, b2bFirst: 0, b2bLast: 0, maxSexStreak: 0, sexStreaksOver3: 0, women: 0 };
    let streak = 0;
    log.forEach((f, i) => {
        const prev = log[i - 1];
        if (faces.has(f.faceKey)) st.dupFace++;
        faces.add(f.faceKey);
        if (f.type !== 'vip') { if (names.has(f.name)) st.dupName++; names.add(f.name); }
        if (prev && prev.sex === f.sex && prev.head === f.head) st.b2bHead++;
        if (log.slice(Math.max(0, i - 4), i).some(p => p.sex === f.sex && p.head === f.head)) st.headIn5++;
        if (prev && f.type !== 'vip' && prev.type !== 'vip' && prev.first === f.first) st.b2bFirst++;
        if (prev && f.type !== 'vip' && prev.type !== 'vip' && prev.last === f.last) st.b2bLast++;
        streak = prev && prev.sex === f.sex ? streak + 1 : 1;
        if (streak > MAX_SEX_STREAK && f.type !== 'vip') st.sexStreaksOver3++;   // a guest-list VIP's sex is fixed by the list, so only the picker's own choices count
        st.maxSexStreak = Math.max(st.maxSexStreak, streak);
        if (f.sex === 'F') st.women++;
    });
    return st;
}
