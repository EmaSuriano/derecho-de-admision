import { game } from './engine.js';

/**
 * Crowd cheer songs for a match day. To add one, drop the file in `assets/audio/chants/` and add its
 * filename here (`.m4a`, `.ogg` or `.mp3`). Example: `'ole.m4a'` loads `assets/audio/chants/ole.m4a` and plays
 * as the key `chant-ole`. `npm run build` / `npm run smoke` copy listed files into the published bundle.
 *
 * An empty list leaves the booth as it is today: the theme at MUSIC_LEVEL.booth under the crowd bed.
 */
export const CROWD_CHANTS: string[] = [
    'chant-01.mp3',
    'chant-02.mp3',
    'chant-03.mp3',
    'chant-04.mp3',
    'chant-05.mp3',
    'chant-06.mp3',
    'chant-07.mp3',
];

export function chantKey(file: string): string
{
    const id = file.replace(/\.(m4a|ogg|mp3)$/i, '');
    return id.startsWith('chant-') ? id : `chant-${id}`;
}

export const chantUrl = (file: string): string => `assets/audio/chants/${file}`;

export type ChantAsset = { kind: 'audio'; key: string; url: string; stream: true };

export function chantAssets(): ChantAsset[]
{
    return CROWD_CHANTS.map(file => ({ kind: 'audio' as const, key: chantKey(file), url: chantUrl(file), stream: true as const }));
}

/** Append streamed chant entries to the game pack so they preload with the rest of the shift assets. */
export function addChantAssets(assets: { packs: { game: unknown[] } }): void
{
    for (const entry of chantAssets()) assets.packs.game.push(entry);
}

export const chantIdOf = (file: string): string => file.replace(/\.(m4a|ogg|mp3)$/i, '');

/** Resolve a cheat argument or filename to a CROWD_CHANTS entry, or null if it is not in the list. */
export function findChant(name: string): string | null
{
    const raw = name.trim();
    if (!raw) return null;
    const exact = CROWD_CHANTS.find(f => f === raw || f.toLowerCase() === raw.toLowerCase());
    if (exact) return exact;
    const lower = raw.toLowerCase().replace(/\.(m4a|ogg|mp3)$/i, '');
    return CROWD_CHANTS.find(f => chantIdOf(f).toLowerCase() === lower) ?? null;
}

/**
 * Pick a random chant, skipping the previous day's when more than one is listed.
 * A forced id (the `chant` cheat) wins until it is cleared.
 */
export function chooseChant(ids: readonly string[], previous: string | null, forced: string | null, pick: <T>(a: T[]) => T): string | null
{
    if (forced && ids.includes(forced)) return forced;
    if (ids.length === 0) return null;
    if (ids.length === 1) return ids[0];
    const pool = previous && ids.includes(previous) ? ids.filter(id => id !== previous) : [...ids];
    return pick(pool);
}

let lastFile: string | null = null;
let currentFile: string | null = null;
let forcedFile: string | null = null;

export const currentChant = (): string | null => currentFile;
export const forcedChant = (): string | null => forcedFile;

/** Choose this day's chant. Called from startDay so a new fecha gets a new song. */
export function pickChantForDay(): string | null
{
    const next = chooseChant(CROWD_CHANTS, lastFile, forcedFile, a => game.rng.pick(a));
    currentFile = next;
    if (next) lastFile = next;
    return next;
}

/** Force a chant until `random` or `clear`. Returns a short status line for the cheat. */
export function setForcedChant(name: string | undefined): string
{
    if (!CROWD_CHANTS.length) return 'no chants listed yet (drop a file in assets/audio/chants/ and add it to CROWD_CHANTS)';
    if (!name || name === 'list') {
        const cur = currentFile ? chantIdOf(currentFile) : 'none yet';
        const force = forcedFile ? `, forced ${chantIdOf(forcedFile)}` : '';
        return `chants: ${CROWD_CHANTS.map(chantIdOf).join(', ')} (current ${cur}${force})`;
    }
    if (name === 'random' || name === 'clear') {
        forcedFile = null;
        const picked = pickChantForDay();
        return picked ? `chant ${chantIdOf(picked)}` : 'no chants listed';
    }
    const found = findChant(name);
    if (!found) return `unknown chant ${name}; have: ${CROWD_CHANTS.map(chantIdOf).join(', ')}`;
    forcedFile = found;
    currentFile = found;
    lastFile = found;
    return `chant ${chantIdOf(found)}`;
}
