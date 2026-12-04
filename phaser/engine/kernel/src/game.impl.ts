/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import { DEFORM_CUSTOM_BASE } from './roster.js';
import type { Pack, Composed, GameBase, GameOptions, Kernel } from './pack.js';
import type { Handle, SpawnSpec } from './roster.js';
import type { InstanceTable, World } from './render.js';
import type { Seconds } from './types.js';
import type { TickSource } from './clock.js';
import type { KernelTopics } from './signals.js';
import { KernelClock, ManualTicker, RafTickSource } from './clock.impl.js';
import { KernelHooks } from './hooks.impl.js';
import { KernelRoster, KernelHandle } from './roster.impl.js';
import { KernelSignals } from './signals.impl.js';
import { KernelScheduler } from './scheduler.impl.js';
import { KernelRng } from './rng.impl.js';
import { KernelInput } from './input.impl.js';
import { KernelCommands } from './commands.impl.js';
import { KernelCheats } from './cheats.impl.js';
import { KernelRegistry } from './registry.impl.js';
import { KernelScenes } from './scene.impl.js';
import { KernelCamera } from './camera.impl.js';
import { KernelAssets } from './assets.impl.js';
import { KernelWorkerPool } from './workers.impl.js';
import { orderByConstraints } from './order.js';
import { safeInsets } from './safe-area.impl.js';
import { bindKill, bindVerbs } from './verbs.impl.js';
import { inspect, type InspectTarget } from './inspect.impl.js';
import type { AdvanceOptions, Advanced, InspectFn, Inspection } from './inspect.js';

/**
 * A named run of frames, declared at spawn (`anims: { walk: { strip: 'crab', fps: 8 } }`). The kernel advances it on
 * the game clock, holds it while the object's scene is suspended, and emits `anim.complete` and `anim.marker`.
 */
export interface AnimDef {
    /** Explicit global frame indices, in order. In dev, a list that starts in a picture must stay in it. */
    frames?: ReadonlyArray<number>;
    /** A picture's name: every one of its frames, in order. Used when `frames` is absent; one of the two is required. */
    strip?: string;
    /** Frames per second of game time. */
    fps: number;
    /** Play once and stop on the last frame (`game.anim(h).done` turns true) instead of looping. */
    hold?: boolean;
    /** Names for frames by position in the run: reaching one emits `anim.marker` (a footstep, a muzzle flash). */
    markers?: Record<number, string>;
}
type ResolvedAnim = AnimDef & { frames: ReadonlyArray<number> };

/** A render pass in the frame graph. */
interface Pass {
    /** Its name, for ordering and removal. */ name: string;
    /** Run before the pass(es) of these names. */ before?: string | ReadonlyArray<string> | undefined;
    /** Run after the pass(es) of these names. */ after?: string | ReadonlyArray<string> | undefined;
    /** The pass itself, once per frame. */ run: (ctx: { alpha: number; layers: ReadonlyArray<InstanceTable>; backend: Record<string, unknown> }) => void;
}
/** A fixed step in the simulation list. */
interface Step {
    /** Its name, for ordering and removal. */ name: string;
    /** Run before the step(s) of these names. */ before?: string | ReadonlyArray<string> | undefined;
    /** Run after the step(s) of these names. */ after?: string | ReadonlyArray<string> | undefined;
    /** The step itself, once per fixed step. */ step: (dt: number) => void;
    /** The scene that owns it (`game.step`); undefined for a pack's step, which lives for the game. */ scope?: string | undefined;
    /** Set when removed, so a walk already under way skips it. */ removed?: boolean;
}

/**
 * The game: the frame loop and every kernel service. One canonical frame, identical on every backend (`runFrame`):
 *
 *   worker results settle → the clock turns wall time into n steps → input polls → `frame.start`
 *   → n × [ input edges → signals delivered → prev rolled → `frame.simulate` → steps → worlds' `afterStep`
 *           → anims → timers → roster flush (`spawn`/`kill` signals, `scene.spawn`/`scene.kill`) ]
 *   → camera resolved at alpha → `frame.render` (and `game.frame` callbacks) → worlds' depth and tables
 *   → passes → `frame.end`
 *
 * Game code sees it through the facade `createGame` builds; packs through `kernel()`.
 */
export class Game implements GameBase {
    readonly clock: KernelClock;
    /** The lifecycle hooks. */
    readonly hooks = new KernelHooks();
    readonly roster: KernelRoster;
    /** The signal bus, every composed pack's topics declared. */
    readonly signals: KernelSignals;
    /** The timers behind `after` and `every`. */
    readonly scheduler = new KernelScheduler();
    readonly rng: KernelRng;
    readonly input = new KernelInput();
    readonly commands = new KernelCommands();
    readonly cheats = new KernelCheats();
    readonly scenes = new KernelScenes();
    readonly camera = new KernelCamera();
    readonly assets: KernelAssets;
    /** The worker pool. */
    readonly workers: KernelWorkerPool;
    /** Dev mode: misuse throws (`GameOptions.dev`). */
    readonly dev: boolean;
    /** The options it was made with. It is also the live screen policy: a resize writes the new size and `cssScale` back into it. */
    readonly opts: GameOptions;
    readonly after: (s: Seconds, fn: () => void) => ReturnType<KernelScheduler['after']>;
    readonly every: (s: Seconds, fn: () => void) => ReturnType<KernelScheduler['every']>;

    private passes: Pass[] = []; private passOrder: Pass[] | null = null;
    private steps: Step[] = []; private stepOrder: Step[] | null = null;
    private worlds: World[] = [];
    private packs: { pack: Pack<object, object>; api: object }[] = [];
    /** What the backend publishes for the passes after it, handed to every pass as `PassContext.backend`. */
    readonly backend: Record<string, unknown> = {};
    private tick = this.opts_tick.bind(this);
    private isRunning = false;
    private booted = false;
    private bootPrepared = false;
    private starting: Promise<void> | null = null;
    private removeHostListeners: (() => void) | null = null;
    private anims = new Map<Handle, { def: ResolvedAnim; name: string; t: number; i: number; done: boolean }>();
    private animDefs = new Map<Handle, Record<string, ResolvedAnim>>();
    /** The canvas in the page; null headless and before boot. */
    canvas: HTMLCanvasElement | null = null;
    /** The surface backends draw to (`Kernel.surface`); null before boot and after destroy. */
    surface: { replaceCanvas: (canvas: HTMLCanvasElement) => void; canvas: HTMLCanvasElement | OffscreenCanvas; width: number; height: number; dpr: number; offsetX: number; offsetY: number; safe: { top: number; right: number; bottom: number; left: number }; clear: { r: number; g: number; b: number; a: number } } | null = null;
    /** True while the iOS CSS-fullscreen fallback is up (there is no Fullscreen API to ask). */
    cssFullscreen = false;
    private cssFsSaved: string | null = null;
    private safeProbe: HTMLElement | null = null;
    /**
     * THE READY MOMENT (`game.ready`), once: started, a frame drawn with the first scene current (a game that
     * registers no scenes needs none), every file asked for so far landed, and nothing holding it back (the loading
     * screen holds it while it is up). Checked at the end of every frame until it comes, so it always falls on a frame.
     */
    isReady = false;
    private resolveReady!: () => void;
    readonly ready: Promise<void> = new Promise<void>(resolve => { this.resolveReady = resolve; });
    private readyHolds = new Map<number, string>();
    private holdCount = 0;
    /** The game's own state, read at every inspection (`inspect.state`). */
    stateReader: (() => unknown) | null = null;

