/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { Assets } from './assets.js';
import type { Camera } from './camera.js';
import type { Clock, TickSource } from './clock.js';
import type { Commands } from './commands.js';
import type { Cheats } from './cheats.js';
import type { FrameGraph, Simulate } from './frame.js';
import type { Hooks } from './hooks.js';
import type { Input } from './input.js';
import type { World } from './render.js';
import type { Rng } from './rng.js';
import type { Roster } from './roster.js';
import type { Scenes } from './scene.js';
import type { Scheduler } from './scheduler.js';
import type { ScreenPolicy, Surface } from './screen.js';
import type { KernelTopics, Signals } from './signals.js';
import type { WorkerPool, WorkerPoolOptions } from './workers.js';
import type { PackId, Cancel, Columns } from './types.js';
import type { TopicDecl } from './signals.js';
import type { Handle, SpawnSpec } from './roster.js';

/**
 * What a pack sees when it attaches: every kernel service. The kernel never imports a pack, and a pack reaches
 * another pack only through the composed game's typed keys, signals, hooks and the definitions registry.
 */
export interface Kernel<T extends object = KernelTopics> {
    /** Every composed pack that restricts the graphics API, with the APIs it accepts. Automatic backend selection reads it at boot. */
    readonly rendererRequirements: ReadonlyArray<{ id: string; backends: ReadonlyArray<'webgpu' | 'webgl2'> }>;
    /** The single time authority: fixed step, pause, time scale, alpha. */
    readonly clock: Clock;
    /** The lifecycle hooks: boot, frame, assets, scene, input, app. */
    readonly hooks: Hooks;
    /** The render pass graph; a pack adds passes ordered by name. */
    readonly frame: FrameGraph;
    /** The fixed-step simulation list; a pack adds steps ordered by name. */
    readonly simulate: Simulate;
    /** Every live object as columns; spawn, kill, iterate. */
    readonly roster: Roster;
    /** Typed signals, delivered at the start of each fixed step. Typed with this pack's declared topics merged in. */
    readonly signals: Signals<T>;
    /** The bounded worker pool. The bakery supplies its entries; results arrive at frame boundaries. */
    readonly workers: WorkerPool;
    /** One-shot timer in simulation seconds, scoped to the current scene. */
    readonly after: Scheduler['after'];
    /** Repeating timer in simulation seconds, scoped to the current scene. */
    readonly every: Scheduler['every'];
    /** The seeded random source; the same seed and the same steps replay the same game. */
    readonly rng: Rng;
    /** Raw input: keys, pointers, gamepads, gestures, layered consumers. No scene-entry grace on `keyDown`/`keyPressed`; `game.input` is the player's view. */
    readonly input: Input;
    /** Standing commands (screenshot, pause, mute…): a pack fulfils one with `claim`. */
    readonly commands: Commands;
    /** Debug controls: a pack that plays a kind of game adds its own (a level jump, a power-up), as a game does. */
    readonly cheats: Cheats;
    /** Scene definitions and transitions. */
    readonly scenes: Scenes;
    /** The element the canvas goes in (`GameOptions.mount`, else `#game`, else `document.body`), available before start; null headless. A loading screen can draw into it before any GPU surface exists. */
    readonly mount: HTMLElement | null;
    /** The atlas and the loader. */
    readonly assets: Assets;
    /** The camera record a world transforms through and a rig drives. */
    readonly camera: Camera;
    /** The canvas and its sizes, for backend packs only. Throws until a surface exists (boot creates it). Game code cannot reach it. */
    readonly surface: Surface;
    /** A world pack registers itself here at attach; the kernel walks worlds in composed order. Returns the world's first global layer index. */
    registerWorld(world: World): number;
    /**
     * The definitions registry: a data pack registers a definition under a KIND (`'post'`, `'fx'`, `'backdrop'`,
     * `'vfx'`, `'deform'`, `'drawer'`, `'inspect'` …) and the runtime pack for that kind reads them. Names are unique
     * per kind: two packs registering one name throws at compose; after that the last definition wins (and an
     * identical one changes nothing), so a runtime pack caches by the definition, not its name. An unknown name at
     * use is the runtime pack's error to raise.
     */
    readonly registry: Registry;
    /** Is the named pack composed? For optional cooperation (feel asks for audio), never for hard dependencies. */
    has(pack: PackId): boolean;
    /**
     * Is the tick source running? True from `game.start()` until `stop()`.
     *
     * A pack that needs FRAMES to finish its work should check this and say so instead of hanging. Anything
     * that resolves on a frame hook — a loading bar, a transition, a countdown — deadlocks when it is awaited
     * before the game starts: the promise waits for a frame, the frame waits for the module to finish, and the
     * page stays black with nothing logged.
     */
    readonly running: boolean;
    /** The screen policy the game was created with. Logical size for worlds; game code sees it only through a world. */
    readonly screen: Readonly<ScreenPolicy>;
    /**
     * Scope something to the CURRENT scene: the disposer runs when that scene exits. Every pack
     * that creates state on request — a rule, an effector, a joint, a setting change — registers
     * its undo here, so leaving a scene clears everything it made without the game remembering to.
     * Outside any scene the disposer is global and runs on destroy. A scene's disposers run newest first, as an undo
     * stack does, so `const prev = x; x = v; k.own(() => { x = prev; })` restores the value from before the scene
     * however many times the scene changed it. Returns a cancel (already disposed → no-op).
     */
    own(dispose: () => void): Cancel;
    /** The FULL spawn — columns, every pack's spawn data (`body`, `brain`), anims — the same call as `game.spawn`. A pack spawning on the game's behalf (a tilemap's bodies, a particle) uses this; `roster.spawn` alone skips the spawn data of every other pack. */
    spawn(spec: SpawnSpec): Handle;
    /** Handle a spawn key of this pack's own (a brain, a path, a mesh): `fn` runs inside `spawn` whenever the spec carries the key, with the whole spec third (a mesh's `size` beside its `mesh`). One handler per key; a second throws. */
    onSpawnData<T>(key: string, fn: (h: Handle, data: T, spec: SpawnSpec) => void): void;
    /**
     * Play by name for objects a pack animates itself (a model's clips): when `h.play(name)` finds no anim of that
     * name declared at spawn, each handler is asked in turn, and the first to return true has played it.
     */
    onPlay(fn: (h: Handle, name: string) => boolean): void;
    /** Dev mode (default true): misuse throws instead of being ignored — a non-finite position, an unknown layer, a write to a killed handle, an anim that leaves its strip, a failing scene disposer. */
    readonly dev: boolean;
    /**
     * Keep the game from being READY (`game.ready`) while something a player would see as loading is still up: the
     * loading screen holds it from the moment it shows until it has faded. Returns the release; releasing twice is
     * harmless. A hold taken after the game is ready changes nothing.
     */
    holdReady(why: string): () => void;
    /** True from the moment the game is ready (`game.ready`), for good. */
    readonly isReady: boolean;
}

