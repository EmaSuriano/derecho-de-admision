// The worker half of `bake smoke`: one built game.js, run headless and played like a careless player.
// It runs in a worker thread so its shims (window, fetch, localStorage, a canvas that draws nothing) never
// reach the bakery, and so a game caught in an endless loop can be terminated from outside.
//
// What it stands in for, and why:
// - `window` is the global object, with a `game` setter: the kernel sets `window.game` in `createGame`, the
//   earliest moment the scenes and the input can be watched. The run itself begins once the game is running.
// - No `document`, no `requestAnimationFrame` at load: the kernel then chooses its ManualTicker, and the
//   runner drives it. Every pack already has a headless path for "no document".
// - `fetch` never reaches the network for pictures, sound or video: they resolve blank, as the kernel does
//   headless. Files of the build are served from the build folder; the UI fonts and the text shaper from the
//   repository; any other remote file (a custom font, JSON) is downloaded once into a cache.
// - Async work (fetches, file reads, Wasm compiles) is waited for before the next frame, so loading takes no
//   simulated time and a run does not depend on how fast the machine is.
// - `setTimeout`, `setInterval`, `performance.now()` and `Date.now()` run on simulated time, so a game that waits
//   two seconds with a timer waits two simulated seconds, not two real ones (a whole run takes well under one).
import { parentPort, workerData } from 'node:worker_threads';
import { createRequire, syncBuiltinESMExports } from 'node:module';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, relative, resolve, sep, isAbsolute } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inspect } from 'node:util';

/** What the bakery hands the worker. */
export interface RunnerInput {
    /** The built game.js. */ gameFile: string;
    /** The folder it was built into: relative URLs resolve here. */ outDir: string;
    /** The repository root: the UI fonts and the text shaper come from here. */ root: string;
    /** Where downloaded files are kept between runs. */ cacheDir: string;
    /** Simulated seconds to play. */ seconds: number;
    /** Seeds the player's taps and keys. */ seed: number;
    /** The manifest's logical screen, until the game says otherwise. */ width: number;
    /** The manifest's logical screen height. */ height: number;
}

/** One distinct error, as the worker saw it: positions are still the bundle's. */
export interface RawError {
    /** First line of the message, with the error's name. */ message: string;
    /** Where it came from: a frame, the boot, the player's input, a promise, a timer, console.error. */ source: string;
    /** The stack, positions in game.js. */ stack: string;
    /** How many times. */ count: number;
    /** Simulated seconds when it was first seen. */ at: number;
}

/** What the worker sends back, in progress and at the end. */
export interface RunnerResult {
    /** Frames ticked after the game existed. */ ticks: number;
    /** Fixed steps the game ran (its clock's frame count). */ steps: number;
    /** Simulated seconds reached. */ time: number;
    /** Scenes in the order first entered, with when and how many times. */ scenes: { name: string; at: number; entries: number }[];
    /** The scene stack at the end. */ stack: string[];
    /** Whether the first scene was ever exited. */ leftFirst: boolean;
    /** Whether the game reached `game.start()`. */ started: boolean;
    /** Simulated seconds when the game became ready (`game.ready`); null if it never did. */ readyAt: number | null;
    /** Whether the engine has a ready moment at all (an older one does not). */ knowsReady: boolean;
    /** What still kept it from being ready at the end, in words; empty once it was. */ notReady: string[];
    /** Whether main.ts finished (its top-level awaits all resolved). */ mainDone: boolean;
    /** Distinct errors. */ errors: RawError[];
    /** Every error, repeats included. */ errorTotal: number;
    /** When a frame first threw: a browser's frame loop stops there. */ frameThrewAt: number | null;
    /** Loads that failed, by key. */ assetFailures: { key: string; error: string }[];
    /** Keys asked of `assets.get`/`frames`/`strip` that were never loaded. */ missingKeys: string[];
    /** Files the game asked for that are not in the build (not listed in manifest.assets). */ notInBuild: string[];
    /** Live objects at the end, per layer. */ objects: Record<string, number>;
    /** What the player did. */ input: { taps: number; widgetTaps: number; swipes: number; keys: number };
    /** Remote files downloaded or served from the cache, and ones that could not be. */ downloads: { url: string; from: 'network' | 'cache' | 'failed' }[];
}

