// bake play: the game open in a real browser for as long as someone is looking at it, its clock held between
// commands. `look` runs a whole script blind and hands back a sheet; `play` takes a few steps, answers, and waits
// for the next, with the game frozen where it stopped. So an agent can look, think, and act on what it saw: inspect
// where the cars are, hop the frog, look again.
//
//   bake play <workspace> start [--touch] [--seed n] [--max-shots n]   open it (the build, a browser, the first scene)
//   bake play <workspace> "<steps>"                                    run steps; starts the session if none is open
//   bake play <workspace> stop [--all]                                 close it (or every session of the workspace)
//   --session <name>                                                   any of these on a session of its own
//
// The session is a background process per workspace (`<workspace>/play/session.json`). Every shot, crop and sheet,
// from every session, goes in one place: `<workspace>/shots/`, numbered once for the whole build and never cleared,
// and the reply gives each one's full path (see `reserveShot`). Every command is also logged for anyone watching the
// build (`play/events.jsonl`: its steps, the screen size, scene changes, errors, the game clock, its shots).
// A named session (`--session frog`) is another game and browser beside it, its state in `<workspace>/play/frog/` and
// its shots in `shots/` with its name in theirs, so several players can each test a different part of the build. A session rebuilds and reopens the game by
// itself when a source file changes, and closes after 30 idle minutes.
//
// Steps, `;` or newline between them, in the game's own screen units (a shot is the game's size, so a pixel in it
// is a unit on screen):
//   shot [label]                 a screenshot; two or more in one command also make a contact sheet
//   crop <x> <y> <w> <h> [label] a screenshot of part of the screen, at full size
//   wait <s> [every <k>]         s seconds of game time; with `every`, a shot every k seconds of it
//   settle [s]                   game time until the title screen's reveal is over (`game.titleScreen.settled`), at
//                                most s seconds (10); at once when no title screen is playing. Before a title shot.
//   tap <x> <y>                  press and release (0.05 s each way)
//   hold <x> <y> <s>             a press held for s seconds
//   swipe <x1> <y1> <x2> <y2> [s] a drag, 0.15 s by default
//   key <Code> [s]               a key by its KeyboardEvent code, held s seconds (0.05)
//   keydown <Code> / keyup <Code> hold a key across other steps
//   type <text>                  type text into a focused text field
//   scene <name>                 jump straight to a scene
//   cheat [name] [args]          the game's debug controls (game.cheats): none named lists them; a name runs one
//   inspect [target]             the game in words: everything, or an id, tag, layer, asset key or pack (`sound`)
//   inspect <x> <y>              what is under a point, front first
//   play <s> [every <k>]         random taps, swipes and keys for s seconds
//   restart                      reload the game from the start
// Time moves only in steps that say so (wait, and the presses' own hold). Input given while a scene is still
// ignoring input (its first 0.25 s) waits that out first, so a press is never lost to it.
import { spawn } from 'node:child_process';
import { createServer, request, type Server } from 'node:http';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Inspection, InspectedObject } from '@phaser-ae/kernel';
import type { Manifest } from './bake.js';
import { buildGame } from './build-game.js';
import { ReleaseValidationError } from './validate-game.js';
import { dice, launch, reserveShot, serve, withoutWebGpu } from './look.js';

export interface PlayOptions {
    /** Open it as a touch phone. */ touch?: boolean;
    /** Seeds `play`. Default 1. */ seed?: number;
    /** Shots allowed in the session; a `shot` past it is refused. Default: no limit. */ maxShots?: number;
    /** A session of its own beside the workspace's default one, in `play/<name>/`. */ session?: string;
}
interface Session { port: number; pid: number; workspace: string }

const IDLE_MS = 30 * 60 * 1000;
const NAME = /^[\w-]{1,32}$/;
/**
 * Where there is no GPU (a cloud sandbox draws in software) drawing is most of what playing costs, so two settings
 * draw less. PHASER_AE_PLAY_DPR: the pixel ratio the game draws at (default 2, the browser's own); 1 draws a quarter of the
 * pixels, and the browser scales them up, so a shot is still the game's size and its pixels still the game's units.
 * PHASER_AE_PLAY_FPS: frames drawn per second of game time (the kernel's default, 10). Fewer draw less: every frame still runs
 * whole, with the same fixed steps between, so the game plays the same and a shot sees the last frame of its step.
 */
const PLAY_DPR = ((n: number): number => (n > 0 && n < 2 ? n : 2))(Number(process.env.PHASER_AE_PLAY_DPR));
const PLAY_FPS = ((n: number): number | null => (n > 0 ? n : null))(Number(process.env.PHASER_AE_PLAY_FPS));
/** PHASER_AE_PLAY_DEADLINE: when the caller's time is up (Unix seconds); each reply then ends with the minutes left. */
function timeLeft(): string {
    const at = Number(process.env.PHASER_AE_PLAY_DEADLINE);
    if (!(at > 0)) return '';
    const m = Math.floor((at - Date.now() / 1000) / 60);
    return m > 0 ? ` · ${m} min left` : ' · time is up';
}
/** Where a session keeps its state and shots: `play/`, or `play/<name>/` for a named one. */
const playDir = (dir: string, name?: string): string => (name ? join(dir, 'play', name) : join(dir, 'play'));

