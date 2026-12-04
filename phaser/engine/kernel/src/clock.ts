/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { Seconds } from './types.js';

/**
 * What fires frames: it says "now", and the clock decides how much simulation that is. The kernel ships two:
 * `RafTickSource` (requestAnimationFrame, the default in a browser) and `ManualTicker` (driven by hand: headless
 * runs, tests, replays). A host may supply its own through `GameOptions.tick`.
 */
export interface TickSource {
    /** Begin calling `onTick` with a monotonic wall time in seconds. Calling it again replaces the previous callback. */
    start(onTick: (nowSeconds: Seconds) => void): void;
    /** Stop calling `onTick`; the game calls it from `stop()`. */
    stop(): void;
}

/** A tick source the caller drives by hand, one frame at a time. Deterministic. */
export interface ManualTickSource extends TickSource {
    /** Advance the synthetic time by `dt` seconds and run one frame. */
    tick(dt: Seconds): void;
}

/**
 * The single time authority: all game time flows from here. The tick source says "now"; the clock decides how much
 * simulation that is — a fixed-step accumulator with pause, time scale and a catch-up clamp — and the interpolation
 * alpha every world draws at.
 */
export interface Clock {
    /** Fixed simulation step, seconds. Set at `createGame`; constant thereafter. */
    readonly step: Seconds;
    /** Simulation time elapsed since boot, advancing only by whole steps. */
    readonly time: Seconds;
    /** Steps run so far. With the rng seed, this locates any moment for replay. */
    readonly frame: number;
    /** Fraction of a step left over after the last one, 0..1: how far `render` lerps from the previous state to the current one. */
    readonly alpha: number;
    /** Wall-clock delta of the most recent tick, after the clamp. Informational. */
    readonly dt: Seconds;

    /** 1 = real time; 0.2 = slow motion; 0 holds the simulation while frames still draw. A hitstop dips it. */
    timeScale: number;
    /** The most wall time one tick may turn into simulation, seconds. Default 0.1 (six steps at 60 Hz): a hitch catches up, a backgrounded tab does not flood. */
    catchUpClamp: Seconds;

    /** True while paused, by `pause()` or by a hidden page under `backgroundPolicy: 'pause'`: no steps run, `alpha` freezes, the `world` input layer is suspended. */
    readonly paused: boolean;
    /** Hold the simulation. Frames still render; the `shell` and `ui` input layers stay live. */
    pause(): void;
    /** Resume. The first tick after is a zero-length one, so the time paused never becomes a catch-up burst. */
    resume(): void;
    /** While paused: run `n` fixed steps (default 1) on the next frame, a frame advance. Ignored when not paused. */
    advanceSteps(n?: number): void;

    /** True while held: the wall clock no longer moves the game; only `game.advance(seconds)` does. */
    readonly held: boolean;
    /**
     * Take the game off the wall clock: no step, no frame and no draw happens until `game.advance(seconds)` runs
     * them, as fast as the machine can. For tools that drive the game (a test, an agent playing it, a recorder),
     * never for gameplay: a player's pause is `pause()`. Input that arrives while held is stamped with the game's
     * time, so a press and release with `advance(0.1)` between them is a 0.1 s press.
     */
    hold(): void;
    /** Back on the wall clock from now. The time spent held never becomes a catch-up burst. */
    release(): void;
}