// ---- the game, as far as the runner touches it (duck-typed: packs change, the runner must not break) ----
interface Hooks { on(name: string, fn: (payload: { scene?: string }) => void): unknown }
interface Input {
    injectPointer(e: { id: number; x: number; y: number; type: 'down' | 'up' | 'move'; button?: number; kind?: 'mouse' | 'touch' }): void;
    injectKey(code: string, type: 'down' | 'up'): unknown;
}
interface Kernel { hooks?: Hooks; input?: Input; tickSource?: { tick?(dt: number): void }; surface?: { width?: number; height?: number } | null }
interface GameLike {
    kernel?: Kernel & { notReadyBecause?: string[] };
    running?: boolean;
    isReady?: boolean;
    clock?: { frame?: number };
    scenes?: { stack?: string[]; current?: string };
    roster?: { all?(): Iterable<{ layer?: unknown }> };
    assets?: Record<string, unknown> & { failures?: unknown; has?(key: string): boolean };
    ui?: { widgets?: ReadonlyArray<{ alive?: boolean; ui?: { kind?: string; hidden?: boolean; disabled?: boolean; rect?: { x: number; y: number; w: number; h: number } } }> };
}

const input = workerData as RunnerInput;
const G = globalThis as unknown as Record<string, unknown>;
const noop = (): void => {};
const DT = 1 / 60;
Error.stackTraceLimit = 50;

// ---- results -------------------------------------------------------------------------------------------------
let game = null as GameLike | null;   // set from the `window.game` setter, which control flow cannot see
let ticks = 0, time = 0, mainDone = false, leftFirst = false, frameThrewAt: number | null = null, errorTotal = 0, hooked = false, started = false, readyAt: number | null = null;
const scenes: RunnerResult['scenes'] = [];
const errors = new Map<string, RawError>();
const assetFailures = new Map<string, string>();
const missingKeys = new Set<string>();
const notInBuild = new Set<string>();
const downloads = new Map<string, RunnerResult['downloads'][number]['from']>();
const counts = { taps: 0, widgetTaps: 0, swipes: 0, keys: 0 };

const firstLine = (s: string): string => (s.split('\n').find(l => l.trim()) ?? s).trim().slice(0, 300);
const describe = (v: unknown): string => {
    if (v instanceof AggregateError && v.errors.length) return `${v.message}: ${describe(v.errors[0])}${v.errors.length > 1 ? ` (+${v.errors.length - 1} more)` : ''}`;
    if (v instanceof Error) return `${v.name}: ${v.message}`;
    if (typeof v === 'string') return v;
    return inspect(v, { depth: 2, breakLength: Infinity, maxStringLength: 200, maxArrayLength: 8 });
};
/** The stack that best says where: an aggregate's first cause rather than the kernel that collected it. */
const stackOf = (v: unknown): string | null => {
    if (v instanceof AggregateError && v.errors.length) return stackOf(v.errors[0]);
    return v instanceof Error && typeof v.stack === 'string' ? v.stack : null;
};
const topFrame = (stack: string): string => stack.split('\n').find(l => /^\s+at /.test(l))?.trim() ?? '';
function record(source: string, value: unknown, args?: unknown[]): void {
    errorTotal++;
    const message = firstLine(args ? args.map(describe).join(' ') : describe(value));
    const stack = stackOf(args ? args.find(a => a instanceof Error) : value) ?? new Error().stack ?? '';
    // Repeats are one entry: digits vary (a position, a count), the place does not.
    const key = message.replace(/\d+(\.\d+)?/g, '#') + '|' + (args ? '' : topFrame(stack));
    const seen = errors.get(key);
    if (seen) { seen.count++; return; }
    if (errors.size >= 200) return;
    errors.set(key, { message, source, stack, count: 1, at: time });
    const missing = /assets: (?:nothing loaded as|no strip) "([^"]+)"/.exec(message);
    if (missing && !/FAILED to load/.test(message)) missingKeys.add(missing[1]!);
}

