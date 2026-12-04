// bake look: build a game exactly as `build` does, open it in a real browser (headless Chromium, the GPU renderer
// it would get on a phone or a software one), play a short script of taps, swipes and keys, and save what a player
// would see at the moments asked for — the eyes `smoke` does not have.
//
// The script is a list of steps, `;` or newline between them, in the game's own screen units (720×1280 for a
// portrait game):
//   shot [label]              a screenshot
//   wait <s> [every <k>]      s seconds of game time; with `every`, a shot every k seconds of it
//   tap <x> <y>               a press and release where a finger would tap
//   hold <x> <y> <s>          a press held for s seconds
//   swipe <x1> <y1> <x2> <y2> [s]   a drag, 0.15 s by default
//   key <Code> [s]            a key by its KeyboardEvent code (ArrowUp, Space, KeyW, Enter), held for s (0.05)
//   scene <name> [s]          jump straight to a scene (game.scenes.go), then s seconds of game time (default one
//                             frame, 0.1 s), so an effect that starts with the scene is caught at its start
//   play <s> [every <k>]      play like a careless player for s seconds: random taps, swipes and keys
// With `touch`, the page is a touch phone (touch-only controls appear) and every press is a touch.
// Every shot also goes into one contact sheet, so one look at one picture shows the whole run. Shots and sheet go
// where every picture `play` and `look` take goes: the workspace's `shots/` (see `reserveShot`), unless `out` names
// a folder of its own.
//
// Time is the game's, not the wall's: once the first scene is up, the page's requestAnimationFrame and
// performance.now run on a clock this file advances, drawing a frame every FRAME_MS of game time as fast as the
// browser can, so a minute of play takes seconds. The game steps exactly as it would in real time (the kernel runs
// the same fixed steps; a frame of FRAME_MS is inside its catch-up clamp). Loading is the exception: while the game's
// assets load, game time stands still, as if the network were instant. `realtime` plays in real seconds instead,
// for what only real time shows (a loading screen in the middle of play, a press before the game pack is in).
import { createServer, type Server } from 'node:http';
import { closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize, relative, resolve } from 'node:path';
import type { Manifest } from './bake.js';
import { buildGame } from './build-game.js';
import { ReleaseValidationError } from './validate-game.js';

/**
 * Every picture `play` and `look` take goes in one place, the workspace's `shots/`, numbered once for the whole build:
 * `0042-bays3.png`, `0043-frog-sheet.png` (a named session's name, then the label). No name is reused and nothing
 * there is cleared, so a path printed once stays true, whichever session or tool took it.
 */
export const shotsDir = (workspace: string): string => join(resolve(workspace), 'shots');
/** The next free shot file in `shots/`, created empty so a session running beside this one can't take it too. */
export function reserveShot(workspace: string, tag: string): string
{
    const out = shotsDir(workspace);
    mkdirSync(out, { recursive: true });
    let n = 0;
    for (const f of readdirSync(out)) { const m = /^(\d+)-?/.exec(f); if (m) n = Math.max(n, Number(m[1])); }
    const clean = tag.replace(/[^\w-]/g, '').slice(0, 32);
    for (;;)
    {
        n++;
        const file = join(out, `${String(n).padStart(4, '0')}${clean ? `-${clean}` : ''}.png`);
        try { closeSync(openSync(file, 'wx')); return file; }
        catch { /* taken by a session beside this one: the next number */ }
    }
}

export interface LookOptions {
    /** The steps to run. Default: a shot of the title, a tap in the middle, then two stretches of careless play with a shot after each. */ script?: string;
    /** Where the screenshots and the sheet go. Default `<workspace>/look`. */ out?: string;
    /** Seeds `play`. Default 1. */ seed?: number;
    /** A touch phone: presses are touches, and the page says it has a touchscreen, so touch-only controls appear. Default false: a mouse. */ touch?: boolean;
    /** Wait in real seconds, not on the game's own clock. Default false. */ realtime?: boolean;
}

export interface LookShot { label: string; at: number; scene: string | null; file: string }
export interface LookReport {
    /** The manifest's name. */ game: string;
    /** The build passed, the game started, and nothing threw. */ ok: boolean;
    /** Build findings when the build failed, as `build` reports them. */ build: { file: string; line: number; message: string }[] | null;
    /** The renderer the game started on (webgpu, webgl2), or what stopped it. */ renderer: string | null;
    /** Each scene change, with the game's seconds since the page opened (real seconds with `realtime`). */ scenes: { name: string; at: number }[];
    shots: LookShot[];
    /** All the shots in one picture, labeled; null when there were none. */ sheet: string | null;
    /** Page errors and console errors, each once, with a count. */ errors: { message: string; count: number }[];
    /** A step that could not run, and why. */ problems: string[];
    /** It ran as a touch phone. */ touch: boolean;
    /** It ran on the game's own clock (the default), not in real time. */ fast: boolean;
}