    constructor(opts: GameOptions) {
        this.opts = opts;
        opts.safe = { top: 0, right: 0, bottom: 0, left: 0 };
        this.workers = new KernelWorkerPool(opts.workers);
        // 1 until a host says otherwise — headless, and wherever a logical pixel IS a CSS pixel.
        opts.cssScale ??= 1;
        this.tickSource = opts.tick ?? (typeof requestAnimationFrame === 'function' ? new RafTickSource() : new ManualTicker());
        this.dev = opts.dev ?? true;
        this.clock = new KernelClock(opts.step ?? 1 / 60);
        this.roster = new KernelRoster(this.dev);
        // custom deform kinds come from `deform-*` packs through the registry, numbered from DEFORM_CUSTOM_BASE in registration order
        this.roster.resolveDeform = name => { const i = this.registry.list('deform').findIndex(d => d.name === name); return i < 0 ? undefined : DEFORM_CUSTOM_BASE + i; };
        this.roster.customDeforms = () => this.registry.list('deform').map(d => d.name);
        this.signals = new KernelSignals(this.dev);
        this.rng = new KernelRng(opts.seed ?? 1);
        this.assets = new KernelAssets(opts.atlas ?? 2048);
        this.assets.hooks = this.hooks;
        // What a sprite's `texture`, `setTexture` and picture-sized spawn read: the pictures by name and size.
        this.roster.art = {
            size: f => (f === 0 ? null : this.assets.sizeOf(f)),
            first: key => this.assets.frames(key),
            keyOf: f => (f === 0 ? null : this.assets.stripOf(f)?.key ?? null),
        };
        this.roster.onPlay = (h, name) => this.play(h, name, false);
        this.after = (s, fn) => this.scheduler.after(s, fn);
        this.every = (s, fn) => this.scheduler.every(s, fn);
        for (const t of ['spawn', 'kill', 'anim.complete', 'anim.marker']) this.signals.declare(t, { capacity: 1024, overflow: 'count-and-clamp' });
        this.commands.claim('pause', () => this.clock.pause());
        this.commands.claim('resume', () => this.clock.resume());
        // The first scene ENDS THE PRELOAD (the same moment `PhaserGameReady` is armed): from here a load is
        // in-game work and silent unless it asks otherwise. Cleared before the scene's own `enter` runs, so
        // what a first scene loads for itself is the game's, not the boot's.
        this.scenes.onEnter = (scene, from) => { this.assets.preloading = false; this.scheduler.scope = scene; this.roster.currentScene = this.sceneIndex(scene); this.savedBounds.set(scene, this.camera.bounds); this.input.ignoreFor(this.opts.inputGrace ?? 0.25); this.hooks.emit('scene.enter', { scene, from }); };
        // A pop makes the scene beneath current again: point the spawn and timer scope back at it, or what it
        // makes next would belong to the closed overlay and die with it.
        this.scenes.onResume = scene => { this.scheduler.scope = scene; this.roster.currentScene = this.sceneIndex(scene); };
        this.scenes.onSuspend = (scene, suspended, hidden) => {
            this.roster.setSceneState(this.sceneIndex(scene), suspended, hidden);
            if (suspended) this.scheduler.suspended.add(scene); else this.scheduler.suspended.delete(scene);
        };
        this.scenes.onExit = (scene, to) => {
            const errors: unknown[] = [], attempt = (fn: () => void) => { try { fn(); } catch (error) { errors.push(error); } };
            attempt(() => this.hooks.emitSettled('scene.exit', { scene, to }));
            this.scheduler.cancelScope(scene);
            for (const s of this.steps) if (s.scope === scene) s.removed = true;
            this.steps = this.steps.filter(s => s.scope !== scene); this.stepOrder = null;
            for (const f of this.frameHooks) if (f.scope === scene) attempt(f.cancel);
            this.frameHooks = this.frameHooks.filter(f => f.scope !== scene);
            attempt(() => { this.roster.killScene(this.sceneIndex(scene)); this.flushRoster(); });
            attempt(() => this.disposeScene(scene));
            if (this.savedBounds.has(scene)) { this.camera.bounds = this.savedBounds.get(scene) ?? null; this.savedBounds.delete(scene); }
            if (errors.length) throw new AggregateError(errors, `scene cleanup: ${scene}`);
        };
        // A held game's input happens at the game's own time, so a press held across `advance(0.1)` lasts 0.1 s.
        this.input.stamp = () => this.clock.held ? this.lastNow : performance.now() / 1000;
        this.input.onFirstGesture = () => this.hooks.emit('input.firstGesture', undefined);
        this.input.onPointerLockLost = () => this.hooks.emit('input.pointerLockLost', undefined);
        bindKill(h => this.roster.kill(h));
        bindVerbs((s, fn) => { this.scheduler.after(s, fn); }, (h, name, hold) => this.play(h, name, hold));
    }