/** Every build writes the bake into the workspace (engine.ts, the lock), so sessions rebuilding at once take turns. */
async function buildLocked<T>(dir: string, fn: () => Promise<T>): Promise<T> {
    const lock = join(dir, 'play', '.build-lock');
    mkdirSync(join(dir, 'play'), { recursive: true });
    for (let i = 0; ; i++) {
        try { mkdirSync(lock); break; }
        catch {
            // A lock older than five minutes was left by a session that died mid-build.
            try { if (Date.now() - statSync(lock).mtimeMs > 5 * 60 * 1000) { rmSync(lock, { recursive: true, force: true }); continue; } } catch { continue; }
            if (i > 1200) throw new Error('play: another session has been building for over two minutes');
            await new Promise(ok => setTimeout(ok, 100));
        }
    }
    try { return await fn(); } finally { rmSync(lock, { recursive: true, force: true }); }
}
const SKIP = new Set(['play', 'shots', 'look', 'docs', 'node_modules', 'dist', '.git']);
/** What baking writes from manifest.json, which is stamped itself: another session's rebuild is not a change. */
const BAKED = new Set(['engine.ts', 'manifest.lock.json', 'tsconfig.json']);
const r0 = (n: number): number => Math.round(n);
const r1 = (n: number): number => Math.round(n * 10) / 10;

/** Every source file's size and time, as one string: it changes when any of them does. */
function sourceStamp(dir: string): string {
    let n = 0, t = 0, size = 0;
    const walk = (d: string): void => {
        for (const e of readdirSync(d, { withFileTypes: true })) {
            if (e.name.startsWith('.') || SKIP.has(e.name) || (d === dir && BAKED.has(e.name))) continue;
            const p = join(d, e.name);
            if (e.isDirectory()) walk(p);
            else if (/\.(ts|tsx|js|mjs|json|css|html|glsl|wgsl)$/.test(e.name)) { const s = statSync(p); n++; size += s.size; t = Math.max(t, s.mtimeMs); }
        }
    };
    walk(dir);
    return `${n}:${size}:${t}`;
}

// ---- the inspection, in words -------------------------------------------------------------------------------

const compact = (v: unknown, max = 160): string => { const s = JSON.stringify(v).replace(/"(\w+)":/g, '$1:'); return s.length > max ? `${s.slice(0, max - 1)}…` : s; };

/** One object on one line: what it is, where, how big, and what state it is in. */
export function objectLine(o: InspectedObject, detail = false): string {
    const text = o['text'] as { text?: string; size?: number; waiting?: string } | undefined, ui = o['ui'] as { kind?: string; text?: string; id?: string; disabled?: boolean; hidden?: boolean; value?: number; focused?: boolean } | undefined;
    const what = ui ? `ui ${ui.kind}${ui.text ? ` "${ui.text}"` : ''}${ui.id && ui.id !== ui.kind ? ` id ${ui.id}` : ''}${ui.value !== undefined ? ` value ${ui.value}` : ''}${ui.disabled ? ' disabled' : ''}${ui.hidden ? ' hidden' : ''}${ui.focused ? ' focused' : ''}`
        : text ? `text "${text.text ?? ''}"${text.size ? ` size ${r1(text.size)}` : ''}${text.waiting ? ` (${text.waiting})` : ''}`
        : o.image === 'white' ? `rect ${o.tint}` : o.image;
    const bits = [o.id, what, `${r0(o.x)},${r0(o.y)}${o.z !== undefined ? `,${r0(o.z)}` : ''} ${r0(o.width)}x${r0(o.height)}`];
    if (o.sx < 0) bits.push('mirrored'); if (o.sy < 0) bits.push('flipped');
    if (Math.abs(o.rot) > 0.01) bits.push(`rot ${r0((o.rot * 180) / Math.PI)}°`);
    if (o.image !== 'white' && o.tint !== '#ffffff' && !text && !ui) bits.push(`tint ${o.tint}`);
    if (o.alpha < 1) bits.push(`alpha ${o.alpha}`);
    if (!o.shown) bits.push(o.visible ? 'not drawn' : 'hidden');
    if (o.frozen) bits.push('frozen');
    if (o.anim) bits.push(`anim ${o.anim.name}${o.anim.done ? ' (done)' : ''}`);
    if (o.data) bits.push(`data ${compact(o.data, detail ? 2000 : 160)}`);
    if (detail) {
        if (o.tags.length) bits.push(`tags ${o.tags.join(',')}`);
        bits.push(`layer ${o.layer}`, `scene ${o.scene || '-'}`, `owner ${o.owner}`);
        if (o.sx !== 1 || o.sy !== 1) bits.push(`scale ${o.sx},${o.sy}`);
        for (const [k, v] of Object.entries(o)) if (!['id', 'owner', 'tags', 'scene', 'layer', 'x', 'y', 'z', 'width', 'height', 'rot', 'sx', 'sy', 'shown', 'visible', 'alpha', 'tint', 'image', 'anim', 'frozen', 'data', 'text', 'ui'].includes(k)) bits.push(`${k} ${compact(v, 400)}`);
    }
    return bits.join('  ');
}