/**
 * A pack: one id, one `attach`, one API under ONE named key. `Api` is what `.use()` adds to the game's type; `T` is
 * the signal topics the pack declares, merged into the kernel's signal typing; `D` is the per-object data it puts on
 * every handle; `P` is the spawn keys it reads.
 */
export interface Pack<Api extends object, T extends object = {}, D extends object = {}, P extends object = SpawnKeysOf<D>> {
    /**
     * Type only, never set: the keys this pack reads from a spawn spec. By default each data key, partially
     * (`fsm: { state }`). Declare it when the spawn shape differs from the data — `body: BodySpec` where the
     * columns hold numbers — or when the pack reads a key it keeps no data under (`fx`, `brain`).
     */
    readonly spawnKeys?: P;
    /** Supported graphics APIs when this pack requires backend-specific rendering. Omitted means either. */
    readonly backends?: ReadonlyArray<'webgpu' | 'webgl2'>;
    /** Unique among composed packs; composing the same id twice throws. */
    readonly id: PackId;
    /** Other packs that must be composed first, by id or by world kind (`world:2d`). */
    readonly requires?: ReadonlyArray<string>;
    /** Signal topics this pack declares, each namespaced by the pack (`collision.hit`). A topic declared twice throws at compose. */
    readonly topics?: Readonly<Record<string, TopicDecl>>;
    /**
     * Per-object columns, stored beside the kernel's own and read on a handle under `key` (`h.physics.vx`). `defaults`
     * fills a column a spawn does not set (else 0); `methods` become functions on that sub-handle, called with the
     * handle first. `roster.columns(key)` gives a step the raw arrays.
     */
    readonly columns?: { key: string; columns: Columns; defaults?: Record<string, number>; methods?: Record<string, (h: Handle, ...args: never[]) => unknown> };
    /** Called once at compose, in composed order. Returns the API the game exposes: an object whose keys (usually one) are added to `game`. A key already taken throws. */
    attach(k: Kernel<KernelTopics & T>): Api;
    /** Called once at `game.destroy()`, in reverse composed order, to release what attach took. `stop()` does not call it: a stopped game keeps its packs. */
    detach?(): void;
    /** Type carrier only, never set at runtime: the topics type `T` so `.use()` can merge it into the signal typing. */
    readonly __topics?: T;
    /** The per-object data this pack puts on every handle under its key (`{ fsm: FsmData }`). Typed here so `spawn()` returns it. */
    readonly __data?: D;
}

