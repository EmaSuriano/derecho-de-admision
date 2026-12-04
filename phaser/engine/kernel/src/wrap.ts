/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
/*
 * A wrapping (toroidal) world. The WORLD pack owns it (its `wrap` option) and the kernel enforces it: positions and
 * previous positions wrap together after each step, every object draws at its nearest image to the camera, the
 * camera wraps, and every spatial query and collision test measures across the seam. Game code never wraps a
 * coordinate itself.
 */
/** The world's period in world units: positions live in [0, w) × [0, h). */
export interface Wrap {
    /** Width of the torus, world units. */
    readonly w: number;
    /** Height of the torus, world units. */
    readonly h: number;
}

/** The shortest signed equivalent of a difference `d` on a circle of `size`: on a 2000-wide world, 1999 − 1 = 1998 becomes −2. A size of 0 or less returns `d`. */
export function wrapDelta(d: number, size: number): number {
    if (size <= 0) return d;
    d %= size;
    if (d > size / 2) d -= size; else if (d < -size / 2) d += size;
    return d;
}
/** `v` brought into [0, size). A size of 0 or less returns `v`. */
export function wrapPos(v: number, size: number): number { if (size <= 0) return v; v %= size; return v < 0 ? v + size : v; }