/** The results so far. Objects are counted only at the end: a progress report is sent every few frames. */
const snapshot = (end: boolean): RunnerResult => {
    const objects: Record<string, number> = {};
    if (end) try { for (const h of game?.roster?.all?.() ?? []) { const layer = String(h.layer ?? '?'); objects[layer] = (objects[layer] ?? 0) + 1; } } catch { /* a roster mid-change */ }
    const failures = game?.assets?.failures;
    if (failures instanceof Map) for (const [key, why] of failures) if (!assetFailures.has(String(key))) assetFailures.set(String(key), String(why));
    return {
        ticks, steps: Number(game?.clock?.frame ?? 0), time, scenes: scenes.map(s => ({ ...s })), stack: [...(game?.scenes?.stack ?? [])],
        leftFirst, started, mainDone, errors: [...errors.values()].map(e => ({ ...e })), errorTotal, frameThrewAt,
        readyAt, knowsReady: typeof game?.isReady === 'boolean', notReady: game?.isReady === false ? [...(game.kernel?.notReadyBecause ?? [])] : [],
        assetFailures: [...assetFailures].map(([key, error]) => ({ key, error })), missingKeys: [...missingKeys], notInBuild: [...notInBuild],
        objects, input: { ...counts }, downloads: [...downloads].map(([url, from]) => ({ url, from })),
    };
};
const post = (type: 'progress' | 'done'): void => parentPort?.postMessage({ type, result: snapshot(type === 'done') });

// ---- console and stray failures ------------------------------------------------------------------------------
console.error = (...args: unknown[]): void => record('console.error', null, args);
console.warn = (...args: unknown[]): void => {
    // The kernel names each failed load once, here.
    const m = /^assets: "([^"]+)" failed to load from .*? — (.*)$/.exec(args.map(describe).join(' '));
    if (m) assetFailures.set(m[1]!, m[2]!);
};
console.log = console.info = console.debug = console.trace = noop;
process.on('unhandledRejection', reason => record('promise', reason));
process.on('uncaughtException', error => record('uncaught', error));
process.removeAllListeners('warning'); process.on('warning', noop);

// ---- async work the next frame waits for -----------------------------------------------------------------
const inflight = new Set<Promise<unknown>>();
function track<T>(p: Promise<T>): Promise<T> { inflight.add(p); const done = (): void => { inflight.delete(p); }; p.then(done, done); return p; }
const realSetTimeout = setTimeout, realClearTimeout = clearTimeout, realNow = Date.now.bind(Date);
const turn = (): Promise<void> => new Promise(r => setImmediate(r));
/** Let promises run, and wait for any file, fetch or Wasm compile in flight (up to 20s) before the next frame. */
async function settle(): Promise<void> {
    await turn();
    const until = realNow() + 20_000;
    while (inflight.size && realNow() < until) {
        let wake: ReturnType<typeof setTimeout> | undefined;
        await Promise.race([...inflight, new Promise(r => { wake = realSetTimeout(r, 250); })]);
        realClearTimeout(wake);
        await turn(); await turn();
    }
}
{
    const wasm = WebAssembly as unknown as Record<string, unknown>;
    for (const name of ['compile', 'instantiate', 'compileStreaming', 'instantiateStreaming']) {
        const original = wasm[name];
        if (typeof original === 'function') wasm[name] = (...a: unknown[]): Promise<unknown> => track(Promise.resolve((original as (...x: unknown[]) => unknown).apply(WebAssembly, a)));
    }
}

