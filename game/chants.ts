import { game } from './engine.js';
import { chantAtDay, fisherYates } from './chantOrder.js';

/**
 * Crowd cheer songs for a match day. To add one, drop the file in `assets/audio/chants/` and add its
 * filename here (`.m4a`, `.ogg` or `.mp3`). Example: `'ole.m4a'` loads `assets/audio/chants/ole.m4a` and plays
 * as the key `chant-ole`. `npm run build` / `npm run smoke` copy listed files into the published bundle.
 *
 * An empty list leaves the booth as it is today: the theme at MUSIC_LEVEL.booth under the crowd bed.
 * A new run shuffles this list once (Fisher-Yates) and plays day N from that order, so a song is not
 * repeated until every listed chant has been used. A season is eight fechas and there are seven
 * chants, so day 8 starts a second cycle that does not begin with day 7's song.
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

const shuffleChants = (a: string[]): string[] => fisherYates(a, n => game.rng.int(0, n - 1));

let order: string[] = [];
let currentFile: string | null = null;
let forcedFile: string | null = null;
let currentDay = 1;

export const currentChant = (): string | null => currentFile;
export const forcedChant = (): string | null => forcedFile;
export const getChantOrder = (): readonly string[] => order;

/** Replace the run's playlist (e.g. after loading a saved run). Unknown and new songs are reconciled on the next pick. */
export function setChantOrder(next: readonly string[]): void
{
    order = [...next];
}

/** Forget the playlist so the next pick shuffles a new one. Called from resetRun. */
export function resetChantOrder(): void
{
    order = [];
    currentFile = null;
    currentDay = 1;
}

/** The chant for match day `day` (1-based), from this run's shuffled order. A forced cheat, if set, wins. */
export function pickChantForDay(day: number = currentDay): string | null
{
    currentDay = Math.max(1, day);
    if (forcedFile && CROWD_CHANTS.includes(forcedFile)) {
        currentFile = forcedFile;
        return forcedFile;
    }
    const picked = chantAtDay(order, CROWD_CHANTS, currentDay, shuffleChants);
    order = picked.order;
    currentFile = picked.file;
    return currentFile;
}

/** Force a chant until `random` or `clear`. Returns a short status line for the cheat. */
export function setForcedChant(name: string | undefined): string
{
    if (!CROWD_CHANTS.length) return 'no chants listed yet (drop a file in assets/audio/chants/ and add it to CROWD_CHANTS)';
    if (!name || name === 'list') {
        const cur = currentFile ? chantIdOf(currentFile) : 'none yet';
        const force = forcedFile ? `, forced ${chantIdOf(forcedFile)}` : '';
        const playlist = order.length ? `; run ${order.map(chantIdOf).join(', ')}` : '';
        return `chants: ${CROWD_CHANTS.map(chantIdOf).join(', ')} (current ${cur}${force}${playlist})`;
    }
    if (name === 'random' || name === 'clear') {
        forcedFile = null;
        const picked = pickChantForDay(currentDay);
        return picked ? `chant ${chantIdOf(picked)}` : 'no chants listed';
    }
    const found = findChant(name);
    if (!found) return `unknown chant ${name}; have: ${CROWD_CHANTS.map(chantIdOf).join(', ')}`;
    forcedFile = found;
    currentFile = found;
    return `chant ${chantIdOf(found)}`;
}
