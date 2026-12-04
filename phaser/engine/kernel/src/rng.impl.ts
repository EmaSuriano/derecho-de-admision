/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { CreateRng, Rng, RngState } from './rng.js';

/** xoshiro128** seeded by splitmix32. Small, fast, good enough for games, and deterministic. */
export class KernelRng implements Rng {
    readonly seed: number;
    /** The four state words. Usually the stream's own; with `createRng(words)`, the caller's array, read and written in place. */
    private readonly w: number[];

    constructor(seed: number, words?: number[]) {
        this.seed = seed >>> 0;
        if (words) { this.w = words; return; }
        let x = this.seed;
        const sm = (): number => {
            x = (x + 0x9e3779b9) >>> 0;
            let z = x;
            z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
            z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
            return (z ^ (z >>> 16)) >>> 0;
        };
        this.w = [sm(), sm(), sm(), sm()];
        if ((this.w[0]! | this.w[1]! | this.w[2]! | this.w[3]!) === 0) this.w[0] = 1;
    }

    private nextU32(): number {
        const w = this.w;
        const s0 = w[0]!, s1 = w[1]!, s2 = w[2]!, s3 = w[3]!;
        const r = Math.imul(rotl(Math.imul(s1, 5) >>> 0, 7), 9) >>> 0;
        const t = (s1 << 9) >>> 0;
        let n2 = (s2 ^ s0) >>> 0;
        let n3 = (s3 ^ s1) >>> 0;
        const n1 = (s1 ^ n2) >>> 0;
        const n0 = (s0 ^ n3) >>> 0;
        n2 = (n2 ^ t) >>> 0;
        n3 = rotl(n3, 11);
        w[0] = n0; w[1] = n1; w[2] = n2; w[3] = n3;
        return r;
    }

    next(): number { return this.nextU32() / 4294967296; }
    between(min: number, max: number): number { return min + (max - min) * this.next(); }
    int(min: number, maxInclusive: number): number { return min + Math.floor(this.next() * (maxInclusive - min + 1)); }
    chance(p: number): boolean { return this.next() < p; }
    pick<T>(items: ReadonlyArray<T>): T {
        if (items.length === 0) throw new Error('rng.pick: empty');
        return items[Math.floor(this.next() * items.length)] as T;
    }
    weighted<T>(items: ReadonlyArray<readonly [T, number]>): T {
        let total = 0;
        for (const [, w] of items) total += w;
        let r = this.next() * total;
        for (const [v, w] of items) { r -= w; if (r < 0) return v; }
        return items[items.length - 1]![0];
    }
    shuffle<T>(items: T[]): T[] {
        for (let i = items.length - 1; i > 0; i--) {
            const j = Math.floor(this.next() * (i + 1));
            const t = items[i] as T; items[i] = items[j] as T; items[j] = t;
        }
        return items;
    }
    fork(label: string): Rng {
        let h = this.seed ^ 0x811c9dc5;
        for (let i = 0; i < label.length; i++) h = Math.imul(h ^ label.charCodeAt(i), 0x01000193) >>> 0;
        return new KernelRng(h);
    }
    snapshot(): RngState { return [this.w[0]!, this.w[1]!, this.w[2]!, this.w[3]!]; }
    restore(state: RngState): void {
        if (!isRngState(state)) throw new Error('rng.restore: not a state');
        for (let i = 0; i < 4; i++) this.w[i] = state[i]!;
    }
}

/** Four 32-bit words, not all zero: what `snapshot` gives and `restore` and `createRng(words)` take. */
function isRngState(x: unknown): x is RngState {
    return Array.isArray(x) && x.length === 4 && x.every(w => Number.isInteger(w) && w >= 0 && w <= 0xffffffff)
        && (x[0] | x[1] | x[2] | x[3]) !== 0;
}

/** A seeded stream of its own, for code without a game. See {@link CreateRng}. */
export const createRng: CreateRng = (seedOrWords: number | number[]) => {
    if (typeof seedOrWords === 'number') return new KernelRng(seedOrWords);
    if (!isRngState(seedOrWords)) throw new Error('createRng: not a state (four 32-bit words, from rng.snapshot())');
    return new KernelRng(0, seedOrWords);
};

function rotl(x: number, k: number): number { return ((x << k) | (x >>> (32 - k))) >>> 0; }
