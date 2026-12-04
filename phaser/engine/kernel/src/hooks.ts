/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { AssetActivity, LoadItem } from './assets.js';
import type { Handle } from './roster.js';
import type { Seconds } from './types.js';
import type { Cancel } from './types.js';

/**
 * Every lifecycle hook and its payload. Hooks are calls, made the moment something happens; compare signals, which
 * are records batched per step. The list is flat and closed: adding a hook is a kernel change. A hook with no
 * subscriber costs nothing.
 */
export interface HookPayloads {
    // boot: emitted by the first `start()`, in this order, each awaited
    /** First thing `start()` emits, before the canvas exists. */
    'boot.domReady': void;
    /** The canvas exists; a backend pack initialises its device here. */
    'boot.surfaceCreated': void;
    /** Every asynchronous surface and device setup has completed. Input attaches and ticking starts after it. */
    'boot.deviceReady': void;
    /** The GPU device or context was lost. Emitted by a backend pack; the kernel never emits it. */
    'boot.contextLost': void;
    /** The backend has rebuilt its device after a loss. Emitted by a backend pack; the kernel never emits it. */
    'boot.contextRestored': void;
    // assets
    /**
     * Observable asset work started; includes file jobs and tracked decoding operations. `silent` is true for work
     * started after the preload or asked to be quiet, and the automatic loading screen leaves that work alone.
     */
    'assets.activity': { job: AssetActivity; silent: boolean };
    /**
     * One file has arrived and is about to count as loaded. A pack that turns bytes into something ready to use
     * does it here and the job WAITS for it (subscribers are awaited), so `await job` means ready rather than
     * merely downloaded: the audio pack decodes `kind: 'audio'` here. Throwing fails the attempt like a bad fetch.
     */
    'assets.prepare': { item: LoadItem; value: unknown };
    /** An `assets.load` job began; `total` items. */
    'assets.loadStart': { total: number };
    /** One item landed: `key`, the count so far and the total. */
    'assets.itemLoaded': { key: string; loaded: number; total: number };
    /** One attempt at an item failed; `attempt` counts from 1; `final` when no retry follows. */
    'assets.itemFailed': { key: string; url: string; attempt: number; final: boolean; error: string };
    /** A job finished: `failed` items gave up, `aborted` if by `abort()`. */
    'assets.loadDone': { loaded: number; failed: number; aborted: boolean };
    // frame: emitted once per tick in this order; draw order lives in the frame GRAPH, not here
    /** Once per tick, first; `dt` is the wall-clock delta in seconds, clamped to `clock.catchUpClamp`. */
    'frame.start': { dt: Seconds };
    /** Once per fixed step, after signals are delivered and before the steps run; `step` in seconds. Zero to many per tick. */
    'frame.simulate': { step: Seconds };
    /** Once per tick, after the fixed steps and before the worlds build their tables; `alpha` is the prev→curr interpolation fraction. */
    'frame.render': { alpha: number };
    /** Once per tick, last, after the passes. */
    'frame.end': void;
    // the game
    /**
     * The game can be played, once: it has started, its first scene has drawn a frame, the loading screen has gone,
     * and every file asked for so far has landed. `game.ready` resolves and `window.PhaserGameReady()` is called at
     * the same moment. Debug controls run before it were queued and run now.
     */
    'game.ready': void;
    // scene and roster
    /** A scene became current by `go` or `push` (not by `pop`); `from` is the scene that was current, null on the first. Emitted before the scene's own `enter`. */
    'scene.enter': { scene: string; from: string | null };
    /** A scene is leaving, after its own `exit` and before its objects, timers, steps and owned disposers go; `to` is null when the game is destroyed. */
    'scene.exit': { scene: string; to: string | null };
    /** An object was spawned; emitted at the roster flush that ends each fixed step, not inside `spawn()`. */
    'scene.spawn': { handle: Handle };
    /** An object was killed; emitted at the roster flush that ends each fixed step, the handle still readable. */
    'scene.kill': { handle: Handle };
    // input: the first gesture is a real boot moment (audio unlock, pointer lock)
    /** The first pointer or key the user gave: the moment audio may unlock and pointer lock may be asked for. */
    'input.firstGesture': void;
    /** Pointer lock was released by the browser (Escape, focus loss). */
    'input.pointerLockLost': void;
    // app: the page around the game
    /** The logical size, device pixel ratio, CSS scale or safe insets changed. In a browser, also at boot when the first measurement differs from the policy; never headless. */
    'app.resize': { width: number; height: number; dpr: number };
    /** The tab was hidden (`visibilitychange`). Held input has been cancelled. */
    'app.hidden': void;
    /** The tab became visible again. */
    'app.shown': void;
    /** The window gained focus. */
    'app.focus': void;
    /** The window lost focus. Held input has been cancelled. */
    'app.blur': void;
    /** `game.stop()` ran: the tick source is stopped and input is detached. */
    'app.shutdown': void;
    /** The game is being destroyed: every pack gives back what it owns — GPU buffers, textures, pipelines, listeners. Fires after `app.shutdown`. */
    'app.dispose': void;
    // debug: what a pack did this frame, for an overlay that is composed only when wanted
    /** A raycast a pack performed: origin, direction, range, the hit (null = miss) and which pack cast it. */
    'debug.ray': { x: number; y: number; dx: number; dy: number; maxDist: number; hitX: number | null; hitY: number | null; source: string };
}

/** Every hook name; the key of `HookPayloads`. */
export type HookName = keyof HookPayloads;

/** Where a subscriber sits among the others on the same hook. */
export interface HookOrder {
    /** Run before the subscriber named this. An unknown name is ignored. */
    before?: string;
    /** Run after the subscriber named this. An unknown name is ignored. */
    after?: string;
    /** A name other subscribers may order against. Default: an anonymous `#n`. */
    as?: string;
}

/** Subscribe to and publish lifecycle hooks. */
export interface Hooks {
    /** Subscribe. Subscribers run in subscription order, adjusted by `order`'s before/after; a cycle throws at the next emit. Returns a cancel. */
    on<K extends HookName>(hook: K, fn: (payload: HookPayloads[K]) => void, order?: HookOrder): Cancel;
    /** Publish and await each subscriber in turn, in order. The kernel's boot hooks go this way, so a backend can await its device. */
    emitAsync<K extends HookName>(hook: K, payload: HookPayloads[K]): Promise<void>;
    /** Publish, synchronously. The kernel emits the lifecycle; a pack emits what it did (`debug.ray`) or what its backend saw (`boot.contextLost`). */
    emit<K extends HookName>(hook: K, payload: HookPayloads[K]): void;
}