/** Objects alike (the same picture, size and layer, with no state of their own) on one line with their places. */
function groupLines(objects: InspectedObject[]): string[] {
    const lines: string[] = [];
    const groups = new Map<string, InspectedObject[]>();
    const order: (InspectedObject | string)[] = [];
    for (const o of objects) {
        const text = o['text'] as { text?: string } | undefined;
        const plain = !o.data && !o['ui'] && !o.anim && o.shown;
        const key = text && !o['ui'] ? `text|${o.layer}|${text.text}` : plain && !text ? `img|${o.layer}|${o.image}|${r0(o.width)}x${r0(o.height)}|${o.tint}` : null;
        if (!key) { order.push(o); continue; }
        const g = groups.get(key); if (g) g.push(o); else { groups.set(key, [o]); order.push(key); }
    }
    for (const item of order) {
        if (typeof item !== 'string') { lines.push(objectLine(item)); continue; }
        const g = groups.get(item)!;
        if (g.length === 1) { lines.push(objectLine(g[0]!)); continue; }
        const first = g[0]!, text = first['text'] as { text?: string; size?: number } | undefined;
        // Copies of one text a few units apart are a shadow or an outline, not more text: one line, at the main copy.
        if (text) {
            const near = g.every(o => Math.abs(o.x - first.x) < 12 && Math.abs(o.y - first.y) < 12);
            if (near) { lines.push(`${objectLine(g.at(-1)!)}  (×${g.length}: shadow or outline copies)`); continue; }
            lines.push(`${g.length}× text "${text.text}"${text.size ? ` size ${r1(text.size)}` : ''} at ${g.map(o => `${r0(o.x)},${r0(o.y)}`).join(' ')}`); continue;
        }
        const at = g.slice(0, 12).map(o => `${r0(o.x)},${r0(o.y)}${o.sx < 0 ? 'm' : ''}`).join(' ');
        lines.push(`${g.length}× ${first.image === 'white' ? `rect ${first.tint}` : first.image} ${r0(first.width)}x${r0(first.height)} at ${at}${g.length > 12 ? ` …${g.length - 12} more` : ''}${g.some(o => o.sx < 0) ? '  (m = mirrored)' : ''}`);
    }
    return lines;
}

/** An inspection in a few lines an agent can read: the scene first, then the objects, layer by layer, back to front. */
export function formatInspection(i: Inspection, maxLines = 70): string {
    const out: string[] = [];
    if (i.match === 'none') return `inspect ${i.target}: nothing by that name (not an object id or prefix, tag, layer, asset key or pack)`;
    if (i.match === 'scene') {
        out.push(`scene ${i.scenes.current || '-'}${i.ready === false ? ' · NOT READY yet' : ''}${i.scenes.stack.length > 1 ? ` (stack ${i.scenes.stack.join(' > ')}${i.scenes.suspended.length ? `; suspended ${i.scenes.suspended.join(', ')}` : ''})` : ''} · t ${i.clock.time.toFixed(2)}s · ${i.clock.paused ? 'PAUSED · ' : ''}screen ${i.screen.width}x${i.screen.height}${i.camera.distance !== undefined ? ` · camera ${r0(i.camera.x)},${r0(i.camera.y)},${r0(i.camera.z ?? 0)} yaw ${r1(i.camera.yaw ?? 0)} pitch ${r1(i.camera.pitch ?? 0)} distance ${r1(i.camera.distance)}` : (i.camera.x !== i.screen.width / 2 || i.camera.y !== i.screen.height / 2) && (i.camera.x !== 0 || i.camera.y !== 0) || i.camera.zoom !== 1 ? ` · camera ${r0(i.camera.x)},${r0(i.camera.y)} zoom ${i.camera.zoom}` : ''}`);
        const input = [i.input.keys.length ? `keys down ${i.input.keys.join(' ')}` : '', i.input.pointers.filter(p => p.down).map(p => `pointer down at ${r0(p.x)},${r0(p.y)}`).join(' '), i.input.ignoring > 0 ? `ignoring input for ${i.input.ignoring}s more` : ''].filter(Boolean);
        if (input.length) out.push(`input: ${input.join(' · ')}`);
        if (i.state !== undefined) out.push(`state: ${compact(i.state, 400)}`);
        if (i.assets.loading || i.assets.failed.length) out.push(`loading: ${i.assets.loading ? `files in flight${i.assets.progress !== undefined ? ` (${Math.round(i.assets.progress * 100)}%)` : ''}` : 'done'}${i.assets.failed.length ? ` · FAILED ${i.assets.failed.map(f => `${f.key} (${f.error})`).join(', ')}` : ''}`);
        for (const [name, state] of Object.entries(i.packs)) { const line = packLine(name, state); if (line) out.push(`${name}: ${line}`); }
        const shown = i.objects.filter(o => o.shown).length;
        out.push(`objects ${i.objects.length} (${shown} drawn), back to front, centre x,y and size:`);
        let layer = '';
        const body: string[] = [];
        const byLayer = new Map<string, InspectedObject[]>();
        for (const o of i.objects) { const l = byLayer.get(o.layer); if (l) l.push(o); else byLayer.set(o.layer, [o]); }
        for (const [name, objects] of byLayer) { if (name !== layer) { body.push(`[${name}]`); layer = name; } for (const l of groupLines(objects)) body.push(`  ${l}`); }
        if (body.length > maxLines) { out.push(...body.slice(0, maxLines), `… ${body.length - maxLines} more lines: inspect a layer, tag or id to see them`); }
        else out.push(...body);
        return out.join('\n');
    }
    if (i.match === 'pack') { for (const [name, state] of Object.entries(i.packs)) out.push(`${name}: ${compact(state, 2000)}`); return out.join('\n'); }
    if (i.match === 'asset' && i.asset) {
        const a = i.asset;
        out.push(`asset ${a.key}: ${a.kind}${a.frames ? `, ${a.frames.count} frame${a.frames.count === 1 ? '' : 's'} of ${a.frames.width}x${a.frames.height}` : ''}${a.failed ? `, FAILED: ${a.failed}` : ''} · shown by ${a.users.length || 'nothing'}`);
    } else out.push(`${i.match} ${i.target}: ${i.objects.length} object${i.objects.length === 1 ? '' : 's'}${i.match === 'point' ? ', front first' : ''}`);
    const detail = i.objects.length <= 6;
    const lines = detail ? i.objects.map(o => objectLine(o, true)) : groupLines(i.objects);
    out.push(...lines.slice(0, maxLines).map(l => `  ${l}`));
    if (lines.length > maxLines) out.push(`  … ${lines.length - maxLines} more`);
    return out.join('\n');
}