const DEFAULT_SCRIPT = 'settle; shot title; tap 360 640; wait 1.5; shot; play 6; shot; play 6; shot';
/** Game time between drawn frames: six fixed steps at 60 Hz, inside the kernel clock's 0.1 s catch-up clamp. */
const FRAME_MS = 100;
/** A sheet past this many shots stops being readable; a runaway `every` stops here. */
const MAX_SHOTS = 48;
const MIME: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.glb': 'model/gltf-binary', '.css': 'text/css', '.woff2': 'font/woff2', '.txt': 'text/plain' };
const secs = (ms: number): number => Math.round(ms / 100) / 10;

/** A file server for the build, on a free port. */
export function serve(dir: string): Promise<{ server: Server; url: string }> {
    const server = createServer((req, res) => {
        const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0]!)).replace(/^([/\\])+/, '');
        let file = join(dir, path || 'index.html');
        if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
        if (relative(dir, file).startsWith('..') || !existsSync(file)) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
        res.end(readFileSync(file));
    });
    return new Promise(ok => server.listen(0, '127.0.0.1', () => { const a = server.address(); ok({ server, url: `http://127.0.0.1:${typeof a === 'object' && a ? a.port : 0}/` }); }));
}

/**
 * Headless Chromium: Playwright's own when it is installed (`npx playwright install chromium`), else Chrome, else any
 * Chromium Playwright downloaded before. The first that starts wins; the error names them all when none does.
 */
/**
 * PHASER_AE_BROWSER_WEBGPU=off on a page or a browser context: the page has no `navigator.gpu`, so render-auto takes WebGL2. The
 * launch flag alone only works where the browser needs it for WebGPU (Linux); Chrome on a Mac offers WebGPU without it.
 */
export async function withoutWebGpu(target: import('playwright').Page | import('playwright').BrowserContext): Promise<void> {
    if (process.env.PHASER_AE_BROWSER_WEBGPU !== 'off') return;
    // source text, not a function: under tsx a function arrives wrapped in esbuild's __name(), which the page does not have
    await target.addInitScript({ content: `Object.defineProperty(Navigator.prototype, 'gpu', { get() { return undefined; }, configurable: true });` });
}

/** The flags that put headless Chromium on the GPU, by platform: Direct3D on Windows, Metal on a Mac. */
const GPU_FLAGS: Partial<Record<NodeJS.Platform, string[]>> = { win32: ['--use-angle=d3d11', '--ignore-gpu-blocklist'], darwin: ['--use-angle=metal', '--ignore-gpu-blocklist'] };

export async function launch(): Promise<import('playwright').Browser> {
    const { chromium } = await import('playwright');
    // Headless Chromium on Windows draws in software unless told to use the GPU through Direct3D: ten times slower. On a
    // Mac it draws WebGL2 and WebGPU on SwiftShader unless told to use Metal, and a game does not start on software WebGPU.
    // PHASER_AE_BROWSER_WEBGPU=off leaves out --enable-unsafe-webgpu, so the browser offers no WebGPU adapter and a game goes
    // straight to WebGL2: a cloud sandbox's GPU process dies when a WebGPU device is made, and takes WebGL2 with it.
    // Where the browser offers WebGPU without the flag, withoutWebGpu() takes it off each page.
    // PHASER_AE_BROWSER_ARGS adds flags of the machine's own.
    const webgpu = process.env.PHASER_AE_BROWSER_WEBGPU !== 'off';
    const args = [...(webgpu ? ['--enable-unsafe-webgpu'] : []), '--autoplay-policy=no-user-gesture-required', ...(GPU_FLAGS[process.platform] ?? []),
        ...(process.env.PHASER_AE_BROWSER_ARGS ?? '').split(/\s+/).filter(Boolean)];
    const cache = join(process.env.PLAYWRIGHT_BROWSERS_PATH ?? join(process.env.HOME ?? '', process.platform === 'darwin' ? 'Library/Caches/ms-playwright' : '.cache/ms-playwright'));
    const cached = existsSync(cache) ? readdirSync(cache).filter(d => /^chromium(_headless_shell)?-\d+$/.test(d)).sort().reverse().flatMap(d => [
        join(cache, d, 'chrome-headless-shell-mac-arm64/chrome-headless-shell'), join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'),
        join(cache, d, 'chrome-mac/Chromium.app/Contents/MacOS/Chromium'), join(cache, d, 'chrome-linux/chrome'), join(cache, d, 'chrome-headless-shell-linux64/chrome-headless-shell'), join(cache, d, 'chrome-linux64/chrome'),
    ]).filter(f => existsSync(f)) : [];
    const tries: { name: string; opts: import('playwright').LaunchOptions }[] = [
        { name: 'playwright chromium', opts: {} }, { name: 'chrome', opts: { channel: 'chrome' } },
        ...cached.map(f => ({ name: f, opts: { executablePath: f } })),
    ];
    const failed: string[] = [];
    for (const t of tries) {
        try { return await chromium.launch({ headless: true, args, ...t.opts }); }
        catch (error) { failed.push(`${t.name}: ${error instanceof Error ? error.message.split('\n')[0] : String(error)}`); }
    }
    throw new Error(`look: no browser would start (install one with \`npx playwright install chromium\`):\n  ${failed.join('\n  ')}`);
}