    // ---- the kernel a pack sees ---------------------------------------------
    /** The `Kernel` a pack's `attach` receives: every service, plus the frame graph, simulate and registry views. */
    kernel(): Kernel<Record<string, unknown>> {
        const g = this;
        return {
            clock: g.clock, hooks: g.hooks, roster: g.roster, signals: g.signals, workers: g.workers,
            after: g.after, every: g.every, rng: g.rng, input: g.input, commands: g.commands, cheats: g.cheats, scenes: g.scenes, assets: g.assets, camera: g.camera,
            get surface() { if (!g.surface) throw new Error('surface: no backend has created one yet'); return g.surface; },
            frame: {
                addPass: (name, order, run) => { g.passes.push({ name, before: order.before, after: order.after, run: run as Pass['run'] }); g.passOrder = null; },
                removePass: (name) => { g.passes = g.passes.filter(p => p.name !== name); g.passOrder = null; },
                get order() { return g.orderedPasses().map(p => p.name); },
            },
            simulate: {
                add: (name, order, step) => { g.steps.push({ name, before: order.before, after: order.after, step }); g.stepOrder = null; },
                remove: (name) => { for (const s of g.steps) if (s.name === name) s.removed = true; g.steps = g.steps.filter(s => s.name !== name); g.stepOrder = null; },
            },
            registerWorld: (w) => { const first = g.worlds.reduce((n, x) => n + x.info.layers.length, 0); g.worlds.push(w); g.roster.declareLayers(g.worlds.flatMap(x => x.info.layers)); return first; },
            has: (id) => g.packs.some(b => b.pack.id === id),
            get rendererRequirements() { return g.packs.flatMap(({ pack }) => pack.backends ? [{ id: pack.id, backends: pack.backends }] : []); },
            get running() { return g.running; },
            screen: g.opts,
            get mount() { return typeof document === 'undefined' ? null : g.opts.mount ?? document.getElementById('game') ?? document.body; },
            spawn: (spec) => g.spawn(spec as never) as unknown as Handle,
            registry: g.registry,
            onSpawnData: (key, fn) => { if (g.spawnHandlers.has(key)) throw new Error(`spawn data key "${key}" claimed twice`); g.spawnHandlers.set(key, fn as never); },
            onPlay: fn => { g.playHandlers.push(fn); },
            own: (dispose) => g.own(dispose),
            dev: g.dev,
            holdReady: (why) => g.holdReady(why),
            get isReady() { return g.isReady; },
        };
    }
    /** See `Kernel.holdReady`. */
    holdReady(why: string): () => void {
        if (this.isReady) return () => {};
        const id = ++this.holdCount;
        this.readyHolds.set(id, why);
        return () => { this.readyHolds.delete(id); };
    }
    /** What still keeps the game from being ready, in words: for a host or a tool that waited too long. */
    get notReadyBecause(): string[] {
        if (this.isReady) return [];
        const why: string[] = [];
        if (!this.isRunning) why.push('not started');
        else if (this.scenes.registered > 0 && !this.scenes.current) why.push('no scene yet');
        if (!this.assets.loaded) why.push(`files still loading (${Math.round(this.assets.progress * 100)}%)`);
        const failed = this.assets.failedItems();
        if (failed.length) why.push(`failed to load: ${failed.map(f => f.key).join(', ')}`);
        why.push(...new Set(this.readyHolds.values()));
        return why;
    }
    /** At the end of a frame: is this the ready moment? Fires it once, and says whether it has come. */
    private checkReady(): boolean {
        if (this.isReady) return true;
        if (!this.isRunning || (this.scenes.registered > 0 && !this.scenes.current) || !this.assets.loaded || this.readyHolds.size) return false;
        this.isReady = true;
        this.readyHolds.clear();
        this.commands.markReady();
        this.cheats.markReady();
        this.resolveReady();
        this.hostCall('PhaserGameReady');
        this.hooks.emit('game.ready', undefined);
        return true;
    }
    private orderedPasses(): Pass[] { return this.passOrder ??= orderByConstraints(this.passes); }
    private orderedSteps(): Step[] { return this.stepOrder ??= orderByConstraints(this.steps); }

    private spawnHandlers = new Map<string, (h: Handle, data: unknown, spec: SpawnSpec) => void>();
    private playHandlers: Array<(h: Handle, name: string) => boolean> = [];
    private sceneIndices = new Map<string, number>();
    private owned = new Map<string, Set<() => void>>();
    private savedBounds = new Map<string, typeof this.camera.bounds>();
    /** Scope a disposer to the current scene (global if none). */
    own(dispose: () => void): { cancel(): void; readonly cancelled: boolean } {
        const scene = this.scenes.current; let done = false;
        let set = this.owned.get(scene); if (!set) { set = new Set(); this.owned.set(scene, set); }
        const fn = () => { if (!done) { done = true; dispose(); } }; set.add(fn);
        return { get cancelled() { return done; }, cancel: () => { done = true; set!.delete(fn); } };
    }
    private disposeScene(scene: string): void {
        const set = this.owned.get(scene); if (!set) return;
        this.owned.delete(scene); const errors: unknown[] = [];
        // Newest first, as an undo stack runs: a setting changed twice in a scene (`prev = x; x = v; own(() => x = prev)`)
        // must end at its value from before the scene, not at the first change's.
        for (const fn of [...set].reverse()) { try { fn(); } catch (error) { errors.push(error); } }
        if (this.dev && errors.length) throw new AggregateError(errors, `owned cleanup: ${scene || 'global'}`);
    }
    /** Scene 0 is "no scene" — objects spawned before any scene entered. */
    private sceneIndex(name: string): number { let i = this.sceneIndices.get(name); if (i === undefined) { i = this.sceneIndices.size + 1; this.sceneIndices.set(name, i); } return i; }
    /**
     * Compose one pack: check its backends, its `requires` (each composed before it) and that its id is new; declare
     * its topics and columns; then call its `attach`. Returns what `attach` returned. The builder's `use` calls it.
     */
    attach(pack: Pack<object, object>): object {
        if (this.bootPrepared && pack.backends) throw new Error('compose: add backend-restricted packs before game.start()');
        const composed = [...this.packs.map(b => b.pack), pack];
        const explicit = composed.find(b => b.id === 'render-webgpu' || b.id === 'render-webgl2')?.id.slice(7) as 'webgpu' | 'webgl2' | undefined;
        for (const b of composed) if (explicit && b.backends && !b.backends.includes(explicit)) throw new Error(`compose: ${b.id} requires ${b.backends.join(' or ')}; ${explicit} is incompatible`);
        for (const req of pack.requires ?? []) {
            const ok = req.startsWith('world:') ? this.worlds.some(w => w.info.kind === req.slice(6)) : this.packs.some(b => b.pack.id === req);
            if (!ok) throw new Error(`compose: "${pack.id}" requires "${req}", which is not composed before it`);
        }
        if (this.packs.some(b => b.pack.id === pack.id)) throw new Error(`compose: "${pack.id}" composed twice`);
        this.commands.setClaimer(pack.id);
        for (const [t, d] of Object.entries(pack.topics ?? {})) this.signals.declare(t, d);
        if (pack.columns) this.roster.declareColumns(pack.id, pack.columns.key, pack.columns.columns, pack.columns.defaults, pack.columns.methods as never);
        // While a pack attaches, what it registers is its own: another pack registering the same name is a conflict.
        this.registry.composing = pack.id;
        let api: object;
        try { api = pack.attach(this.kernel() as never); } finally { this.registry.composing = null; }
        this.packs.push({ pack, api });
        return api;
    }
    /** Every composed pack's id, in composed order. */
    get composedIds(): string[] { return this.packs.map(b => b.pack.id); }