function packLine(name: string, state: unknown): string {
    if (name === 'sound' && state && typeof state === 'object') {
        const s = state as { unlocked?: boolean; available?: boolean; muted?: boolean; music?: { key: string; since: number } | null; recent?: { t: number; what: string; key: string }[] };
        const lock = s.available === false ? 'no audio device' : s.unlocked ? 'unlocked' : 'LOCKED until the first tap or key (sounds asked for now are dropped)';
        return [lock, s.muted ? 'muted' : '', s.music ? `music ${s.music.key} since ${s.music.since}s` : 'no music', s.recent?.length ? `recent ${s.recent.slice(-6).map(r => `${r.what} ${r.key}@${r.t}`).join(', ')}` : ''].filter(Boolean).join(' · ');
    }
    if (name === 'ui' && state && typeof state === 'object') {
        const s = state as { widgets?: number; focused?: string | null; modal?: boolean };
        return s.widgets ? `${s.widgets} widgets${s.focused ? ` · focus ${s.focused}` : ''}${s.modal ? ' · a modal is open' : ''}` : '';
    }
    return compact(state, 300);
}

// ---- the session: a background process with the browser in it -----------------------------------------------

/** The session process: build, open, hold, then answer `run` requests until `stop` or 30 idle minutes. */
export async function playDaemon(workspace: string, root: string, opts: PlayOptions = {}): Promise<void> {
    const dir = resolve(workspace), outDir = playDir(dir, opts.session);
    mkdirSync(outDir, { recursive: true });
    const tmp = realpathSync(mkdtempSync(join(tmpdir(), 'phaser-ae-play-'))), build = join(tmp, 'out');
    mkdirSync(build, { recursive: true });
    const files = await serve(build);
    const browser = await launch();
    let page: import('playwright').Page | null = null, sheetPage: import('playwright').Page | null = null;
    // One browser context for the session, so what the game saves (a best score, a setting) survives a restart or a
    // rebuild, as it does when a player reloads. A new screen size needs a new context.
    let context: import('playwright').BrowserContext | null = null, contextSize = '';
    let cdp: import('playwright').CDPSession | null = null;
    let stamp = '', W = 720, H = 1280, opened = false, shots = 0, commands = 0, lastScene = '', renderer: string | null = null, readyIn: number | null = null;
    const errors = new Map<string, number>(), reported = new Map<string, number>();
    const err = (m: string): void => { const k = m.split('\n')[0]!.slice(0, 300); errors.set(k, (errors.get(k) ?? 0) + 1); };
    const roll = dice(opts.seed ?? 1);

    const rebuild = async (): Promise<string | null> => {
        // Stamped after the build: baking writes engine.ts and the lock into the workspace, which is not a change of the agent's.
        try { await buildLocked(dir, () => buildGame(dir, build, root)); stamp = sourceStamp(dir); }
        catch (error) {
            const lines = error instanceof ReleaseValidationError ? error.diagnostics.slice(0, 12).map(d => `  ${d.file}:${d.line}  [${d.rule}] ${d.message}`) : [`  ${error instanceof Error ? error.message.split('\n').slice(0, 6).join('\n  ') : String(error)}`];
            stamp = sourceStamp(dir);
            return `BUILD FAILED\n${lines.join('\n')}`;
        }
        try { const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as Partial<Manifest>; W = m.screen?.width ?? 720; H = m.screen?.height ?? 1280; } catch { /* the build would have said */ }
        return null;
    };
    const game = <T>(fn: string, arg?: unknown): Promise<T> => page!.evaluate(([src, a]) => (new Function('game', 'arg', `return (${src})(game, arg)`))((globalThis as { game?: unknown }).game, a), [fn, arg] as const) as Promise<T>;
    /** Open the build in a fresh page, wait until the game is READY (`game.ready`), and hold the clock there. */
    const open = async (): Promise<string> => {
        await page?.close().catch(() => {});
        errors.clear(); reported.clear();
        if (contextSize !== `${W}x${H}`) {
            await context?.close().catch(() => {});
            context = await browser.newContext({ viewport: { width: Math.round(W / 2), height: Math.round(H / 2) }, deviceScaleFactor: 2, ...(opts.touch ? { hasTouch: true, isMobile: true } : {}) });
            await withoutWebGpu(context);
            if (PLAY_DPR < 2) await context.addInitScript({ content: `Object.defineProperty(window, 'devicePixelRatio', { get() { return ${PLAY_DPR}; }, configurable: true });` });
            contextSize = `${W}x${H}`;
        }
        page = await context!.newPage();
        cdp = opts.touch ? await context!.newCDPSession(page) : null;
        page.on('pageerror', e => err(String(e)));
        page.on('console', m => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) err(m.text()); });
        page.on('response', r => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) err(`${r.status()} loading ${r.url().replace(files.url, '')}`); });
        await page.goto(files.url);
        // THE READY MOMENT: started, the first scene drawn, every file landed (the background pack too) and the loading
        // screen gone. Nothing before it is worth driving: a jump would reach art that has not landed. `window.game` is
        // there from the start; an engine without `ready` is waited on by its first scene and its loading screen.
        const t0 = Date.now(), limit = 30_000;
        let kind = '';
        while (!kind && Date.now() - t0 < limit) { kind = await game<string>('g => !g ? "" : typeof g.isReady === "boolean" ? "ready" : g.scenes?.current ? "scene" : ""').catch(() => ''); if (!kind) await page.waitForTimeout(100); }
        if (kind === 'ready') {
            const left = Math.max(1000, limit - (Date.now() - t0));
            const ok = await game<boolean>(`g => g.isReady || Promise.race([g.ready.then(() => true), new Promise(ok => setTimeout(() => ok(false), ${left}))])`).catch(() => false);
            if (!ok) {
                const why = await game<string[]>('g => g.kernel?.notReadyBecause ?? []').catch(() => [] as string[]);
                return `the game never became ready in 30 s${why.length ? `: ${why.join('; ')}` : ''}`;
            }
            readyIn = Math.round((Date.now() - t0) / 100) / 10;
        } else if (kind === 'scene') {
            // The loading screen fades on the wall clock, not the game's: let it finish before the clock is held.
            for (let i = 0; i < 50 && await game<boolean>('g => g.preloader?.visible === true').catch(() => false); i++) await page.waitForTimeout(100);
            readyIn = null;
        } else return 'the game never reached its first scene in 30 s (still loading, or it stopped): see the errors';
        const scene = await game<string>('g => g.scenes?.current ?? ""').catch(() => '');
        const held = await game<boolean>('g => { if (typeof g.clock?.hold !== "function" || typeof g.advance !== "function") return false; g.clock.hold(); return true; }');
        if (!held) return 'this engine has no clock.hold / game.advance: rebuild against the current kernel';
        renderer = await game<string | null>('g => g.renderer ? (g.renderer.backend ?? g.renderer.status ?? null) : null').catch(() => null);
        lastScene = scene; opened = true;
        return '';
    };
    const advance = async (s: number): Promise<void> => { await game('(g, [s, fps]) => g.advance(s, fps ? { fps } : undefined)', [Math.max(0, s), PLAY_FPS]); };
    const box = async (): Promise<{ x: number; y: number; width: number; height: number }> => (await page!.evaluate(() => { const r = document.querySelector('canvas')?.getBoundingClientRect(); return r ? { x: r.left, y: r.top, width: r.width, height: r.height } : null; })) ?? { x: 0, y: 0, width: W / 2, height: H / 2 };
    const at = async (x: number, y: number): Promise<[number, number]> => { const b = await box(); return [b.x + (x / W) * b.width, b.y + (y / H) * b.height]; };
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0): Promise<unknown> => cdp!.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const finger = {
        down: async (x: number, y: number): Promise<void> => { if (cdp) await touch('touchStart', x, y); else { await page!.mouse.move(x, y); await page!.mouse.down(); } },
        move: async (x: number, y: number): Promise<void> => { if (cdp) await touch('touchMove', x, y); else await page!.mouse.move(x, y); },
        up: async (): Promise<void> => { if (cdp) await touch('touchEnd'); else await page!.mouse.up(); },
    };
    /** A press must not land in a scene's first moments, when the game ignores input: wait that out. */
    const ready = async (): Promise<number> => { const left = await game<number>('g => g.kernel?.input?.graceRemaining ?? 0'); if (left > 0) await advance(left + 1 / 60); return left; };
    const scene = (): Promise<string> => game<string>('g => g.scenes.current');
    const now = (): Promise<number> => game<number>('g => g.clock.time');
    /** Before a jump or a debug control: the game must be ready (it is, once open has answered). Up to 30 s of game time, then why not. */
    const whenReady = async (): Promise<void> => {
        for (let i = 0; i < 300; i++) { if (await game<boolean>('g => g.isReady !== false')) return; await advance(0.1); }
        const why = await game<string[]>('g => g.kernel?.notReadyBecause ?? []').catch(() => [] as string[]);
        throw new Error(`the game is still not ready after 30 s${why.length ? `: ${why.join('; ')}` : ''}`);
    };

    /** One line per command in `play/events.jsonl`, for watching a build. It never gets in the way of play. */
    const log = (record: Record<string, unknown>): void => {
        try { appendFileSync(join(dir, 'play', 'events.jsonl'), JSON.stringify({ at: new Date().toISOString(), session: opts.session ?? null, ...record }) + '\n'); }
        catch { /* the log is for watching only */ }
    };
    const run = async (script: string): Promise<{ text: string; ok: boolean }> => {
        commands++;
        const lines: string[] = [];
        const scenes: { from: string; to: string; at: number }[] = [];
        let ok = true, openedAt: string | null = null, rebuilt = false;
        if (sourceStamp(dir) !== stamp || !opened) {
            const changed = opened;
            const failed = await rebuild();
            if (failed) { opened = false; log({ script, failed: failed.split('\n').slice(0, 6).join('\n') }); return { text: failed, ok: false }; }
            const problem = await open();
            if (problem) return { text: `problem: ${problem}${errorLines()}`, ok: false };
            lines.push(changed ? `rebuilt: the source changed, so the game restarted at ${lastScene}${readyIn !== null ? ` (ready in ${readyIn} s)` : ''}` : `opened ${relative(root, dir)} at ${lastScene}${readyIn !== null ? ` · ready in ${readyIn} s` : ''}${renderer ? ` · ${renderer}` : ''}${opts.touch ? ' · touch' : ''} · the clock is held: time moves only when a step says so`);
            openedAt = lastScene; rebuilt = changed;
        }
        const taken: { file: string; label: string; at: number; scene: string }[] = [];
        const shoot = async (label: string, clip?: { x: number; y: number; w: number; h: number }): Promise<void> => {
            if (opts.maxShots !== undefined && shots >= opts.maxShots) { lines.push(`shot refused: the session's ${opts.maxShots} shots are used up`); ok = false; return; }
            shots++;
            const b = await box(), word = label.split(' ')[0];
            const file = reserveShot(dir, [opts.session, (word ?? '').replace(/[^\w-]/g, '').slice(0, 24)].filter(Boolean).join('-'));
            const area = clip ? { x: b.x + (clip.x / W) * b.width, y: b.y + (clip.y / H) * b.height, width: (clip.w / W) * b.width, height: (clip.h / H) * b.height } : b;
            await page!.screenshot({ path: file, clip: area });
            const t = await now(), s = await scene();
            taken.push({ file, label: label || s, at: t, scene: s });
            lines.push(`shot ${file}${label ? ` (${label})` : ''} at ${t.toFixed(2)}s${clip ? ` · ${clip.w}x${clip.h} from ${clip.x},${clip.y}` : ''}`);
        };
        const pieces = async (ms: number, every: number, name: string, fn: (ms: number) => Promise<void>): Promise<void> => {
            if (!(every > 0)) { await fn(ms); return; }
            for (let done = 0; done < ms - 1;) { const d = Math.min(every * 1000, ms - done); await fn(d); done += d; await shoot(`${name}+${r1(done / 1000)}s`); }
        };
        const careless = async (ms: number): Promise<void> => {
            const KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];
            for (let spent = 0; spent < ms;) {
                const pass = async (d: number): Promise<void> => { await advance(d / 1000); spent += d; };
                const r = roll();
                if (r < 0.45) { const [x, y] = await at(W * (0.1 + roll() * 0.8), H * (0.15 + roll() * 0.8)); await finger.down(x, y); await pass(60); await finger.up(); }
                else if (r < 0.6) { const [x, y] = await at(W * (0.2 + roll() * 0.6), H * (0.3 + roll() * 0.5)), d = (roll() < 0.5 ? -1 : 1) * W * 0.25, v = roll() < 0.5; await finger.down(x, y); for (let i = 1; i <= 5; i++) { await finger.move(x + (v ? 0 : (d * i) / 5), y + (v ? (d * i) / 5 : 0)); await pass(25); } await finger.up(); }
                else { const k = KEYS[Math.floor(roll() * KEYS.length)]!; await page!.keyboard.down(k); await pass(60); await page!.keyboard.up(k); }
                await pass(150 + roll() * 250);
            }
        };
        const steps = script.split(/[;\n]/).map(s => s.trim()).filter(Boolean);
        for (const step of steps) {
            const [cmd, ...a] = step.split(/\s+/); const n = a.map(Number);
            const e = a.indexOf('every'), every = e >= 0 ? Number(a[e + 1]) : 0;
            const num = (i: number, what: string): number => { const v = n[i]; if (v === undefined || !Number.isFinite(v)) throw new Error(`${cmd} needs ${what}`); return v; };
            try {
                if (cmd === 'shot') await shoot(a.join(' '));
                else if (cmd === 'crop') await shoot(a.slice(4).join(' '), { x: num(0, 'x y w h'), y: num(1, 'x y w h'), w: num(2, 'x y w h'), h: num(3, 'x y w h') });
                else if (cmd === 'wait') await pieces(Math.max(0, num(0, 'seconds') * 1000), every, 'wait', ms => advance(ms / 1000));
                else if (cmd === 'settle') {
                    const max = n[0] !== undefined && Number.isFinite(n[0]) ? Math.max(0, n[0]) : 10;
                    const playing = (): Promise<boolean> => game<boolean>('g => !!g.titleScreen?.current && g.titleScreen.settled === false').catch(() => false);
                    let spent = 0;
                    while (spent < max && await playing()) { await advance(0.1); spent += 0.1; }
                    lines.push(await playing() ? `still revealing after ${r1(spent)} s` : spent ? `settled after ${r1(spent)} s` : 'settled');
                }
                else if (cmd === 'tap' || cmd === 'hold') {
                    await ready(); const [x, y] = await at(num(0, 'x y'), num(1, 'x y')); await finger.down(x, y);
                    await advance(cmd === 'hold' ? num(2, 'x y seconds') : 0.05); await finger.up(); await advance(0.05);
                } else if (cmd === 'swipe') {
                    await ready();
                    const [x1, y1] = await at(num(0, 'x1 y1 x2 y2'), num(1, 'x1 y1 x2 y2')), [x2, y2] = await at(num(2, 'x1 y1 x2 y2'), num(3, 'x1 y1 x2 y2')), s = n[4] ?? 0.15;
                    await finger.down(x1, y1);
                    for (let i = 1; i <= 8; i++) { await finger.move(x1 + ((x2 - x1) * i) / 8, y1 + ((y2 - y1) * i) / 8); await advance(s / 8); }
                    await finger.up(); await advance(0.05);
                } else if (cmd === 'key') {
                    if (!a[0]) throw new Error('key needs a KeyboardEvent code: ArrowUp, Space, KeyW, Enter');
                    await ready(); await page!.keyboard.down(a[0]); await advance(n[1] || 0.05); await page!.keyboard.up(a[0]); await advance(0.05);
                } else if (cmd === 'keydown' || cmd === 'keyup') {
                    if (!a[0]) throw new Error(`${cmd} needs a KeyboardEvent code`);
                    if (cmd === 'keydown') { await ready(); await page!.keyboard.down(a[0]); } else await page!.keyboard.up(a[0]);
                    await advance(0);
                } else if (cmd === 'type') { await page!.keyboard.type(step.slice(5)); await advance(0.05); }
                else if (cmd === 'scene') {
                    if (!a[0]) throw new Error('scene needs a name');
                    await whenReady();
                    await game('(g, n) => g.scenes.go(n)', a[0]); await advance(0);
                } else if (cmd === 'cheat') {
                    /* the game's debug controls: with no name, the list; with one, run it with the words after it */
                    if (!a[0]) {
                        const list = await game<{ name: string; does: string; args?: string; on?: boolean }[]>('g => g.cheats?.list() ?? []');
                        lines.push(list.length ? `debug controls (${list.length}):\n${list.map(c => `  ${c.name}${c.args ? ` <${c.args}>` : ''}${c.on === undefined ? '' : c.on ? ' [on]' : ' [off]'}  ${c.does}`).join('\n')}` : 'debug controls: none (the game adds them with game.cheats.add)');
                    } else {
                        await whenReady();
                        const said = await game<string>('(g, a) => g.cheats.run(...a)', a).catch((e: unknown) => { throw new Error(String(e instanceof Error ? e.message : e).replace(/^page\.evaluate: (Error: )?/, '')); });
                        lines.push(`cheat ${a.join(' ')}: ${said}`);
                        await advance(0);
                    }
                } else if (cmd === 'inspect') {
                    const target = a.length === 2 && Number.isFinite(n[0]) && Number.isFinite(n[1]) ? { x: n[0]!, y: n[1]! } : a.length ? a.join(' ') : undefined;
                    lines.push(formatInspection(await game<Inspection>('(g, t) => g.inspect(t ?? undefined)', target ?? null)));
                } else if (cmd === 'play') await pieces(Math.max(0, num(0, 'seconds') * 1000), every, 'play', careless);
                else if (cmd === 'restart') { const problem = await open(); lines.push(problem ? `problem: ${problem}` : `restarted at ${lastScene}${readyIn !== null ? ` (ready in ${readyIn} s)` : ''}`); }
                else { lines.push(`unknown step "${step}"`); ok = false; }
            } catch (error) { lines.push(`problem: ${step}: ${error instanceof Error ? error.message.split('\n')[0] : String(error)}`); ok = false; }
            if (opened) { const s = await scene().catch(() => lastScene); if (s !== lastScene) { const at = await now().catch(() => 0); lines.push(`scene ${lastScene} → ${s} at ${at.toFixed(2)}s`); scenes.push({ from: lastScene, to: s, at }); lastScene = s; } }
        }
        if (taken.length >= 2) lines.push(`sheet ${await sheet(taken, reserveShot(dir, [opts.session, 'sheet'].filter(Boolean).join('-')))} (all ${taken.length} shots, labeled: read this one)`);
        const errs = errorLines();
        const t = opened ? await now().catch(() => 0) : 0;
        lines.push(`— t ${t.toFixed(2)}s · scene ${lastScene || '-'} · held · shots ${shots}${opts.maxShots !== undefined ? `/${opts.maxShots}` : ''}${timeLeft()} · errors ${errs ? '' : 'none'}${errs}`);
        // The pictures on screen at the end, by asset key: what a watcher's asset wall marks as seen.
        const drawn = opened ? await game<string[]>('g => [...new Set((g.inspect?.()?.objects ?? []).map(o => o.image).filter(k => k && k !== "white"))]').catch(() => []) : [];
        log({ script, width: W, height: H, opened: openedAt, rebuilt, scene: lastScene || null, t, ok, scenes, drawn,
            shots: taken.map(x => ({ file: relative(dir, x.file), label: x.label, at: x.at, scene: x.scene })), errors: errs ? errs.trim().split('\n').map(e => e.trim()) : [] });
        return { text: lines.join('\n'), ok };
    };
    /** The errors new since the last command, each once, with a count. */
    const errorLines = (): string => {
        const out: string[] = [];
        for (const [m, c] of errors) { const before = reported.get(m) ?? 0; if (c > before) out.push(`\n  ${c - before}× ${m}`); reported.set(m, c); }
        return out.slice(0, 8).join('');
    };
    /** Shots side by side, four to a row, labeled: one picture of a command's shots. */
    const sheet = async (taken: { file: string; label: string; at: number; scene: string }[], file: string): Promise<string> => {
        sheetPage ??= await browser.newPage();
        const cell = 240, cols = Math.min(4, taken.length);
        const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
        const figures = taken.map((s, i) => `<figure><img src="data:image/png;base64,${readFileSync(s.file).toString('base64')}"><figcaption>${i + 1}. ${esc(s.label)}${s.scene !== s.label ? ` · ${esc(s.scene)}` : ''} · ${s.at.toFixed(1)}s</figcaption></figure>`).join('');
        await sheetPage.setViewportSize({ width: cols * (cell + 12) + 12, height: 400 });
        await sheetPage.setContent(`<!doctype html><style>body{margin:0;padding:6px;background:#202028;font:13px/1.3 monospace;color:#fff;display:flex;flex-wrap:wrap;width:${cols * (cell + 12)}px}figure{margin:6px;width:${cell}px}img{width:${cell}px;display:block;background:#000}figcaption{padding-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}</style>${figures}`);
        await sheetPage.screenshot({ path: file, fullPage: true, scale: 'css' });
        return file;
    };

    let idle: ReturnType<typeof setTimeout> | null = null;
    let queue: Promise<unknown> = Promise.resolve();
    const control: Server = createServer((req, res) => {
        let body = '';
        req.on('data', c => { body += c; });
        req.on('end', () => {
            if (idle) clearTimeout(idle);
            idle = setTimeout(() => void shutdown(), IDLE_MS);
            const reply = (status: number, v: unknown): void => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(v)); };
            if (req.url === '/stop') { reply(200, { text: 'stopped', ok: true }); void shutdown(); return; }
            if (req.url !== '/run') { reply(404, { text: 'unknown', ok: false }); return; }
            let script = '';
            try { script = (JSON.parse(body || '{}') as { script?: string }).script ?? ''; } catch { /* empty script */ }
            // One command at a time, in order.
            queue = queue.then(() => run(script)).then(r => reply(200, r), (error: unknown) => reply(500, { text: `problem: ${error instanceof Error ? error.stack ?? error.message : String(error)}`, ok: false }));
        });
    });
    const shutdown = async (): Promise<void> => {
        control.close(); files.server.close();
        await browser.close().catch(() => {});
        rmSync(tmp, { recursive: true, force: true });
        try { const s = JSON.parse(readFileSync(join(outDir, 'session.json'), 'utf8')) as Session; if (s.pid === process.pid) rmSync(join(outDir, 'session.json')); } catch { /* gone */ }
        process.exit(0);
    };
    for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP'] as const) process.on(sig, () => void shutdown());
    await new Promise<void>(ok => control.listen(0, '127.0.0.1', ok));
    const addr = control.address();
    idle = setTimeout(() => void shutdown(), IDLE_MS);
    writeFileSync(join(outDir, 'session.json'), JSON.stringify({ port: typeof addr === 'object' && addr ? addr.port : 0, pid: process.pid, workspace: dir } satisfies Session));
}