// ---- the browser, as little of it as the kernel and packs look for ----------------------------------------
class MemoryStorage {
    private m = new Map<string, string>();
    get length(): number { return this.m.size; }
    key(i: number): string | null { return [...this.m.keys()][i] ?? null; }
    getItem(k: string): string | null { return this.m.get(String(k)) ?? null; }
    setItem(k: string, v: string): void { this.m.set(String(k), String(v)); }
    removeItem(k: string): void { this.m.delete(String(k)); }
    clear(): void { this.m.clear(); }
}
class ImageDataStub {
    readonly data: Uint8ClampedArray; readonly width: number; readonly height: number; readonly colorSpace = 'srgb';
    constructor(a: number | Uint8ClampedArray, b: number, c?: number) {
        if (typeof a === 'number') { this.width = Math.max(1, a | 0); this.height = Math.max(1, b | 0); this.data = new Uint8ClampedArray(this.width * this.height * 4); }
        else { this.data = a; this.width = b; this.height = c ?? Math.floor(a.length / 4 / b); }
    }
}
class Path2DStub { constructor(..._: unknown[]) {} }
for (const m of ['addPath', 'arc', 'arcTo', 'bezierCurveTo', 'closePath', 'ellipse', 'lineTo', 'moveTo', 'quadraticCurveTo', 'rect', 'roundRect']) (Path2DStub.prototype as unknown as Record<string, unknown>)[m] = noop;
/** A 2D context that keeps its state and draws nothing. Any method it does not know is a no-op. */
function context2d(canvas: object): object {
    const state: Record<string, unknown> = { canvas, fillStyle: '#000000', strokeStyle: '#000000', font: '10px sans-serif', globalAlpha: 1, lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', textAlign: 'start', textBaseline: 'alphabetic', globalCompositeOperation: 'source-over', imageSmoothingEnabled: true, filter: 'none', shadowBlur: 0, shadowColor: 'rgba(0, 0, 0, 0)', shadowOffsetX: 0, shadowOffsetY: 0, direction: 'ltr', letterSpacing: '0px' };
    const gradient = (): object => ({ addColorStop: noop });
    const fns: Record<string, unknown> = {
        measureText: (t: unknown) => {
            const size = Number(/(\d+(?:\.\d+)?)px/.exec(String(state.font))?.[1] ?? 10), width = String(t).length * size * 0.55;
            return { width, actualBoundingBoxLeft: 0, actualBoundingBoxRight: width, actualBoundingBoxAscent: size * 0.8, actualBoundingBoxDescent: size * 0.2, fontBoundingBoxAscent: size * 0.8, fontBoundingBoxDescent: size * 0.2 };
        },
        getImageData: (_x: number, _y: number, w: number, h: number) => new ImageDataStub(w, h),
        createImageData: (w: number | { width: number; height: number }, h: number) => typeof w === 'object' ? new ImageDataStub(w.width, w.height) : new ImageDataStub(w, h),
        createLinearGradient: gradient, createRadialGradient: gradient, createConicGradient: gradient, createPattern: () => ({ setTransform: noop }),
        getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, is2D: true, isIdentity: true, inverse() { return this; }, transformPoint: (p: object) => p }),
        getLineDash: () => [], isPointInPath: () => false, isPointInStroke: () => false, getContextAttributes: () => ({ alpha: true }),
    };
    return new Proxy(state, {
        get: (target, p) => typeof p === 'symbol' || p === 'then' ? undefined : p in fns ? fns[p] : p in target ? target[p] : noop,
        set: (target, p, v) => { if (typeof p === 'string') target[p] = v; return true; },
    });
}
class OffscreenCanvasStub {
    width: number; height: number; private ctx: object | null = null;
    constructor(w: number, h: number) { this.width = w; this.height = h; }
    /** 2D only: a WebGL or WebGPU context is null, as on a machine without one. */
    getContext(kind: string): object | null { return kind === '2d' ? (this.ctx ??= context2d(this)) : null; }
    convertToBlob(): Promise<Blob> { return Promise.resolve(new Blob([])); }
    transferToImageBitmap(): object { return { width: this.width, height: this.height, close: noop }; }
    addEventListener(): void {} removeEventListener(): void {}
}