    /** Game code's step, scoped to the scene that registered it: it holds while that scene is suspended. `cancel` removes this step alone. */
    step(name: string, fn: (dt: number) => void, order: { before?: string; after?: string } = {}): { cancel(): void; readonly cancelled: boolean } {
        // Scoped as it is made. Looking it up by name afterwards found the FIRST step of that name, so a reused
        // name gave this scene's scope to another step and left this one outliving its scene.
        const s: Step = { name, before: order.before, after: order.after, step: fn, scope: this.scenes.current || undefined };
        this.steps.push(s); this.stepOrder = null;
        let cancelled = false; const g = this;
        return {
            get cancelled() { return cancelled; },
            // `removed` too, so a step cancelled mid-walk does not run later in that walk.
            cancel() { if (cancelled) return; cancelled = true; s.removed = true; g.steps = g.steps.filter(x => x !== s); g.stepOrder = null; },
        };
    }

    /**
     * Game code's per-FRAME work, once per rendered frame rather than once per fixed step. Scene-scoped, and
     * cancelled with the scene, exactly like `step`.
     *
     * IMMEDIATE ART BELONGS HERE. A fixed step runs zero, one or many times between two frames, and an
     * immediate batch is filled between one draw and the next — so a line pushed from a step is drawn once
     * per step, and a frame that has to catch up on six steps draws six copies of it. Retained objects do not
     * care (a step moves them and the frame draws where they ended up); anything emitted per call does.
     */
    frame(name: string, fn: (alpha: number) => void): { cancel(): void; readonly cancelled: boolean } {
        const scope = this.scenes.current || undefined;
        let cancelled = false;
        const off = this.hooks.on('frame.render', ({ alpha }) => { if (!cancelled && (!scope || !this.scenes.isSuspended(scope))) fn(alpha); });
        const cancel = (): void => { if (cancelled) return; cancelled = true; off.cancel(); };
        this.frameHooks.push({ name, scope, cancel });
        return { get cancelled() { return cancelled; }, cancel };
    }
    private frameHooks: Array<{ name: string; scope: string | undefined; cancel(): void }> = [];

    // ---- spawn with anims -------------------------------------------------------
    /** The full spawn (`game.spawn`, `Kernel.spawn`): the picture and size resolved, the roster's columns, anims, then every pack's spawn-data handler for a key the spec carries. */
    spawn<S extends Record<string, unknown> = Record<string, never>>(spec: Omit<SpawnSpec, 'data'> & { anims?: Record<string, AnimDef>; play?: string; data?: S }): Omit<Handle, 'data'> & { data: S } {
        const picture = this.resolvePicture(spec as SpawnSpec);
        const h = this.roster.spawn(picture.spec as SpawnSpec) as Omit<Handle, 'data'> & { data: S };
        if (picture.bySize) (h as unknown as KernelHandle).sizeByPicture();
        if (spec.anims) this.animDefs.set(h, this.resolveAnims(h.id, spec.anims));
        if (spec.play) this.play(h, spec.play, false);
        for (const [key, fn] of this.spawnHandlers) if (spec[key] !== undefined) fn(h, spec[key], spec as SpawnSpec);
        return h;
    }
    /**
     * `texture` by name, `scale`, and a size from the picture: a sprite with a picture and no size is its picture's
     * size, and a sprite given only a width or a height keeps its picture's shape. Plain kernel fields come out.
     */
    private resolvePicture(spec: SpawnSpec): { spec: SpawnSpec; bySize: boolean } {
        if (spec.texture === undefined && spec.scale === undefined && (spec.frame ?? 0) === 0) return { spec, bySize: false };
        const s: SpawnSpec = { ...spec };
        if (spec.texture !== undefined) s.frame = this.assets.frames(spec.texture) + (spec.frame ?? 0);
        if (spec.scale !== undefined) { s.sx ??= spec.scale; s.sy ??= spec.scale; s.sz ??= spec.scale; }
        const f = s.frame ?? 0;
        if (f === 0 || (s.width !== undefined && s.height !== undefined)) return { spec: s, bySize: false };
        const p = this.assets.sizeOf(f) ?? this.assets.framePlace(f);
        if (s.width === undefined && s.height === undefined) { s.width = p.w; s.height = p.h; return { spec: s, bySize: true }; }
        if (s.width === undefined) s.width = (s.height ?? p.h) * p.w / p.h;
        else s.height = s.width * p.h / p.w;
        return { spec: s, bySize: false };
    }
    paint(key: string, w: number, h: number, draw: (ctx: import('./assets.js').PaintContext, frame: number) => void, opts?: { frames?: number; res?: number }): number { return this.assets.paint(key, w, h, draw, opts); }
    pixels(key: string, rows: ReadonlyArray<string>, palette: Readonly<Record<string, string>>, scale?: number): number { return this.assets.pixels(key, rows, palette, scale); }
    /** Strip names become frame lists; in dev, a frame list that leaves its strip throws, rather than silently showing a neighbouring sprite. */
    private resolveAnims(id: string, anims: Record<string, AnimDef>): Record<string, ResolvedAnim> {
        const out: Record<string, ResolvedAnim> = {};
        for (const [name, a] of Object.entries(anims)) {
            let frames = a.frames;
            if (!frames) {
                if (!a.strip) throw new Error(`spawn ${id}: anim "${name}" needs frames or a strip`);
                const s = this.assets.strip(a.strip); frames = Array.from({ length: s.count }, (_, i) => s.first + i);
            }
            const home = this.dev && frames.length ? this.assets.stripOf(frames[0]!) : null;
            if (home) {   // raw indices outside any strip are legal; a list that STARTS in a strip must stay in it
                for (const f of frames) {
                    const s = this.assets.stripOf(f);
                    if (!s || s.key !== home.key) throw new Error(`spawn ${id}: anim "${name}" frame ${f} is ${s ? `in strip "${s.key}"` : 'not in any strip'} but the anim starts in "${home?.key ?? '?'}" (${home?.count ?? 0} frame${home?.count === 1 ? '' : 's'}). Did addStrip get the frame count? Or use { strip: "${home?.key ?? 'name'}", fps }.`);
                }
            }
            out[name] = { ...a, frames };
        }
        return out;
    }
    /** What `h` is playing and whether a one-shot has finished. See `GameBase.anim`. */
    anim(h: Handle): { name: string; done: boolean } | null {
        const a = this.anims.get(h);
        return a ? { name: a.name, done: a.done } : null;
    }
    /** Start the anim `name` on `h` (`hold` plays it once); see the `play` verb. Asks the packs' `onPlay` handlers for a name the object did not declare. */
    play(h: Handle, name: string, hold: boolean): void {
        const defs = this.animDefs.get(h); const def = defs?.[name];
        if (!def) {
            for (const fn of this.playHandlers) if (fn(h, name)) return;
            if (this.dev) throw new Error(`play: ${h.id} has no anim "${name}"`);
            return;
        }
        const cur = this.anims.get(h);
        if (cur && cur.name === name && !cur.done) return;   // already playing: calling play() every step must not restart it
        this.anims.set(h, { def: hold ? { ...def, hold: true } : def, name, t: 0, i: 0, done: false });
        h.frame = def.frames[0] ?? 0;
    }
    private stepAnims(dt: number): void {
        for (const [h, a] of this.anims) {
            if (!h.alive) { this.anims.delete(h); continue; }
            if (a.done || h.frozen) continue;
            a.t += dt;
            const per = 1 / a.def.fps;
            while (a.t >= per) {
                a.t -= per; a.i++;
                if (a.i >= a.def.frames.length) {
                    this.signals.emit('anim.complete', { handle: h, anim: a.name });
                    if (a.def.hold) { a.i = a.def.frames.length - 1; a.done = true; break; }
                    a.i = 0;
                }
                const m = a.def.markers?.[a.i];
                if (m) this.signals.emit('anim.marker', { handle: h, anim: a.name, marker: m });
            }
            h.frame = a.def.frames[a.i] ?? 0;
        }
    }