// ---- the command line's side ---------------------------------------------------------------------------------

const alive = (pid: number): boolean => { try { process.kill(pid, 0); return true; } catch { return false; } };
function session(dir: string, name?: string): Session | null {
    try { const s = JSON.parse(readFileSync(join(playDir(dir, name), 'session.json'), 'utf8')) as Session; return alive(s.pid) ? s : null; } catch { return null; }
}
function post(port: number, path: string, body: unknown): Promise<{ text: string; ok: boolean }> {
    return new Promise((ok, fail) => {
        const data = JSON.stringify(body);
        const req = request({ host: '127.0.0.1', port, path, method: 'POST', headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) } }, res => {
            let text = ''; res.on('data', c => { text += c; }); res.on('end', () => { try { ok(JSON.parse(text) as { text: string; ok: boolean }); } catch { ok({ text, ok: false }); } });
        });
        req.on('error', fail); req.end(data);
    });
}

/** Stop every session of a workspace: its own and each named one. */
export async function stopAllPlay(workspace: string): Promise<string> {
    const dir = resolve(workspace), names = existsSync(join(dir, 'play')) ? readdirSync(join(dir, 'play'), { withFileTypes: true }).filter(e => e.isDirectory() && NAME.test(e.name)).map(e => e.name) : [];
    const stopped = (await Promise.all([undefined, ...names].map(async n => ((await stopPlay(dir, n)) === 'stopped' ? n ?? 'default' : null)))).filter(Boolean);
    return stopped.length ? `stopped ${stopped.join(', ')}` : 'no session open';
}