/** The page's side of the game's own clock, as `globalThis.__look`. */
interface LookClock { pause(): void; advance(ms: number, frameMs: number): Promise<void> }

/**
 * Runs in the page before the game: requestAnimationFrame and performance.now, which the kernel's clock and input read,
 * run on real time until `pause` (which takes over a frame the game has asked for and not yet had), then only when
 * `advance` moves them, a frame at a time, yielding to the page between
 * frames (a MessageChannel, which no timer clamp slows) so events, promises and the compositor keep up. Other timers
 * stay real. While the game's assets load, `advance` waits for them in real time, up to 20 s in all.
 * Plain JavaScript in a string: a transpiler's helpers (esbuild's `__name`) don't exist in the page.
 */
const GAME_CLOCK = `(() => {
    const realFrame = requestAnimationFrame.bind(globalThis), realCancel = cancelAnimationFrame.bind(globalThis), wall = performance.now.bind(performance);
    let paused = false, now = 0, nextId = 2 ** 30, patience = 20000, frames = [];
    // Real requests are kept until they fire: the one the game has waiting when the clock pauses moves to the game's
    // own queue, or it would fire later on the wall's time, outside \`advance\`, and the game would never step again.
    const pending = new Map();
    globalThis.requestAnimationFrame = cb => {
        if (paused) { const id = nextId++; frames.push([id, cb]); return id; }
        const id = realFrame(t => { pending.delete(id); cb(t); });
        pending.set(id, cb);
        return id;
    };
    globalThis.cancelAnimationFrame = id => { pending.delete(id); frames = frames.filter(f => f[0] !== id); realCancel(id); };
    performance.now = () => (paused ? now : wall());
    const turn = () => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = () => ok(); c.port2.postMessage(0); });
    const loading = () => globalThis.game?.assets?.loaded === false;
    globalThis.__look = {
        pause() { now = wall(); paused = true; for (const [id, cb] of pending) { realCancel(id); frames.push([id, cb]); } pending.clear(); },
        async advance(ms, frameMs) {
            const end = now + ms;
            while (now < end) {
                for (let t = wall(); loading() && patience > 0;) { await new Promise(ok => setTimeout(ok, 10)); patience -= wall() - t; t = wall(); }
                now = Math.min(end, now + frameMs);
                const due = frames; frames = [];
                for (const f of due) { try { f[1](now); } catch (error) { setTimeout(() => { throw error; }); } }
                await turn();
            }
        },
    };
})();`;