    // ---- the canonical frame ---------------------------------------------------
    /** A held clock ignores the tick source: only `advance` runs frames then. */
    private opts_tick(now: Seconds): void { if (!this.clock.held) this.runFrame(now); }
    /** The `now` of the last frame run: where a held game's own time carries on from. */
    private lastNow = 0;
    private advancing = false;
    /** One tick: advance the clock, run the fixed steps, then render. `frame` is game code's per-frame hook. */
    runFrame(now: Seconds): void {
        if (this.destroyed) return;
        this.lastNow = now;
        this.workers.flush();
        const steps = this.clock.advance(now);
        this.input.poll(now);
        this.input.tickGrace(this.clock.dt);   // real time, so a paused game does not sit in grace for ever
        this.input.suspendWorld(this.clock.paused);
        this.hooks.emit('frame.start', { dt: this.clock.dt });
        const dt = this.clock.step;
        for (let i = 0; i < steps; i++) {
            this.input.beginStep(i === 0);
            // Signals emitted during the previous step become readable now. Delivered per STEP,
            // not per frame: at 120 Hz display / 60 Hz sim every other frame has no step, and a
            // batch delivered on a step-less frame would be swapped away before anything read it.
            this.signals.deliver();
            this.roster.rollPrev();
            this.camera.rollPrev();
            this.hooks.emit('frame.simulate', { step: dt });
            // a step may change scene; steps that change removed mid-loop (the old scene's) must not run against dead objects
            for (const s of this.orderedSteps()) { if (s.removed || (s.scope && this.scenes.isSuspended(s.scope))) continue; s.step(dt); }
            for (const w of this.worlds) w.afterStep?.(dt);
            this.stepAnims(dt);
            this.scheduler.tick(dt);
            this.clock.stepped();
            this.flushRoster();
        }
        this.input.endFrame(steps);
        this.camera.resolve(this.clock.alpha);
        this.hooks.emit('frame.render', { alpha: this.clock.alpha });
        const layers: InstanceTable[] = [];
        for (const w of this.worlds) { w.resolveDepth(); for (const t of w.tables(this.clock.alpha)) layers.push(t); }
        const ctx = { alpha: this.clock.alpha, layers, backend: this.backend };
        for (const p of this.orderedPasses()) p.run(ctx);
        this.hooks.emit('frame.end', undefined);
    }
    /** See `GameBase.advance`. */
    async advance(seconds: Seconds, opts: AdvanceOptions = {}): Promise<Advanced> {
        if (this.advancing) throw new Error('advance: already advancing; await the first call before the next');
        if (!this.isRunning) throw new Error('advance: the game is not running (await game.start() first)');
        if (!(seconds >= 0)) throw new Error(`advance: seconds must be 0 or more, not ${seconds}`);
        const fps = opts.fps ?? 10;
        if (!(fps > 0)) throw new Error(`advance: fps must be more than 0, not ${fps}`);
        const step = this.clock.step, total = Math.round(seconds / step), perFrame = Math.max(1, Math.round(1 / fps / step));
        const frame0 = this.clock.frame, wasHeld = this.clock.held;
        this.clock.hold();
        this.advancing = true;
        let frames = 0, waited = 0, left = total, owed = 0;
        try {
            // Whole steps, counted here: 2 s is 120 steps at 60 Hz, never 119 for a rounding error. No time at all
            // still draws one frame, so what input or code changed since the last one is on screen.
            do {
                // Files in flight hold game time still, as if the network were instant (up to 30 s in all).
                if (opts.loads !== 'run') for (let t = wallNow(); !this.assets.loaded && waited < 30;) { await sleep(10); const n = wallNow(); waited += n - t; t = n; }
                if (this.destroyed) break;
                // `left` is seconds a player would wait, in steps; slow motion (`timeScale`) runs fewer of them.
                const wall = Math.min(perFrame, left); left -= wall;
                owed += wall * this.clock.timeScale; const n = Math.floor(owed + 1e-6); owed -= n;
                this.clock.queue(n, this.lastNow);
                this.runFrame(this.lastNow + wall * step); frames++;
                await turn();   // the page breathes between frames: events, promises and loads keep up
            } while (left > 0);
        } finally {
            this.advancing = false;
            if (!wasHeld) this.clock.release();
        }
        return { frames, steps: this.clock.frame - frame0, time: this.clock.time, waited: Math.round(waited * 100) / 100, scene: this.scenes.current };
    }
    /** See `GameBase.inspect`. */
    readonly inspect: InspectFn = Object.assign((target?: InspectTarget): Inspection => this.inspectNow(target), { state: (read: (() => unknown) | null): void => { this.stateReader = read; } });
    private inspectNow(target?: InspectTarget): Inspection {
        const names = new Map<number, string>(); for (const [n, i] of this.sceneIndices) names.set(i, n);
        return inspect({ clock: this.clock, roster: this.roster, assets: this.assets, input: this.input, scenes: this.scenes, camera: this.camera, registry: this.registry, screen: this.opts, sceneName: i => names.get(i) ?? '', anim: h => this.anim(h), ready: this.isReady, state: this.stateReader }, target);
    }
    private flushRoster(): void {
        for (const h of this.roster.drainSpawned()) { this.hooks.emit('scene.spawn', { handle: h }); this.signals.emit('spawn', { handle: h }); }
        for (const h of this.roster.drainKilled()) { this.hooks.emit('scene.kill', { handle: h }); this.signals.emit('kill', { handle: h }); this.anims.delete(h); this.animDefs.delete(h); }
    }