const BASE = 'http://localhost/';
const define = (name: string, value: unknown): void => { Object.defineProperty(globalThis, name, { value, configurable: true, writable: true, enumerable: true }); };
define('window', globalThis);
// Emscripten cores (Box2D, Box3D, nav-mesh) take their Node branch when they see Node, and a portable game.js has
// that branch stubbed out to throw. Electron's renderer marker sends them down the browser branch, as in a browser.
(process as unknown as { type?: string }).type = 'renderer';
define('location', Object.assign(new URL(BASE), { assign: noop, replace: noop, reload: noop }));
define('localStorage', new MemoryStorage());
define('sessionStorage', new MemoryStorage());
define('devicePixelRatio', 1);
define('innerWidth', input.width);
define('innerHeight', input.height);
define('matchMedia', (media: string) => ({ matches: false, media, onchange: null, addEventListener: noop, removeEventListener: noop, addListener: noop, removeListener: noop }));
for (const name of ['addEventListener', 'removeEventListener']) if (typeof G[name] !== 'function') define(name, noop);
if (typeof G.dispatchEvent !== 'function') define('dispatchEvent', () => true);
if (typeof G.OffscreenCanvas === 'undefined') define('OffscreenCanvas', OffscreenCanvasStub);
if (typeof G.ImageData === 'undefined') define('ImageData', ImageDataStub);
if (typeof G.Path2D === 'undefined') define('Path2D', Path2DStub);
// Simulated time for the game's own timers and clocks. The runner keeps the real ones it captured above.
interface Timer { id: number; due: number; every: number | null; fn: unknown; args: unknown[] }
const timers: Timer[] = [];
let timerId = 0;
const perfBase = performance.now(), dateBase = Date.now();
/** What `setTimeout` hands back: its id as a number (`Number(handle)`, `handle > 0`), with the methods Node's own
 *  code calls on a timer (Node's `fetch` unrefs its clock), so a download inside the game still works. */
const handle = (id: number, delay: number): object => {
    const h = {
        ref: () => h, unref: () => h, hasRef: () => false, close: () => { unschedule(id); return h; },
        refresh: () => { const t = timers.find(x => x.id === id); if (t) t.due = time + delay; return h; },
        [Symbol.toPrimitive]: () => id,
    };
    return h;
};
const schedule = (fn: unknown, ms: unknown, args: unknown[], repeat: boolean): object => {
    const delay = Math.max(0, Number(ms) || 0) / 1000;
    timers.push({ id: ++timerId, due: time + delay, every: repeat ? Math.max(delay, 0.001) : null, fn, args });
    return handle(timerId, delay);
};
const unschedule = (id: unknown): void => { const i = timers.findIndex(t => t.id === Number(id)); if (i >= 0) timers.splice(i, 1); };
/** Fire every timer due by now, earliest first; an interval goes back in the queue. */
function fireTimers(): void {
    for (let guard = 0; guard < 10_000; guard++) {
        let next: Timer | undefined;
        for (const t of timers) if (t.due <= time + 1e-9 && (!next || t.due < next.due || (t.due === next.due && t.id < next.id))) next = t;
        if (!next) return;
        if (next.every === null) unschedule(next.id); else next.due += next.every;
        try { if (typeof next.fn === 'function') (next.fn as (...a: unknown[]) => void)(...next.args); } catch (error) { record('timer', error); }
    }
}
define('setTimeout', (fn: unknown, ms?: unknown, ...args: unknown[]) => schedule(fn, ms, args, false));
define('setInterval', (fn: unknown, ms?: unknown, ...args: unknown[]) => schedule(fn, ms, args, true));
define('clearTimeout', unschedule);
define('clearInterval', unschedule);
performance.now = (): number => perfBase + time * 1000;
Date.now = (): number => Math.floor(dateBase + time * 1000);
Object.defineProperty(globalThis, 'game', { configurable: true, enumerable: true, get: () => game, set: (g: GameLike) => { if (g && g !== game) watch(g); } });

// ---- files and fetches -----------------------------------------------------------------------------------
const MEDIA = /\.(png|jpe?g|gif|webp|avif|bmp|svg|ico|ktx2?|basis|mp3|ogg|oga|wav|m4a|aac|opus|flac|weba|webm|mp4|m4v|mov)$/i;
const MIME: Record<string, string> = { json: 'application/json', wasm: 'application/wasm', glb: 'model/gltf-binary', txt: 'text/plain', xml: 'application/xml', js: 'text/javascript' };
const inside = (base: string, file: string): boolean => { const r = relative(base, file); return !r.startsWith('..') && !isAbsolute(r); };
const reply = (bytes: Uint8Array | null, file: string, status = 200): Response =>
    new Response(bytes && status === 200 ? new Uint8Array(bytes) : null, { status, headers: { 'content-type': MIME[file.split('.').pop()?.toLowerCase() ?? ''] ?? 'application/octet-stream' } });
