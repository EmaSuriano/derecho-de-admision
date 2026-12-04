/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
/**
 * Where a stream stands: xoshiro128**'s four 32-bit words. Plain numbers, so it goes into a JSON save as it is. Only
 * {@link Rng.restore} gives it meaning; never build one by hand.
 */
export type RngState = readonly [number, number, number, number];

/**
 * The seeded random source: all chance in a game flows from here, never from `Math.random`, so the same seed and the
 * same steps replay the same game. xoshiro128** seeded by splitmix32.
 *
 * A game has one, `game.rng` (a pack's `k.rng`). Code that has no game, such as a pack's pure rules or a level
 * generator in a worker, makes its own with `createRng(seed)` from `@phaser-ae/kernel`. Never write another generator.
 */
export interface Rng {
    /** The seed this stream started from, as an unsigned 32-bit integer. */
    readonly seed: number;
    /** A float in [0, 1). */
    next(): number;
    /** A float in [min, max). */
    between(min: number, max: number): number;
    /** An integer in [min, maxInclusive]. */
    int(min: number, maxInclusive: number): number;
    /** True with the given probability, 0..1. */
    chance(probability: number): boolean;
    /** One item, uniformly. Throws `rng.pick: empty` on an empty array. */
    pick<T>(items: ReadonlyArray<T>): T;
    /** One item, by `[item, weight]` pairs; weights need not sum to 1. An empty list throws. */
    weighted<T>(items: ReadonlyArray<readonly [T, number]>): T;
    /** Shuffle `items` in place (Fisher–Yates) and return the same array. */
    shuffle<T>(items: T[]): T[];
    /**
     * A child stream for one purpose (a level generator, a procgen job), seeded from this stream's seed and `label`.
     * Drawing from it never disturbs this stream, and the same seed and label always give the same child, however far
     * this stream has advanced.
     */
    fork(label: string): Rng;
    /**
     * Where this stream stands, to put in a save or a snapshot. `restore` returns the stream to exactly here, so the
     * draws after it repeat. Cheap: four numbers.
     */
    snapshot(): RngState;
    /**
     * Return to a point `snapshot` gave, of this stream or of any stream: the draws after it are the same as they were
     * after that snapshot. Throws `rng.restore: not a state` on anything else, so a corrupt save fails loudly.
     */
    restore(state: RngState): void;
}

/**
 * A seeded stream of its own, for code without a game: a pack's pure rules, a level generator, a worker job. The same
 * seed gives the same draws, here and in `game.rng`. Inside a game, use `game.rng` (or `game.rng.fork(label)`) instead,
 * so one seed replays everything.
 *
 * Given four words instead of a seed (an array `snapshot()` returned, kept in plain state), the stream lives in that
 * array: every draw advances it in place, so rules whose state is plain JSON carry their randomness in it with no
 * save code of their own. `const s = { rng: [...createRng(seed).snapshot()] }; createRng(s.rng).int(1, 6);`
 */
export type CreateRng = (seedOrWords: number | number[]) => Rng;