/** Mulberry32: the careless player's dice, so a seed plays the same game. */
export function dice(seed: number): () => number {
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export async function look(workspace: string, root: string, opts: LookOptions = {}): Promise<LookReport> {
    const dir = resolve(workspace);
    let manifest: Partial<Manifest> = {};
    try { manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as Manifest; } catch { /* the build says why */ }
    const W = manifest.screen?.width ?? 720, H = manifest.screen?.height ?? 1280;
    /* a folder named by `out` is the run's own (cleared first); otherwise every shot goes in `shots/` */
    const outDir = opts.out ? resolve(opts.out) : null;
    const fast = !opts.realtime;
    const report: LookReport = { touch: !!opts.touch, fast, game: manifest.name ?? dir, ok: false, build: null, renderer: null, scenes: [], shots: [], sheet: null, errors: [], problems: [] };
    const tmp = realpathSync(mkdtempSync(join(tmpdir(), 'phaser-ae-look-'))), build = join(tmp, 'out');
    let server: Server | null = null;
    let browser: import('playwright').Browser | null = null;
    try {
        try { await buildGame(dir, build, root); }
        catch (error) {
            report.build = error instanceof ReleaseValidationError ? error.diagnostics.map(d => ({ file: d.file, line: d.line, message: `[${d.rule}] ${d.message}` })) : [{ file: 'manifest.json', line: 1, message: error instanceof Error ? error.message : String(error) }];
            return report;
        }
        if (outDir) { rmSync(outDir, { recursive: true, force: true }); mkdirSync(outDir, { recursive: true }); }
        const served = await serve(build); server = served.server;
        browser = await launch();
        // A phone: half the game's size in CSS pixels at a device pixel ratio of 2, so a shot is the game's own size.
        const page = await browser.newPage({ viewport: { width: Math.round(W / 2), height: Math.round(H / 2) }, deviceScaleFactor: 2, ...(opts.touch ? { hasTouch: true, isMobile: true } : {}) });
        await withoutWebGpu(page);
        // One finger: a mouse, or real touch events through the DevTools protocol (Playwright's touchscreen only taps).
        const cdp = opts.touch ? await page.context().newCDPSession(page) : null;
        const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0): Promise<unknown> => cdp!.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
        const finger = {
            down: async (x: number, y: number): Promise<void> => { if (cdp) await touch('touchStart', x, y); else { await page.mouse.move(x, y); await page.mouse.down(); } },
            move: async (x: number, y: number): Promise<void> => { if (cdp) await touch('touchMove', x, y); else await page.mouse.move(x, y); },
            up: async (): Promise<void> => { if (cdp) await touch('touchEnd'); else await page.mouse.up(); },
        };
        const errors = new Map<string, number>();
        const err = (m: string): void => { const k = m.split('\n')[0]!.slice(0, 300); errors.set(k, (errors.get(k) ?? 0) + 1); };
        page.on('pageerror', e => err(String(e)));
        // A failed load is named by its address (the console's own line does not say which); a browser's favicon is not the game's.
        page.on('console', m => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) err(m.text()); });
        page.on('response', r => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) err(`${r.status()} loading ${r.url().replace(served.url, '')}`); });
        if (fast) await page.addInitScript({ content: GAME_CLOCK });
        await page.goto(served.url);
        const sceneNow = async (): Promise<string | null> => page.evaluate(() => {
            const g = (globalThis as { game?: { scenes?: { stack?: unknown[] } } }).game;
            const top = g?.scenes?.stack?.at?.(-1) as { name?: string } | string | undefined;
            return top === undefined ? null : typeof top === 'string' ? top : top.name ?? null;
        }).catch(() => null);
        // Wait for the first scene: the loading screen is done and the game is up.
        for (let i = 0; i < 300 && !(await sceneNow()); i++) await page.waitForTimeout(100);
        // The loading screen fades on the wall clock, not the game's: let it finish before the clock is held (as play does).
        const screenUp = () => page.evaluate(() => (globalThis as { game?: { preloader?: { visible?: boolean } } }).game?.preloader?.visible === true).catch(() => false);
        for (let i = 0; i < 100 && (await screenUp()); i++) await page.waitForTimeout(100);
        report.renderer = await page.evaluate(() => { const r = (globalThis as { game?: { renderer?: { backend?: string; status?: string } } }).game?.renderer; return r ? r.backend ?? r.status ?? null : null; }).catch(() => null);
        // From here the game runs on its own clock: a frame is drawn only when the script moves time on.
        if (fast) await page.evaluate(() => (globalThis as unknown as { __look: LookClock }).__look.pause());
        /** The game's seconds since the page opened (real ones with `realtime`). */
        const now = async (): Promise<number> => secs(await page.evaluate(() => performance.now()));
        /** Move the game on by ms of its own time. */
        const advance = async (ms: number): Promise<void> => {
            if (fast) await page.evaluate(([m, f]) => (globalThis as unknown as { __look: LookClock }).__look.advance(m, f), [Math.max(0, ms), FRAME_MS] as const);
            else await page.waitForTimeout(Math.max(0, ms));
        };
        let last: string | null = null;
        const track = async (): Promise<string | null> => { const s = await sceneNow(); if (s && s !== last) { report.scenes.push({ name: s, at: await now() }); last = s; } return s; };
        await track();
        if (!last) report.problems.push('the game never reached its first scene in 30 s (still loading, or it stopped)');
        const box = async (): Promise<{ x: number; y: number; width: number; height: number }> => (await page.evaluate(() => { const r = document.querySelector('canvas')?.getBoundingClientRect(); return r ? { x: r.left, y: r.top, width: r.width, height: r.height } : null; })) ?? { x: 0, y: 0, width: W / 2, height: H / 2 };
        const at = async (x: number, y: number): Promise<[number, number]> => { const b = await box(); return [b.x + (x / W) * b.width, b.y + (y / H) * b.height]; };
        const roll = dice(opts.seed ?? 1);
        const KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];
        const shoot = async (label: string): Promise<void> => {
            if (report.shots.length >= MAX_SHOTS) { if (!report.problems.some(p => p.startsWith('shots:'))) report.problems.push(`shots: stopped at ${MAX_SHOTS}; use fewer, or a longer \`every\``); return; }
            const scene = await track(), b = await box(), word = label.split(' ')[0];
            const file = outDir ? join(outDir, `${String(report.shots.length + 1).padStart(2, '0')}${word ? `-${word.replace(/[^\w-]/g, '')}` : ''}.png`) : reserveShot(dir, `look${word ? `-${word}` : ''}`);
            await page.screenshot({ path: file, clip: b });
            report.shots.push({ label: label || scene || 'shot', at: await now(), scene, file });
        };
        /** Run ms of a step in pieces of `every` seconds with a shot after each, labeled with the step and the time into it. */
        const pieces = async (ms: number, every: number, name: string, run: (ms: number) => Promise<void>): Promise<void> => {
            if (!(every > 0)) { await run(ms); return; }
            for (let done = 0; done < ms - 1;) { const d = Math.min(every * 1000, ms - done); await run(d); done += d; await shoot(`${name}+${secs(done)}s`); }
        };
        /** A careless player: random taps, swipes and keys for ms of game time. */
        const careless = async (ms: number): Promise<void> => {
            for (let spent = 0; spent < ms;) {
                const pass = async (d: number): Promise<void> => { await advance(d); spent += d; };
                const r = roll();
                if (r < 0.45) { const [x, y] = await at(W * (0.1 + roll() * 0.8), H * (0.15 + roll() * 0.8)); await finger.down(x, y); await pass(60); await finger.up(); }
                else if (r < 0.6) { const [x, y] = await at(W * (0.2 + roll() * 0.6), H * (0.3 + roll() * 0.5)), d = (roll() < 0.5 ? -1 : 1) * W * 0.25, v = roll() < 0.5; await finger.down(x, y); for (let i = 1; i <= 5; i++) { await finger.move(x + (v ? 0 : (d * i) / 5), y + (v ? (d * i) / 5 : 0)); await pass(25); } await finger.up(); }
                else { const k = KEYS[Math.floor(roll() * KEYS.length)]!; await page.keyboard.down(k); await pass(60); await page.keyboard.up(k); }
                await pass(150 + roll() * 250);
                await track();
            }
        };
        const steps = (opts.script ?? DEFAULT_SCRIPT).split(/[;\n]/).map(s => s.trim()).filter(Boolean);
        for (const step of steps) {
            const [cmd, ...a] = step.split(/\s+/); const n = a.map(Number);
            const e = a.indexOf('every'), every = e >= 0 ? Number(a[e + 1]) : 0;
            try {
                if (cmd === 'shot') await shoot(a.join(' '));
                else if (cmd === 'wait') await pieces(Math.max(0, n[0]! * 1000), every, 'wait', advance);
                else if (cmd === 'settle') {
                    /* game time until the title screen's reveal is over (at most n seconds, 10), as `play settle` does */
                    const max = n[0] !== undefined && Number.isFinite(n[0]) ? Math.max(0, n[0]) : 10;
                    const playing = (): Promise<boolean> => page.evaluate(() => { const t = (globalThis as { game?: { titleScreen?: { current?: unknown; settled?: boolean } } }).game?.titleScreen; return !!t?.current && t.settled === false; }).catch(() => false);
                    for (let spent = 0; spent < max * 1000 && await playing(); spent += 100) await advance(100);
                }
                else if (cmd === 'tap' || cmd === 'hold') {
                    const [x, y] = await at(n[0]!, n[1]!); await finger.down(x, y);
                    await advance(cmd === 'hold' ? n[2]! * 1000 : 60); await finger.up();
                } else if (cmd === 'swipe') {
                    const [x1, y1] = await at(n[0]!, n[1]!), [x2, y2] = await at(n[2]!, n[3]!), ms = (n[4] ?? 0.15) * 1000;
                    await finger.down(x1, y1);
                    for (let i = 1; i <= 8; i++) { await finger.move(x1 + ((x2 - x1) * i) / 8, y1 + ((y2 - y1) * i) / 8); await advance(ms / 8); }
                    await finger.up();
                } else if (cmd === 'key') {
                    await page.keyboard.down(a[0]!); await advance((n[1] || 0.05) * 1000); await page.keyboard.up(a[0]!);
                } else if (cmd === 'scene') {
                    await page.evaluate(name => (globalThis as unknown as { game: { scenes: { go(n: string): void } } }).game.scenes.go(name), a[0]!);
                    await advance(a[1] !== undefined && Number.isFinite(n[1]) ? Math.max(0, n[1]!) * 1000 : FRAME_MS);
                } else if (cmd === 'play') await pieces(Math.max(0, n[0]! * 1000), every, 'play', careless);
                else report.problems.push(`unknown step "${step}"`);
            } catch (error) { report.problems.push(`${step}: ${error instanceof Error ? error.message.split('\n')[0] : String(error)}`); }
            await track();
        }
        report.errors = [...errors].map(([message, count]) => ({ message, count }));
        if (report.shots.length) report.sheet = await sheet(page, report.shots, outDir ? join(outDir, 'sheet.png') : reserveShot(dir, 'look-sheet'));
        report.ok = !!report.scenes.length && !report.errors.length;
        return report;
    } finally {
        await browser?.close().catch(() => {});
        server?.close();
        rmSync(tmp, { recursive: true, force: true });
    }
}