/** Named definitions by kind: data packs add, runtime packs read. */
export interface Registry {
    /**
     * Register `def` under `kind` by its `name`. Defining a name again REPLACES it, in the same place in `list`, so a
     * definition made in a scene's `enter` can run every time the scene does; one equal to the stored definition (the
     * same plain data, the same functions) changes nothing and the stored object stays, so a caller can tell a
     * replacement by `get` returning the new object. Two packs registering one name while they compose throws.
     */
    add<T extends { name: string }>(kind: string, def: T): void;
    /** Look a definition up by kind and name; undefined when unknown — the caller decides how loud to be. */
    get<T extends { name: string } = { name: string }>(kind: string, name: string): T | undefined;
    /** Every definition of a kind, in registration order; empty for an unknown kind. */
    list<T extends { name: string } = { name: string }>(kind: string): ReadonlyArray<T>;
}

/** What `createGame` takes: the screen policy plus the clock, rng, input and loader settings. A bake writes it from the manifest. */
export interface GameOptions extends ScreenPolicy {
    /** What happens while the page is hidden. Default `'continue'`; `'pause'` holds the simulation, without touching a pause the game or the host set. */
    backgroundPolicy?: 'continue' | 'pause';
    /** Worker job entries (from the bakery) and the pool's limits. */
    workers?: WorkerPoolOptions;
    /** Fixed simulation step in seconds. Default 1/60. */
    step?: number;
    /** Seed for the rng. Default 1. The bakery sets it; a test or replay harness may override it. */
    seed?: number;
    /** What fires frames. Default: requestAnimationFrame when it exists, else a manual ticker the harness drives. */
    tick?: TickSource;
    /** Dev mode: misuse throws. Default true, including standalone builds. */
    dev?: boolean;
    /**
     * Seconds of input the game ignores on every scene entry. Default 0.25. A player frantically tapping fire
     * as they die must not instantly dismiss the game-over screen they have not read yet. 0 turns it off.
     */
    inputGrace?: number;
    /**
     * The side in pixels of each texture atlas page. Default 2048, which holds a generous sprite game on one
     * page. When a page is full the next picture opens another, so a game never runs out of atlas; each page is
     * a texture of its own, and sprites on different pages draw in separate batches. Raise it (4096) to keep a
     * lot of large art on one page. Every pixel of a page is uploaded, so it is a real cost: raise it because
     * the art needs it, not by default.
     */
    atlas?: number;
    /**
     * The element the canvas is appended to. Default: the element with id `game`, else `document.body`.
     * A page that embeds a game inside its own layout — a model viewer in a tool, a preview in a gallery —
     * passes the box it owns, so two games on one page never fight over `#game`. Sizing under `'fill'` and
     * `'height'` measures this element. Ignored headless.
     */
    mount?: HTMLElement;
}

