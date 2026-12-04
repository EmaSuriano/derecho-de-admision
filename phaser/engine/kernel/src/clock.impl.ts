/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { Clock, ManualTickSource, TickSource } from './clock.js';
import type { Seconds } from './types.js';

/**
 * The clock. `advance(now)` turns a tick's wall time into a whole number of fixed steps, and the game calls
 * `stepped()` after running each. Pause comes from two independent sources (a player's `pause()` and the host's hidden
 * page), so returning to the tab never dismisses a pause menu.
 */
export class KernelClock implements Clock {
    readonly step: Seconds;
    time = 0;
    frame = 0;
    alpha = 0;
    dt = 0;
    timeScale = 1;
    catchUpClamp: Seconds = 0.1;   // 6 steps at 60 Hz: a hitch catches up, a stall does not spiral
    private manualPause = false;
    private backgroundPause = false;
    get paused(): boolean { return this.manualPause || this.backgroundPause; }
    /** Kernel use: pause or resume for the hidden page (`backgroundPolicy: 'pause'`), independently of `pause()`. */
    setBackgroundPaused(value: boolean): void { this.backgroundPause = value; this.last = null; }
    private pending = 0;
    private acc = 0;
    private last: Seconds | null = null;

    constructor(step: Seconds) { this.step = step; }

    /** Forget the last tick's wall time, so the next tick is zero-length: time spent stopped is never caught up. */
    resetWallTime(): void { this.last = null; }
    pause(): void { this.manualPause = true; }
    resume(): void { this.manualPause = false; this.last = null; }
    advanceSteps(n = 1): void { if (this.paused) this.pending += Math.max(0, Math.floor(n)); }
    held = false;
    /** Steps the driver has asked the next held frame to run. */
    private queued = 0;
    hold(): void { if (this.held) return; this.held = true; this.acc = 0; this.alpha = 1; }
    release(): void { this.held = false; this.queued = 0; this.last = null; }
    /** Kernel use, while held: the next frame runs exactly `n` more steps (the driver counts them, so no remainder is ever lost), from `now` when the clock has not seen a tick yet. */
    queue(n: number, now: Seconds): void { this.queued += Math.max(0, Math.floor(n)); if (this.last === null) this.last = now; }

    /** Consume wall time; return how many fixed steps to run. Deterministic given the same `now` sequence. */
    advance(now: Seconds): number {
        if (this.last === null) { this.last = now; this.dt = 0; return 0; }
        let dt = now - this.last;
        this.last = now;
        if (dt < 0) dt = 0;
        if (this.held) {
            // The driver says how many steps; a held frame draws the latest of them (alpha 1), never between two.
            this.dt = dt; const n = this.queued; this.queued = 0;
            if (this.paused) { const p = this.pending; this.pending = 0; return p; }
            return n;
        }
        if (dt > this.catchUpClamp) dt = this.catchUpClamp;
        this.dt = dt;
        if (this.paused) { const n = this.pending; this.pending = 0; if (n) this.alpha = 0; return n; }
        this.acc += dt * this.timeScale;
        let steps = 0;
        while (this.acc >= this.step) { this.acc -= this.step; steps++; }
        this.alpha = this.acc / this.step;
        return steps;
    }

    /** Called by the game after each fixed step: advances `time` by one step and `frame` by one. */
    stepped(): void { this.time += this.step; this.frame++; }
}

/** The browser's tick source: one tick per `requestAnimationFrame`, with its timestamp in seconds. Restartable. */
export class RafTickSource implements TickSource {
    private handle = 0;
    private running = false;
    private generation = 0;
    start(onTick: (now: Seconds) => void): void {
        this.stop();
        this.running = true;
        const generation = this.generation;
        const loop = (ms: number): void => {
            if (!this.running || generation !== this.generation) return;
            onTick(ms / 1000);
            if (this.running && generation === this.generation) this.handle = requestAnimationFrame(loop);
        };
        this.handle = requestAnimationFrame(loop);
    }
    stop(): void { this.running = false; this.generation++; cancelAnimationFrame(this.handle); }
}

/**
 * A tick source driven by hand, for headless runs, tests and replays: `tick(dt)` runs one frame `dt` seconds after the
 * last. Its time is synthetic and starts at 0; `start` runs one tick straight away, so the clock has its starting point.
 */
export class ManualTicker implements ManualTickSource {
    private now = 0;
    private onTick: ((now: Seconds) => void) | null = null;
    start(onTick: (now: Seconds) => void): void { this.onTick = onTick; onTick(this.now); }
    stop(): void { this.onTick = null; }
    tick(dt: Seconds): void { this.now += dt; this.onTick?.(this.now); }
}