/** Every shot side by side, four to a row, each labeled with its step, scene and time: one picture of the whole run. */
async function sheet(page: import('playwright').Page, shots: LookShot[], file: string): Promise<string> {
    const cell = 240, cols = Math.min(4, shots.length);
    const figures = shots.map((s, i) => `<figure><img src="data:image/png;base64,${readFileSync(s.file).toString('base64')}"><figcaption>${i + 1}. ${esc(s.label)}${s.scene && s.scene !== s.label ? ` · ${esc(s.scene)}` : ''} · ${s.at}s</figcaption></figure>`).join('');
    await page.setViewportSize({ width: cols * (cell + 12) + 12, height: 400 });
    await page.setContent(`<!doctype html><style>body{margin:0;padding:6px;background:#202028;font:13px/1.3 monospace;color:#fff;display:flex;flex-wrap:wrap;width:${cols * (cell + 12)}px}figure{margin:6px;width:${cell}px}img{width:${cell}px;display:block;background:#000}figcaption{padding-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}</style>${figures}`);
    await page.screenshot({ path: file, fullPage: true, scale: 'css' });
    writeFileSync(join(file, '..', 'shots.json'), JSON.stringify(shots, null, 1));
    return file;
}
const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** The report in a few lines, for an agent's context. */
export function formatLook(r: LookReport): string {
    /* full paths, as `play` gives them: a path relative to wherever the agent stands is one it can lose */
    const rel = (f: string): string => resolve(f);
    if (r.build) return [`BUILD FAILED ${r.game}`, ...r.build.slice(0, 12).map(b => `  ${b.file}:${b.line}  ${b.message}`)].join('\n');
    const lines = [`${r.ok ? 'LOOK' : 'LOOK (problems)'} ${r.game}: ${r.shots.length} shot${r.shots.length === 1 ? '' : 's'}${r.sheet ? ` → ${rel(r.sheet)} (read this one picture)` : ''}`];
    lines.push(`renderer: ${r.renderer ?? 'unknown'}${r.touch ? ' · touch' : ''} · ${r.fast ? 'game time' : 'real time'}`);
    lines.push(`scenes: ${r.scenes.map(s => `${s.name} ${s.at}s`).join(' → ') || 'none'}`);
    lines.push(`shots: ${r.shots.map((s, i) => `${i + 1} ${s.label}${s.scene && s.scene !== s.label ? `/${s.scene}` : ''}@${s.at}s`).join(' · ') || 'none'}`);
    lines.push(`errors: ${r.errors.length ? '' : 'none'}`);
    for (const e of r.errors.slice(0, 8)) lines.push(`  ${e.count}× ${e.message}`);
    for (const p of r.problems.slice(0, 8)) lines.push(`problem: ${p}`);
    return lines.join('\n');
}