/** The kernel's half of the composed `game`: what every game has, before any pack adds its key. */
export interface GameBase {
    /**
     * What `h` is playing, or null if nothing is. `done` is true once a one-shot (`hold`) has reached its
     * last frame and stopped there.
     *
     * There is an `anim.complete` signal too, and it is the right tool for reacting the moment a thing
     * finishes. This is for ASKING — "has the death animation finished yet?" — which a signal cannot
     * answer: miss the step it was delivered on and the answer is gone for good.
     */
    anim(h: Handle): { name: string; done: boolean } | null;
    /** The clock: pause, time scale, frame advance. */
    readonly clock: Clock;
    /** Every live object; iterate, query, kill. */
    readonly roster: Roster;
    /** The loader and the atlas: `load` files, `get` what loaded, `frames(key)` for a picture's first frame. */
    readonly assets: Assets;
    /** Define scenes and move between them. */
    readonly scenes: Scenes;
    /** The camera record: position, zoom, bounds, shake. */
    readonly camera: Camera;
    /** The seeded random source. Use it, never `Math.random`, or the replay diverges. */
    readonly rng: Rng;
    /** Standing commands: screenshot, record, pause, mute, fullscreen. */
    readonly commands: Commands;
    /** Debug controls: jump to a level, give a power-up, infinite lives. `add` one, `run` one, `list` them; `bake play`'s `cheat` step and the backquote panel run them. */
    readonly cheats: Cheats;
    /** Run `fn` once after `seconds` of simulation time; cancelled when the current scene exits. */
    readonly after: Scheduler['after'];
    /** Run `fn` every `seconds` of simulation time; cancelled when the current scene exits. */
    readonly every: Scheduler['every'];
    /**
     * Game code's per-fixed-step logic; `dt` is the step in seconds. Named so it can be ordered against packs'
     * steps (`before: 'collision'`). Scene-scoped: it holds while its scene is suspended and is removed when the
     * scene exits. Cancelling removes this step alone, even when another step shares its name. Still give each step its
     * own name: a `before` or `after` naming a shared name binds only the step of that name added last.
     */
    step(name: string, fn: (dt: number) => void, order?: { before?: string; after?: string }): Cancel;
    /**
     * Game code's per-FRAME work: once per rendered frame, after the fixed steps, with the interpolation
     * `alpha`. Scene-scoped and cancelled with the scene, exactly like `step`, and skipped while its scene is suspended.
     *
     * IMMEDIATE ART BELONGS HERE, not in a step. A fixed step runs zero, one or many times between two
     * frames, and an immediate batch is filled between one draw and the next — so a line pushed from a step
     * is drawn once PER STEP, and a frame catching up on six steps draws six copies of it. Retained objects
     * do not care: a step moves them and the frame draws where they ended up.
     */
    frame(name: string, fn: (alpha: number) => void): Cancel;
    /**
     * Boot and start ticking. The first call emits `boot.domReady`, creates the canvas, then emits
     * `boot.surfaceCreated` and `boot.deviceReady`, awaiting every subscriber; then input and the page's listeners
     * attach and the tick source starts. It does NOT enter a scene: call `scenes.go(first)` after it. A call while
     * one is in flight returns the same promise; after `stop()` it resumes without booting again; after `destroy()`
     * it does nothing.
     */
    start(): Promise<void>;
    /**
     * Run `seconds` of game time now, as fast as the machine can, and resolve when it has. The steps are the same
     * fixed steps real time runs, so the game plays exactly as it would; `fps` only says how often a frame is drawn
     * along the way (default 10 a second). Files still loading hold game time still until they land (30 s of
     * waiting at most), unless `loads: 'run'`. The clock is held while it runs and stays held after if it was held
     * before (`clock.hold()`). Throws if the game is not running or another `advance` has not finished.
     * For tools that drive a game (a test, an agent playing it, a recorder), not for game code.
     */
    advance(seconds: number, opts?: import('./inspect.js').AdvanceOptions): Promise<import('./inspect.js').Advanced>;
    /**
     * The game at this moment, as plain data: the clock, the scenes, the input, the loads, every object with its
     * picture, centre, size and state, and what each pack knows (the text a label shows, a button's state, the
     * music playing). With a target, only what it names: an object's id or id prefix (`'frog'`), a tag, a layer, an asset
     * key (`'frog-idle'`: its frames and who shows it), a pack (`'sound'`), or a point in world units (`{ x, y }`:
     * everything whose box holds it, front first). A copy: changing it changes nothing. It answers at any time, ready or not.
     *
     * `inspect.state(() => run)` registers the game's own state (the level, lives, score, power-ups) and every
     * inspection reports it as `state`.
     */
    readonly inspect: import('./inspect.js').InspectFn;
    /**
     * The player's input, polled in a step: `keyDown(code)` while held, `keyPressed(code)` for one step, `pointer`,
     * named actions (`bind`, `action`), gestures and gamepads. It reads nothing while the game is paused or a menu
     * has it.
     */
    readonly input: import('./input.js').Input;
    /** A picture by name, painted with the 2D canvas: `game.paint('cake', 86, 46, ctx => { … })`. Returns its first frame index. See `Assets.paint`. */
    paint(key: string, w: number, h: number, draw: (ctx: import('./assets.js').PaintContext, frame: number) => void, opts?: { frames?: number; res?: number }): number;
    /** Pixel art by name from rows of characters and a palette. Returns its first frame index. See `Assets.pixels`. */
    pixels(key: string, rows: ReadonlyArray<string>, palette: Readonly<Record<string, string>>, scale?: number): number;
    /**
     * Resolves once, the moment the game can be PLAYED: it has started, a frame has been drawn with its first scene
     * current (a game that registers no scenes needs none), nothing holds it back (the loading screen holds it while it
     * is up: `Kernel.holdReady`), and every file asked for so far has landed, an asset pack loading quietly in the
     * background included. A file asked for later does not take it back. Before it, debug controls (`cheats.run`)
     * queue and run at this moment, and a pause or resume from the host is remembered and applied then.
     * `window.PhaserGameReady()` is called at the same moment.
     */
    readonly ready: Promise<void>;
    /** True from the moment `ready` resolves. */
    readonly isReady: boolean;
    /**
     * Is the tick source running? True from `start()` until `stop()`.
     *
     * It exists so a pack that needs FRAMES to finish its work can say so instead of hanging. Anything that
     * resolves on a frame hook — a loading bar, a transition, a countdown — deadlocks if it is awaited before
     * the game starts: the promise waits for a frame, the frame waits for the module to finish, and the page
     * stays black with nothing logged.
     */
    readonly running: boolean;
    /**
     * Stop the tick source, detach input, the debug panel and the page's listeners, and emit `app.shutdown`. The
     * canvas, the packs and every object stay, and a later `start()` carries on from here; the time spent stopped is
     * never simulated. Idempotent.
     */
    stop(): void;
    /**
     * Stop, then RELEASE: `app.dispose` for every pack to give back its GPU objects, the canvas out of the
     * DOM, the roster emptied, `window.game` cleared. A stopped game still holds a device and a canvas, which
     * is fine for a page that ends with it and a leak for a host that opens one game after another — an editor
     * tab, a gallery. A destroyed game cannot be restarted. Idempotent.
     */
    destroy(): void;
}