    // ---- lifecycle -------------------------------------------------------------
    /** The tick source. Headless harnesses drive it by hand. */
    readonly tickSource: TickSource;
    /**
     * The definitions registry (`Kernel.registry`). Two packs registering one name while they compose throws; after
     * that the last definition wins, and an identical one changes nothing. At most 240 `deform` definitions, the
     * indices the deform column has room for.
     */
    readonly registry = new KernelRegistry();
    /** The composed game (every pack's key), set by the builder: what `window.game` is. */
    host: unknown = null;
    private playingFired = false;
    /**
     * THE HOST CONTRACT. The page that embeds a game cannot reach into it; the game announces itself:
     * `window.game` is the composed game from `createGame` on, while it still loads (the page's controls call
     * `game.commands.pause()`, tooling reads it; `game.isReady` says whether it can be driven yet),
     * `window.PhaserGameReady()` fires once at the ready moment (`game.ready`), `window.PhaserGamePlaying()`
     * once when a scene named `play` first enters — the moment to screenshot the game in motion rather than its title.
     * A throwing callback is logged and never breaks the boot.
     */
    private hostCall(name: 'PhaserGameReady' | 'PhaserGamePlaying'): void {
        if (typeof window === 'undefined') return;
        const cb = (window as unknown as Record<string, unknown>)[name];
        if (typeof cb === 'function') { try { (cb as () => void)(); } catch (err) { console.error(`window.${name}() threw:`, err); } }
    }
    start(): Promise<void> {
        if (this.starting) return this.starting;
        const pending = this.startOnce(); this.starting = pending;
        void pending.then(() => { this.starting = null; }, () => { this.starting = null; });
        return pending;
    }
    private async startOnce(): Promise<void> {
        if (this.destroyed || this.isRunning) return;
        this.isRunning = true;
        this.clock.resetWallTime();
        if (typeof window !== 'undefined') (window as unknown as { game: unknown }).game = this.host ?? this;
        if (!this.booted) {
        if (!this.bootPrepared) {
        this.commands.setClaimer('kernel');
        this.commands.cssFullscreen = () => this.cssFullscreen;
        // fullscreen is the kernel's: it owns the canvas. Toggle when `on` is omitted.
        //
        // iOS has no Element.requestFullscreen at all, so the native path is not "try and fail" — it is
        // absent, and a game with a fullscreen button would simply have a dead button on every iPhone. The
        // fallback promotes the canvas to a fixed full-viewport layer over the page instead. `dvw`/`dvh`
        // track the iOS URL bar as it hides and shows; `vw`/`vh` are the fallback for browsers without them.
        this.commands.claim('fullscreen', async (on?: boolean) => {
            if (typeof document === 'undefined' || !this.surface) return;
            const el = this.surface.canvas as HTMLCanvasElement & { requestFullscreen?: () => Promise<void> };
            const nativeEl = el.parentElement ?? el; // Include engine-owned accessible controls in the fullscreen subtree.
            const native = typeof nativeEl.requestFullscreen === 'function' && (document.fullscreenEnabled ?? true);
            const want = on ?? !this.commands.isFullscreen;
            if (native) {
                try { if (want && !document.fullscreenElement) await nativeEl.requestFullscreen(); else if (!want && document.fullscreenElement) await document.exitFullscreen?.(); } catch (e) { console.error('fullscreen:', e); }
                this.resize();
                return;
            }
            if (want === this.cssFullscreen) return;
            if (want) { this.cssFsSaved = el.style.cssText; el.style.cssText = 'position:fixed;inset:0;margin:0;display:block;z-index:2147483647;width:100vw;height:100vh;width:100dvw;height:100dvh'; }
            else { el.style.cssText = this.cssFsSaved ?? ''; this.cssFsSaved = null; }
            this.cssFullscreen = want;
            this.resize();
        });
        this.hooks.on('scene.enter', e => {
            if (!this.playingFired && e.scene === 'play') { this.playingFired = true; this.hostCall('PhaserGamePlaying'); }
        });
        const gate = this.hooks.on('frame.end', () => { if (this.checkReady()) gate.cancel(); });
        this.bootPrepared = true;
        }
        try {
            await this.hooks.emitAsync('boot.domReady', undefined);
            if (this.destroyed || !this.isRunning) return;
            if (!this.surface) this.makeSurface();
            await this.hooks.emitAsync('boot.surfaceCreated', undefined);
            if (this.destroyed || !this.isRunning) return;
            await this.hooks.emitAsync('boot.deviceReady', undefined);
            if (this.destroyed || !this.isRunning) return;
        } catch (error) { this.isRunning = false; throw error; }
        this.booted = true;
        }
        if (this.canvas) this.input.attachDom(this.canvas, (cx, cy) => this.toLogical(cx, cy));
        if (typeof document !== 'undefined') this.cheats.attach(this.canvas?.parentElement ?? document.body);
        if (typeof document !== 'undefined') {
            const visibility = () => { if (document.hidden) this.input.cancelHeld(); if (this.opts.backgroundPolicy === 'pause') this.clock.setBackgroundPaused(document.hidden); this.hooks.emit(document.hidden ? 'app.hidden' : 'app.shown', undefined); };
            const focus = () => this.hooks.emit('app.focus', undefined);
            const blur = () => { this.input.cancelHeld(); this.hooks.emit('app.blur', undefined); };
            const resize = () => this.resize();
            document.addEventListener('visibilitychange', visibility);
            visibility();
            window.addEventListener('focus', focus); window.addEventListener('blur', blur); window.addEventListener('resize', resize);
            window.visualViewport?.addEventListener('resize', resize); window.visualViewport?.addEventListener('scroll', resize);
            document.addEventListener('fullscreenchange', resize); window.addEventListener('orientationchange', resize);
            const host = this.canvas?.parentElement ?? document.body;
            let ro: ResizeObserver | null = null;
            if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(resize); ro.observe(host); }
            let dprMql: MediaQueryList | null = null;
            let onDpr: (() => void) | null = null;
            const armDpr = (): void => {
                if (typeof window.matchMedia !== 'function') return;
                const dpr = window.devicePixelRatio || 1;
                dprMql = window.matchMedia(`(resolution: ${dpr}dppx)`);
                onDpr = () => { dprMql?.removeEventListener('change', onDpr!); dprMql = null; onDpr = null; resize(); armDpr(); };
                dprMql.addEventListener('change', onDpr, { once: true });
            };
            armDpr();
            this.removeHostListeners = () => {
                this.clock.setBackgroundPaused(false);
                document.removeEventListener('visibilitychange', visibility);
                window.removeEventListener('focus', focus); window.removeEventListener('blur', blur); window.removeEventListener('resize', resize);
                window.visualViewport?.removeEventListener('resize', resize); window.visualViewport?.removeEventListener('scroll', resize);
                document.removeEventListener('fullscreenchange', resize); window.removeEventListener('orientationchange', resize);
                ro?.disconnect(); ro = null;
                if (dprMql && onDpr) dprMql.removeEventListener('change', onDpr);
                dprMql = null; onDpr = null;
            };
        }
        this.tickSource.start(this.tick);
    }
    /** See `GameBase.running`. */
    get running(): boolean { return this.isRunning; }
    /** See `GameBase.stop`. */
    stop(): void {
        if (!this.isRunning) return; this.isRunning = false;
        const errors: unknown[] = [], attempt = (fn: () => void) => { try { fn(); } catch (error) { errors.push(error); } };
        attempt(() => this.tickSource.stop()); attempt(() => this.input.detach()); attempt(() => this.cheats.detach());
        const remove = this.removeHostListeners; this.removeHostListeners = null;
        if (remove) attempt(remove);
        attempt(() => this.hooks.emitSettled('app.shutdown', undefined));
        if (errors.length) throw new AggregateError(errors, 'game stop: cleanup failed');
    }

    /** True once `destroy()` has run. Everything after that is a no-op rather than a half-live game. */
    destroyed = false;
    /** See `GameBase.destroy`. */
    destroy(): void {
        if (this.destroyed) return;
        this.destroyed = true;
        const errors: unknown[] = [], attempt = (fn: () => void) => { try { fn(); } catch (error) { errors.push(error); } };
        attempt(() => this.stop());
        // Packs first, while the roster and surface still exist. Teardown is best effort;
        // all errors are reported together only after the game is fully inert.
        attempt(() => this.workers.destroy()); attempt(() => this.scenes.clear());
        for (const scope of [...this.owned.keys()]) attempt(() => this.disposeScene(scope));
        for (const { pack } of [...this.packs].reverse()) if (pack.detach) attempt(() => pack.detach!());
        attempt(() => this.hooks.emitSettled('app.dispose', undefined));
        attempt(() => this.assets.dispose());   // after app.dispose: the backends free their GPU copies first, then the bitmaps go
        attempt(() => { this.roster.killAll(); this.flushRoster(); });
        this.steps = []; this.passes = []; this.stepOrder = this.passOrder = null;
        for (const hook of this.frameHooks) attempt(hook.cancel); this.frameHooks = [];
        const c = this.surface?.canvas as HTMLCanvasElement | undefined;
        if (c && typeof HTMLCanvasElement !== 'undefined' && c instanceof HTMLCanvasElement) attempt(() => c.remove());
        this.surface = null; this.canvas = null;
        this.safeProbe?.remove(); this.safeProbe = null;
        if (typeof window !== 'undefined' && (window as unknown as { game?: unknown }).game === (this.host ?? this)) delete (window as unknown as { game?: unknown }).game;
        if (errors.length) throw new AggregateError(errors, 'game destroy: cleanup failed');
    }

    /** Resolve the screen policy into a surface. Game code never sees this. */
    private makeSurface(): void {
        const o = this.opts;
        const safe = { top: 0, right: 0, bottom: 0, left: 0 };
        // The clear colour is resolved ONCE, here, so a backend never parses a hex string per frame.
        const bg = o.background ?? '#14171c';
        const hx = bg.replace('#', '').padEnd(8, 'f');
        const n = parseInt(hx.slice(0, 8), 16) >>> 0;
        const clear = { r: ((n >>> 24) & 255) / 255, g: ((n >>> 16) & 255) / 255, b: ((n >>> 8) & 255) / 255, a: (n & 255) / 255 };
        if (typeof document === 'undefined') {
            const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(o.width, o.height) : ({ width: o.width, height: o.height } as unknown as OffscreenCanvas);
            this.surface = { replaceCanvas: c => this.replaceCanvas(c), canvas, width: o.width, height: o.height, dpr: 1, offsetX: 0, offsetY: 0, safe, clear };
            return;
        }
        const canvas = document.createElement('canvas');
        canvas.style.display = 'block';
        (o.mount ?? document.getElementById('game') ?? document.body).appendChild(canvas);
        this.canvas = canvas;
        this.surface = { replaceCanvas: c => this.replaceCanvas(c), canvas, width: o.width, height: o.height, dpr: 1, offsetX: 0, offsetY: 0, safe, clear };
        this.resize();
    }
    private replaceCanvas(canvas: HTMLCanvasElement): void {
        if (!this.surface || !this.canvas) throw new Error('surface: no browser canvas to replace');
        const previous = this.canvas;
        canvas.style.cssText = previous.style.cssText;
        canvas.width = previous.width; canvas.height = previous.height;
        previous.replaceWith(canvas);
        this.canvas = canvas; this.surface.canvas = canvas;
    }
    private toLogical(cx: number, cy: number): { x: number; y: number } {
        const s = this.surface!; const scale = s.width / (this.canvas!.clientWidth || s.width);
        return { x: cx * scale, y: cy * scale };
    }
    /**
     * Fit the canvas to its host by the policy's `fit`: size the canvas element and its backing store, write the
     * logical size, `cssScale` and safe insets back to the policy, and emit `app.resize` when any of them changed.
     * Called on every window, viewport, host, fullscreen and device-pixel-ratio change.
     */
    resize(): void {
        const c = this.canvas, s = this.surface; if (!c || !s) return;
        const o = this.opts;
        const old = { width: s.width, height: s.height, dpr: s.dpr, cssScale: o.cssScale };
        const host = c.parentElement ?? document.body;
        const hw = host.clientWidth || o.width, hh = host.clientHeight || o.height;
        const dpr = Math.min(window.devicePixelRatio || 1, o.dprCap ?? 2);
        let cssW = o.width, cssH = o.height;
        if (o.fit === 'letterbox') { const k = Math.min(hw / o.width, hh / o.height); cssW = Math.floor(o.width * k); cssH = Math.floor(o.height * k); }
        else if (o.fit === 'fill' || o.fit === 'height') { cssW = hw; cssH = hh; }
        c.style.width = `${cssW}px`; c.style.height = `${cssH}px`;
        const backingW = Math.round(cssW * dpr), backingH = Math.round(cssH * dpr);
        if (c.width !== backingW) c.width = backingW;
        if (c.height !== backingH) c.height = backingH;
        // A fit that CHANGES the logical size has to write it back to the policy, not only to the surface:
        // `k.screen` IS the policy object, so a world reading `screen.width` — which is how `world.view`
        // and every `vw`/`vh` is derived — would otherwise go on seeing the size the manifest was authored
        // at and lay everything out for a window that is not there.
        if (o.fit === 'fill') { s.width = o.width = Math.round(cssW); s.height = o.height = Math.round(cssH); }
        // 'height' keeps the authored logical HEIGHT and takes the width from the host's aspect, so the
        // scale is fixed and a wider window simply sees more world. Height first, then width from it —
        // the other way round makes the scale depend on the width, which is the thing being held steady.
        else if (o.fit === 'height') { s.height = o.height; s.width = o.width = Math.max(1, Math.round(o.height * (cssW / Math.max(1, cssH)))); }
        s.dpr = dpr;
        // How big a logical pixel actually IS on the display. Written back to the policy for the same reason
        // the size is: it is the only handle game code has on a real size, and `10 / cssScale` is how a HUD
        // asks for ten real pixels rather than ten of whatever the fit made a pixel.
        o.cssScale = cssW / Math.max(1, s.width);
        const previousSafe = JSON.stringify(s.safe);
        if (typeof getComputedStyle === 'function') {
            if (!this.safeProbe) { this.safeProbe = document.createElement('div'); this.safeProbe.setAttribute('aria-hidden', 'true'); this.safeProbe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'; document.body.appendChild(this.safeProbe); }
            const style = getComputedStyle(this.safeProbe), vv = window.visualViewport;
            Object.assign(s.safe, safeInsets(c.getBoundingClientRect(), { left: vv?.offsetLeft ?? 0, top: vv?.offsetTop ?? 0, width: vv?.width ?? window.innerWidth, height: vv?.height ?? window.innerHeight }, { top: parseFloat(style.paddingTop) || 0, right: parseFloat(style.paddingRight) || 0, bottom: parseFloat(style.paddingBottom) || 0, left: parseFloat(style.paddingLeft) || 0 }, s));
            o.safe = s.safe;
        }
        if (old.width !== s.width || old.height !== s.height || old.dpr !== dpr || old.cssScale !== o.cssScale || previousSafe !== JSON.stringify(s.safe))
            this.hooks.emit('app.resize', { width: s.width, height: s.height, dpr });
    }
}