/** Stop a workspace's session (or a named one), if one is open. */
export async function stopPlay(workspace: string, name?: string): Promise<string> {
    const dir = resolve(workspace), s = session(dir, name);
    if (!s) return 'no session open';
    await post(s.port, '/stop', {}).catch(() => {});
    for (let i = 0; i < 50 && alive(s.pid); i++) await new Promise(ok => setTimeout(ok, 100));
    if (alive(s.pid)) process.kill(s.pid, 'SIGKILL');
    return 'stopped';
}

/** Open a session for a workspace (closing any open one), then run nothing: the reply says where the game is. */
export async function startPlay(workspace: string, root: string, opts: PlayOptions = {}): Promise<{ text: string; ok: boolean }> {
    const dir = resolve(workspace);
    if (!existsSync(join(dir, 'manifest.json'))) return { text: `play: ${workspace} has no manifest.json`, ok: false };
    if (opts.session !== undefined && !NAME.test(opts.session)) return { text: `play: a session name is letters, digits, - and _, up to 32: not "${opts.session}"`, ok: false };
    await stopPlay(dir, opts.session);
    const outDir = playDir(dir, opts.session);
    mkdirSync(outDir, { recursive: true });
    // Shots are never cleared (they are in `shots/`, numbered for the whole build); only the old session's record goes.
    rmSync(join(outDir, 'session.json'), { force: true });
    const log = openSync(join(outDir, 'daemon.log'), 'w');
    const cli = fileURLToPath(new URL('./cli.ts', import.meta.url));
    const args = ['--import', 'tsx', cli, 'play-daemon', dir, ...(opts.touch ? ['--touch'] : []), ...(opts.seed !== undefined ? ['--seed', String(opts.seed)] : []), ...(opts.maxShots !== undefined ? ['--max-shots', String(opts.maxShots)] : []), ...(opts.session ? ['--session', opts.session] : [])];
    const child = spawn(process.execPath, args, { cwd: root, detached: true, stdio: ['ignore', log, log] });
    child.unref();
    for (let i = 0; i < 600 && !session(dir, opts.session); i++) {
        if (child.exitCode !== null) return { text: `play: the session process stopped at once:\n${readFileSync(join(outDir, 'daemon.log'), 'utf8').split('\n').slice(-12).join('\n')}`, ok: false };
        await new Promise(ok => setTimeout(ok, 100));
    }
    const s = session(dir, opts.session);
    if (!s) return { text: `play: the session did not start within a minute (see ${relative(dir, join(outDir, 'daemon.log'))})`, ok: false };
    return post(s.port, '/run', { script: '' });
}

/** Run steps in a workspace's session, opening one first when none is. */
export async function runPlay(workspace: string, root: string, script: string, opts: PlayOptions = {}): Promise<{ text: string; ok: boolean }> {
    const dir = resolve(workspace);
    let s = session(dir, opts.session), opening = '';
    if (!s) { const r = await startPlay(dir, root, opts); if (!r.ok) return r; opening = `${r.text.split('\n').filter(l => !l.startsWith('—')).join('\n')}\n`; s = session(dir, opts.session); }
    if (!s) return { text: 'play: no session', ok: false };
    const r = await post(s.port, '/run', { script });
    return { text: opening + r.text, ok: r.ok };
}
