/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { Cancel, Seconds } from './types.js';

/** How a delayed call repeats. */
export interface AfterOptions {
    /** Fire more than once: `true` repeats for ever, a number is that many EXTRA firings. Default 0 — one shot. */
    repeat?: number | boolean;
}

/**
 * A pending timer. It is a `Cancel`, so nothing that only cancels needs to change — but a game that wants to
 * hold one open, read how long is left, or re-arm it has all of that here.
 */
export interface TimerHandle extends Cancel {
    /** Freeze this one without stopping anything else. The clock keeps running; this timer does not. */
    paused: boolean;
    /** The wait as given. A repeating timer re-arms with this period. */
    readonly delay: Seconds;
    /** Seconds until the next firing; 0 once finished. */
    readonly remaining: Seconds;
    /** 0→1 through the current wait — drive a countdown bar with this rather than tracking elapsed time. */
    readonly progress: number;
    /** True once it has fired for the last time, or been cancelled. */
    readonly done: boolean;
    /** Firings still to come after the next one; `Infinity` while repeating for ever. */
    readonly repeatsRemaining: number;
    /**
     * Restart the countdown from the top; `seconds` sets the wait from here on. Works on a live timer — a combo
     * window each hit re-opens — AND on one that has already fired, including from inside its own callback,
     * which is how a variable interval is written: `t.reset(1 + game.rng.between(0, 2))`. A cancelled timer stays cancelled.
     * Throws on a negative or non-finite wait.
     */
    reset(seconds?: Seconds): TimerHandle;
}

/**
 * Timers on the game clock: they count simulation time, so they pause with the clock, slow with its time scale and
 * fire inside fixed steps, in due order. Each is scoped to the scene that was current when it was made: it holds while
 * that scene is suspended and is cancelled when the scene exits. One made before any scene lasts for the game.
 */
export interface Scheduler {
    /** Run `fn` once, `seconds` of clock time from now, or `repeat` times more. Throws on a negative or non-finite interval. */
    after(seconds: Seconds, fn: () => void, opts?: AfterOptions): TimerHandle;
    /** Run `fn` every `seconds` of clock time, never more than once per fixed step, until cancelled. Throws on a negative or non-finite interval. */
    every(seconds: Seconds, fn: () => void): TimerHandle;
}