/** The `Composed` builder: each `use` attaches a pack and defines its API's keys on the facade, read-only. */
class Builder<G extends GameBase, T extends object, D extends object = {}, P extends object = {}> implements Composed<G, T, D, P> {
    constructor(readonly g: Game, readonly facade: G) { g.host = facade; }
    use<Api extends object, BT extends object, BD extends object, BP extends object>(pack: Pack<Api, BT, BD, BP>): Composed<Omit<G, 'spawn'> & Api & { spawn<S extends Record<string, unknown> = Record<string, never>>(spec: import('./pack.js').SpawnSpecOf<P & BP> & { data?: S }): Omit<Handle, 'data'> & D & BD & { data: S } }, T & BT, D & BD, P & BP> {
        const api = this.g.attach(pack as unknown as Pack<object, object>) as Api;
        for (const [k, v] of Object.entries(api)) {
            // A pack may configure and re-export a shared service already installed by a backend.
            // Different instances still collide; neither pack can overwrite the other's API.
            if (v !== null && (typeof v === 'object' || typeof v === 'function') && k in (this.facade as object) && (this.facade as Record<string, unknown>)[k] === v) continue;
            if (k in (this.facade as object)) throw new Error(`compose: "${pack.id}" exposes key "${k}", already taken`);
            Object.defineProperty(this.facade, k, { value: v, enumerable: true, writable: false });
        }
        return this as unknown as Composed<Omit<G, 'spawn'> & Api & { spawn<S extends Record<string, unknown> = Record<string, never>>(spec: import('./pack.js').SpawnSpecOf<P & BP> & { data?: S }): Omit<Handle, 'data'> & D & BD & { data: S } }, T & BT, D & BD, P & BP>;
    }
    get game(): G { return this.facade; }
    get signals(): never { return this.g.signals as never; }
}