const realFetch = globalThis.fetch.bind(globalThis);
/** A path on this "server": the build first, then the dev server's shared files (the shaper Wasm, the example assets). */
function local(path: string): Response {
    const candidates = [join(input.outDir, path)];
    if (path.startsWith('/typography/')) candidates.push(join(input.root, 'engine/vendor/typography/dist', path.slice('/typography/'.length)));
    if (path.startsWith('/assets/')) candidates.push(join(input.root, 'examples', path));
    for (const file of candidates) if (inside(input.root, file) || inside(input.outDir, file)) if (existsSync(file)) return reply(readFileSync(file), file);
    notInBuild.add(path.replace(/^\//, ''));
    return reply(null, path, 404);
}
async function remote(url: URL): Promise<Response> {
    // The shared UI fonts are in the repository; no download.
    const ui = /\/ui-(sans|serif|mono)(-bold)?(?:-[0-9a-f]{6,})?\.glb$/.exec(url.pathname);
    const font = ui && join(input.root, 'examples/assets/fonts/typography', `ui-${ui[1]}${ui[2] ?? ''}.glb`);
    if (font && existsSync(font)) return reply(readFileSync(font), font);
    const name = basename(url.pathname).replace(/[^\w.-]/g, '_').slice(-60) || 'file';
    const file = join(input.cacheDir, `${createHash('sha256').update(url.href).digest('hex').slice(0, 16)}-${name}`);
    if (existsSync(file)) { downloads.set(url.href, 'cache'); return reply(readFileSync(file), file); }
    try {
        const r = await realFetch(url.href, { signal: AbortSignal.timeout(15_000) });
        if (!r.ok) { downloads.set(url.href, 'failed'); return reply(null, file, r.status); }
        const bytes = new Uint8Array(await r.arrayBuffer());
        mkdirSync(input.cacheDir, { recursive: true }); writeFileSync(file, bytes);
        downloads.set(url.href, 'network');
        return reply(bytes, file);
    } catch {
        downloads.set(url.href, 'failed');
        return reply(null, file, 503);
    }
}
function smokeFetch(resource: string | URL | Request, _init?: unknown): Promise<Response> {
    return track((async () => {
        const raw = typeof resource === 'string' ? resource : resource instanceof URL ? resource.href : resource.url;
        if (raw.startsWith('data:') || raw.startsWith('blob:')) return realFetch(raw);
        const url = new URL(raw, BASE);
        const path = decodeURIComponent(url.pathname);
        if (MEDIA.test(path)) return new Response(new Uint8Array(0), { status: 200 });   // headless pictures and sound are blank
        if (url.protocol === 'file:') { const file = fileURLToPath(url); return existsSync(file) ? reply(readFileSync(file), file) : reply(null, file, 404); }
        if (url.origin === new URL(BASE).origin) return local(path);
        return remote(url);
    })());
}
define('fetch', smokeFetch);
G.__aeHeadlessFetch = smokeFetch;   // the kernel's loader reads this at construction, so JSON and text load for real

// A pack reaching the repository's shared assets by a path relative to its own source finds nothing in a
// bundle; send a missing `.../examples/...` read to the repository's `examples` instead.
{
    const require = createRequire(import.meta.url);
    const fs = require('node:fs') as typeof import('node:fs');
    const redirect = (p: unknown): unknown => {
        const file = typeof p === 'string' ? p : p instanceof URL && p.protocol === 'file:' ? fileURLToPath(p) : null;
        if (!file || existsSync(file)) return p;
        const i = file.lastIndexOf(`${sep}examples${sep}`);
        const alt = i >= 0 ? join(input.root, 'examples', file.slice(i + 10)) : null;
        return alt && existsSync(alt) ? alt : p;
    };
    const readFileAsync = fs.promises.readFile, readFileSyncOriginal = fs.readFileSync;
    fs.promises.readFile = ((p: unknown, ...rest: unknown[]) => track((readFileAsync as (...a: unknown[]) => Promise<unknown>)(redirect(p), ...rest))) as typeof fs.promises.readFile;
    fs.readFileSync = ((p: unknown, ...rest: unknown[]) => (readFileSyncOriginal as (...a: unknown[]) => unknown)(redirect(p), ...rest)) as typeof fs.readFileSync;
    syncBuiltinESMExports();
}

// ---- watching the game -----------------------------------------------------------------------------------
function entered(name: string): void {
    const s = scenes.find(x => x.name === name);
    if (s) s.entries++; else scenes.push({ name, at: time, entries: 1 });
    post('progress');   // so a game that hangs in this scene is reported in it
}
let lastTop = '';
function watch(g: GameLike): void {
    game = g;
    // A scene entered before game.start() (main.ts may `go` first) is on the stack already.
    for (const name of g.scenes?.stack ?? []) entered(name);
    lastTop = g.scenes?.current ?? '';
    try {
        const hooks = g.kernel?.hooks;
        if (hooks) {
            hooks.on('scene.enter', e => { if (typeof e.scene === 'string') entered(e.scene); });
            hooks.on('scene.exit', e => { if (e.scene && e.scene === scenes[0]?.name) leftFirst = true; });
            hooked = true;
        }
    } catch { hooked = false; }
    // A key asked for and never loaded is a typo or a load not awaited: note it, then let it throw as before.
    const assets = g.assets;
    if (assets) for (const name of ['get', 'frames', 'frame', 'strip']) {
        const original = assets[name];
        if (typeof original !== 'function') continue;
        assets[name] = function (this: unknown, key: unknown, ...rest: unknown[]): unknown {
            try { return (original as (...a: unknown[]) => unknown).call(this, key, ...rest); }
            catch (e) { if (typeof key === 'string' && /nothing loaded as|no strip/.test(String(e)) && !/FAILED to load/.test(String(e))) missingKeys.add(key); throw e; }
        };
    }
}
/** The game is running: from here frames requested by game code run on the runner's ticks (the kernel chose its ticker long before). */
function run(): void {
    started = true;
    define('requestAnimationFrame', (fn: (ms: number) => void): number => { raf.push(fn); return raf.length; });
    define('cancelAnimationFrame', noop);
}
const raf: ((ms: number) => void)[] = [];
/** Without hooks (a kernel that renamed them), the top of the stack is still visible frame by frame. */
function pollScenes(): void {
    const top = game?.scenes?.current ?? '';
    if (!hooked && top && top !== lastTop) { if (scenes[0] && lastTop === scenes[0].name) leftFirst = true; entered(top); }
    lastTop = top;
}

// ---- the careless player -----------------------------------------------------------------------------------
let seed = (input.seed >>> 0) || 1;
const rnd = (): number => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const int = (lo: number, hi: number): number => lo + Math.floor(rnd() * (hi - lo + 1));
const KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'Space', 'Enter', 'Enter', 'Escape'];
const HOLDABLE = KEYS.slice(0, 9);
const INTERACTIVE = new Set(['button', 'toggle', 'checkbox', 'radio', 'slider', 'list', 'dropdown']);
const queue: { at: number; run: () => void }[] = [];
let nextAt = 0;
const screen = (): { w: number; h: number } => ({ w: game?.kernel?.surface?.width || input.width, h: game?.kernel?.surface?.height || input.height });
const pointer = (type: 'down' | 'up' | 'move', x: number, y: number): void => game?.kernel?.input?.injectPointer({ id: 1, x, y, type, button: 0, kind: 'mouse' });
const key = (code: string, type: 'down' | 'up'): void => { game?.kernel?.input?.injectKey(code, type); };
function tap(f: number, x: number, y: number): number {
    const hold = int(2, 6);
    queue.push({ at: f, run: () => { pointer('move', x, y); pointer('down', x, y); } }, { at: f + hold, run: () => pointer('up', x, y) });
    return f + hold;
}
/** One action from where the player is now: a tap anywhere, a tap on a widget, a swipe, a key, a held key, a pause. */
function plan(f: number): void {
    const { w, h } = screen();
    const r = rnd();
    let end = f;
    // An overlay is up (a pause menu): a player soon tries Escape rather than sit in it for the rest of the run.
    if ((game?.scenes?.stack?.length ?? 0) > 1 && rnd() < 0.25) {
        queue.push({ at: f, run: () => key('Escape', 'down') }, { at: f + 3, run: () => key('Escape', 'up') }); counts.keys++;
        nextAt = f + 3 + int(3, 20);
        return;
    }
    const widgets = r >= 0.35 && r < 0.5 ? (game?.ui?.widgets ?? []).filter(x => x.alive !== false && x.ui && INTERACTIVE.has(x.ui.kind ?? '') && !x.ui.hidden && !x.ui.disabled && x.ui.rect && x.ui.rect.w > 0) : [];
    if (widgets.length) {
        const rect = widgets[int(0, widgets.length - 1)]!.ui!.rect!;
        end = tap(f, rect.x + rect.w * (0.3 + rnd() * 0.4), rect.y + rect.h * (0.3 + rnd() * 0.4)); counts.widgetTaps++; counts.taps++;
    } else if (r < 0.5) { end = tap(f, rnd() * w, rnd() * h); counts.taps++; }
    else if (r < 0.6) {
        const x0 = rnd() * w, y0 = rnd() * h, angle = rnd() * Math.PI * 2, length = 120 + rnd() * 320, n = int(5, 12);
        queue.push({ at: f, run: () => { pointer('move', x0, y0); pointer('down', x0, y0); } });
        for (let i = 1; i <= n; i++) { const k = i / n, x = x0 + Math.cos(angle) * length * k, y = y0 + Math.sin(angle) * length * k; queue.push({ at: f + i, run: () => pointer('move', x, y) }); }
        const x1 = x0 + Math.cos(angle) * length, y1 = y0 + Math.sin(angle) * length;
        queue.push({ at: f + n + 1, run: () => pointer('up', x1, y1) }); end = f + n + 1; counts.swipes++;
    } else if (r < 0.92) {
        const held = r >= 0.8, code = held ? HOLDABLE[int(0, HOLDABLE.length - 1)]! : KEYS[int(0, KEYS.length - 1)]!, hold = held ? int(15, 60) : int(2, 6);
        queue.push({ at: f, run: () => key(code, 'down') }, { at: f + hold, run: () => key(code, 'up') }); end = f + hold; counts.keys++;
    } else end = f + int(20, 90);
    nextAt = end + int(3, 20);
}
function act(f: number): void {
    if (!queue.length && f >= nextAt) plan(f);
    queue.sort((a, b) => a.at - b.at);
    while (queue.length && queue[0]!.at <= f) { const e = queue.shift()!; try { e.run(); } catch (error) { record('input', error); } }
}

// ---- the run -----------------------------------------------------------------------------------------------
post('progress');
void import(pathToFileURL(resolve(input.gameFile)).href).then(() => { mainDone = true; }, error => { mainDone = true; record('boot', error); });
{
    // Up to the first `game.start()`: main.ts loads its first files and registers its scenes. `window.game` appears
    // before that, as the game is made; the run begins once it is running.
    const until = realNow() + 20_000;
    let beat = realNow();
    const going = (): boolean => game?.running === true;
    while (!going() && !mainDone && realNow() < until) {
        await settle();
        // main.ts waiting on a timer: move simulated time to it (at most the run's length) rather than wait for real.
        if (!going() && !mainDone && !inflight.size && timers.length) { time = Math.min(input.seconds, Math.max(time, Math.min(...timers.map(t => t.due)))); fireTimers(); if (time >= input.seconds) break; }
        if (realNow() - beat > 1000) { beat = realNow(); post('progress'); }
    }
    if (going()) run();
    await settle();
}
const readyNow = (): void => { if (readyAt === null && game?.isReady === true) readyAt = Math.round(time * 100) / 100; };
// Until the simulated clock reaches the run's length (a main.ts that waited on a timer has used some already).
if (started && game) for (let f = 0; time < input.seconds - DT / 2; f++) {
    act(f);
    ticks++; time += DT;   // what happens inside a frame happens by its end
    try { game.kernel?.tickSource?.tick?.(DT); } catch (error) { record('frame', error); frameThrewAt ??= time; }
    fireTimers();
    for (const fn of raf.splice(0)) { try { fn(performance.now()); } catch (error) { record('frame', error); } }
    pollScenes();
    await settle();
    readyNow();
    if (f % 10 === 0) post('progress');
}
post('done');
