/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { InstanceTable } from './render.js';

/*
 * The frame graph and the simulation list. Packs contribute render passes and fixed steps by name; the order comes
 * from each one's declared before/after, never from kernel source. Both are sorted with `orderByConstraints`.
 */

/** Where a pass or step runs relative to others, by name. Unknown names are ignored; a cycle throws `order: cycle through "…"` when the order is next resolved. */
export interface PassOrder {
    /** Run before the pass or step with this name, or before every one in a list. */
    before?: string | ReadonlyArray<string>;
    /** Run after the pass or step with this name, or after every one in a list. A list is how a pass sits after an OPTIONAL pack's pass without failing when that pack is absent. */
    after?: string | ReadonlyArray<string>;
}

/** What a render pass is handed each frame. */
export interface PassContext {
    /** Interpolation alpha for this frame (from the clock). */
    readonly alpha: number;
    /** The worlds' sorted instance tables for this frame, every world's in composed order and each world's in its layer order. */
    readonly layers: ReadonlyArray<InstanceTable>;
    /** What the composed backend publishes for passes that draw after it (its device, this frame's encoder and target). Keyed by backend kind; absent = that backend is not composed. */
    readonly backend: Record<string, unknown>;
}

/** The render passes, walked once per frame after the worlds have built their tables. */
export interface FrameGraph {
    /** Add a named pass. Order is resolved lazily from every pass's constraints; a cycle throws at the next frame. */
    addPass(name: string, order: PassOrder, run: (ctx: PassContext) => void): void;
    /** Remove every pass with this name; an unknown name is ignored. */
    removePass(name: string): void;
    /** The resolved order of pass names, for a debug overlay and tests. */
    readonly order: ReadonlyArray<string>;
}

/** The fixed-step simulation list: every step runs once per fixed step, zero to many times a frame, with the fixed `dt`. */
export interface Simulate {
    /** Add a named step; `dt` is the fixed step in seconds. A pack's step lives for the game; `game.step` is the scene-scoped form. */
    add(name: string, order: PassOrder, step: (dt: number) => void): void;
    /** Remove every step with this name. Safe mid-walk: a step removed during the step walk does not run again that frame. */
    remove(name: string): void;
}