/**
 * What `createGame` returns: a builder that composes packs one `.use()` at a time. Each call returns the builder with
 * the pack's API, topics and per-object data added to its types, so the composed `game` is fully typed by inference
 * alone.
 */
export interface Composed<G extends GameBase, T extends object, D extends object = {}, P extends object = {}> {
    /** Compose one pack. Throws if its id is already composed, a `requires` is missing, or its key is taken. Returns the builder with the pack's API, topics and data merged in. */
    use<Api extends object, BT extends object, BD extends object, BP extends object>(
        pack: Pack<Api, BT, BD, BP>,
    ): Composed<Omit<G, 'spawn'> & Api & { spawn<S extends Record<string, unknown> = Record<string, never>>(spec: SpawnSpecOf<P & BP> & { data?: S }): Omit<Handle, 'data'> & D & BD & { data: S } }, T & BT, D & BD, P & BP>;
    /** The composed game, fully typed with every `.use()`d key. */
    readonly game: G;
    /** The signals bus, typed with every composed pack's topics. */
    readonly signals: Signals<T>;
}
/** The spawn keys a pack reads by default: each of its data keys, partially. */
export type SpawnKeysOf<D extends object> = { [K in keyof D]?: Partial<D[K]> };
/** The spawn spec, with every composed pack's spawn keys typed (and optional). Keys no pack declares are still accepted, untyped. */
export type SpawnSpecOf<P extends object> = Omit<import('./roster.js').SpawnSpec, 'data'> & P & { anims?: Record<string, import('./game.impl.js').AnimDef>; play?: string };