/** The `game` before any pack: the kernel's public face, `spawn`, and `kernel`, the raw service bridge for UI and debugging tools. */
export type GameFacade = GameBase & { spawn: Game['spawn']; kernel: Game };

/**
 * Settle the LOGICAL size before anything can read it.
 *
 * `fit: 'height'` and `'fill'` take their size from the host, and packs attach during `.use()` — long
 * before `start()` builds the canvas and resizes. A pack that reads `screen.width` at attach (a 2D
 * camera centres itself on it) would otherwise be sized for the width the manifest happened to be
 * authored at, and every layout derived from it lands off-centre on a window of any other shape.
 *
 * So measure the host here, at compose time. `resize()` keeps it current from then on, and never touches
 * the camera again — after boot the camera belongs to the game.
 */
function sizeToHost(o: GameOptions): void {
    if (typeof document === 'undefined' || (o.fit !== 'height' && o.fit !== 'fill')) return;
    const host = o.mount ?? document.getElementById('game') ?? document.body;
    const hw = host.clientWidth, hh = host.clientHeight;
    if (!hw || !hh) return;                                   // no layout yet: `resize()` will do it
    if (o.fit === 'fill') { o.width = Math.round(hw); o.height = Math.round(hh); }
    else o.width = Math.max(1, Math.round(o.height * (hw / hh)));
}

/** Real seconds, for waiting on loads; never a simulation input. */
const wallNow = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
const sleep = (ms: number): Promise<void> => new Promise(ok => setTimeout(ok, ms));
/** One turn of the event loop, without a timer's 4 ms clamp. */
const turn = (): Promise<void> => typeof MessageChannel === 'undefined' ? new Promise(ok => setTimeout(ok, 0)) : new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); });

/**
 * Make a game and return its builder: compose packs with `.use()`, in order, then take `.game`. A bake writes this
 * call into `engine.ts` from the manifest, so game code imports the composed `game` rather than calling it. Nothing
 * boots until `game.start()`. In a browser `window.game` is the game from here on.
 */
export function createGame(opts: GameOptions): Composed<GameFacade, KernelTopics> {
    sizeToHost(opts);
    const g = new Game(opts);
    const facade = {
        anim: (h: Handle) => g.anim(h),
        clock: g.clock, roster: g.roster, scenes: g.scenes, camera: g.camera, rng: g.rng, commands: g.commands, cheats: g.cheats, assets: g.assets,
        after: g.after, every: g.every,
        step: (name: string, fn: (dt: number) => void, order?: { before?: string; after?: string }) => g.step(name, fn, order),
        frame: (name: string, fn: (alpha: number) => void) => g.frame(name, fn),
        start: () => g.start(), stop: () => g.stop(), destroy: () => g.destroy(),
        advance: (seconds: Seconds, opts?: AdvanceOptions) => g.advance(seconds, opts),
        inspect: g.inspect,
        input: g.input.gameplay,
        paint: (key: string, w: number, h: number, draw: (ctx: import('./assets.js').PaintContext, frame: number) => void, opts?: { frames?: number; res?: number }) => g.assets.paint(key, w, h, draw, opts),
        pixels: (key: string, rows: ReadonlyArray<string>, palette: Readonly<Record<string, string>>, scale?: number) => g.assets.pixels(key, rows, palette, scale),
        ready: g.ready,
        get isReady() { return g.isReady; },
        get running() { return g.running; },
        spawn: <S extends Record<string, unknown> = Record<string, never>>(spec: Omit<SpawnSpec, 'data'> & { anims?: Record<string, AnimDef>; play?: string; data?: S }) => g.spawn<S>(spec),
        kernel: g,
    };
    const built = new Builder<GameFacade, KernelTopics>(g, facade);
    // The host sees the game from here, while it still loads: a page's pause or mute is never dropped for arriving
    // early, and `game.isReady` tells it when the game can be driven.
    if (typeof window !== 'undefined') (window as unknown as { game: unknown }).game = facade;
    return built;
}
export { KernelHandle };
