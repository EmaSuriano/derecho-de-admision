/** Pure playlist helpers for crowd chants. Kept free of the engine so a small script can check them. */

/** Fisher-Yates shuffle. `rand(n)` must return an integer in `[0, n)`. */
export function fisherYates<T>(items: readonly T[], rand: (n: number) => number): T[]
{
    const a = [...items];
    for (let i = a.length - 1; i > 0; i--) {
        const j = rand(i + 1);
        const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
}

/** A full shuffled cycle of `chants`, not starting with `avoid` when more than one song is listed. */
export function nextCycle(chants: readonly string[], avoid: string | null, shuffle: (a: string[]) => string[]): string[]
{
    if (chants.length === 0) return [];
    if (chants.length === 1) return [chants[0]];
    const cycle = shuffle([...chants]);
    if (avoid && cycle[0] === avoid) {
        const i = cycle.findIndex((c, k) => k > 0 && c !== avoid);
        if (i > 0) { const t = cycle[0]; cycle[0] = cycle[i]; cycle[i] = t; }
    }
    return cycle;
}

/**
 * Drop filenames no longer in `chants`, then append any new ones in shuffled order,
 * so a run loaded after the list changed keeps the days already played.
 */
export function reconcileOrder(order: readonly string[], chants: readonly string[], shuffle: (a: string[]) => string[]): string[]
{
    const known = new Set(chants);
    const kept = order.filter(f => known.has(f));
    const have = new Set(kept);
    const missing = chants.filter(f => !have.has(f));
    if (missing.length) kept.push(...shuffle(missing));
    return kept;
}

/** The chant for 1-based match day `day`, growing the playlist with further cycles as needed. */
export function chantAtDay(order: readonly string[], chants: readonly string[], day: number, shuffle: (a: string[]) => string[]): { file: string | null; order: string[] }
{
    if (chants.length === 0 || day < 1) return { file: null, order: reconcileOrder(order, chants, shuffle) };
    let next = reconcileOrder(order, chants, shuffle);
    while (day > next.length) {
        const before = next.length;
        next = next.concat(nextCycle(chants, next.length ? next[next.length - 1] : null, shuffle));
        if (next.length === before) break;
    }
    return { file: next[day - 1] ?? null, order: next };
}
