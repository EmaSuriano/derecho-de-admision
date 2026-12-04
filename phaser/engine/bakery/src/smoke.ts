// bake smoke: build a game exactly as `build` does, run it headless for a few simulated seconds, play it like a
// careless player (random taps, taps on ui widgets, swipes, keys), and say in a few lines whether it holds up:
// the scenes it reached and when, the errors it threw, the assets it could not find, and what was left alive.
//
// It cannot say how the game looks, sounds or feels: headless, pictures and sound are blank and nothing is
// drawn. It says whether the code runs, and runs past its first scene.
import { build, transform } from 'esbuild';
import { Worker } from 'node:worker_threads';
import { SourceMap } from 'node:module';
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Manifest } from './bake.js';
import { buildGame, gameBundle } from './build-game.js';
import { ReleaseValidationError } from './validate-game.js';
import type { RawError, RunnerInput, RunnerResult } from './smoke-runner.js';

/** How long to play, and the seed for the player's taps and keys. */
export interface SmokeOptions {
    /** Simulated seconds of play. Default 30. */ seconds?: number;
    /** Seeds the player: the same seed plays the same taps and keys. Default 1. */ seed?: number;
    /** Real seconds without a frame before the game counts as hung. Default 30. */ stallSeconds?: number;
}

/** One distinct error: what it said, where in the game's own source, and how often. */
export interface SmokeError {
    /** The first line of the message. */ message: string;
    /** frame, boot (main.ts), input, promise (an unhandled rejection), timer, uncaught, console.error, or hang. */ source: string;
    /** How many times it happened. */ count: number;
    /** Simulated seconds when it first happened. */ at: number;
    /** The first stack frame in the game's own files (else the first known frame): `scenes/Play.ts:12 in enter`. */ where: string | null;
    /** The frame that threw, when that is not `where` (inside a pack or the kernel). */ thrownIn: string | null;
}

/** What a smoke run found. `--json` prints this. */
export interface SmokeReport {
    /** The manifest's name. */ game: string;
    /** No errors, at least one frame, the game became ready, and the first scene was left (unless the game starts in `play`). */ pass: boolean;
    /** Why it failed, in a few words each; empty on a pass. */ why: string[];
    /** Simulated seconds asked for. */ seconds: number;
    /** The player's seed. */ seed: number;
    /** Real seconds to build. */ buildSeconds: number;
    /** Real seconds to play. */ playSeconds: number;
    /** When the build failed: its findings, as `build` reports them. */ build: { file: string; line: number; message: string }[] | null;
    /** Fixed steps the game simulated. */ frames: number;
    /** Simulated seconds until the game was ready (`game.ready`): null if it never was, or for an engine without it. */ readyAt: number | null;
    /** Scenes in the order first entered: simulated seconds of the first entry, and how many entries. */ scenes: { name: string; at: number; entries: number }[];
    /** The scene stack at the end. */ endStack: string[];
    /** Distinct errors, most frequent first. */ errors: SmokeError[];
    /** Errors counted with every repeat. */ errorTotal: number;
    /** When a frame first threw: in a browser the frame loop stops there. */ frameThrewAt: number | null;
    /** Loads that failed; keys asked for and never loaded; files the game fetched that the build does not hold. */ assets: { failed: { key: string; error: string }[]; neverLoaded: string[]; notInBuild: string[] };
    /** Live objects at the end, per layer. */ objects: Record<string, number>;
    /** What the player did. */ input: { taps: number; widgetTaps: number; swipes: number; keys: number };
    /** Anything else worth a line: downloads, a main.ts still waiting. */ notes: string[];
}

const inside = (base: string, file: string): boolean => { const r = relative(base, file); return r !== '' && !r.startsWith('..') && !isAbsolute(r); };
const secs = (ms: number): number => Math.round(ms / 100) / 10;

/** Build `workspace` into a temporary folder, play it headless, and report. Never throws for the game's faults. */
export async function smoke(workspace: string, root: string, opts: SmokeOptions = {}): Promise<SmokeReport> {
    const dir = resolve(workspace), seconds = opts.seconds ?? 30, seed = opts.seed ?? 1;
    let manifest: Partial<Manifest> = {};
    try { manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as Manifest; } catch { /* the build says why */ }
    const report: SmokeReport = {
        game: manifest.name ?? dir, pass: false, why: [], seconds, seed, buildSeconds: 0, playSeconds: 0, build: null, frames: 0, readyAt: null, scenes: [], endStack: [],
        errors: [], errorTotal: 0, frameThrewAt: null, assets: { failed: [], neverLoaded: [], notInBuild: [] }, objects: {}, input: { taps: 0, widgetTaps: 0, swipes: 0, keys: 0 }, notes: [],
    };
    // The real path: the worker's stacks name game.js by it (macOS's tmpdir is a symlink).
    const tmp = realpathSync(mkdtempSync(join(tmpdir(), 'phaser-ae-smoke-'))), out = join(tmp, 'out'), gameFile = join(out, 'game.js');
    try {
        const t0 = performance.now();
        try { await buildGame(dir, out, root); }
        catch (error) {
            report.build = error instanceof ReleaseValidationError ? error.diagnostics.map(d => ({ file: d.file, line: d.line, message: `[${d.rule}] ${d.message}` })) : [{ file: 'manifest.json', line: 1, message: error instanceof Error ? error.message : String(error) }];
            report.why.push('the build failed');
            return report;
        }
        report.buildSeconds = secs(performance.now() - t0);
        const where = locator(dir, root, out, gameFile, await sourceMap(dir, out, root));
        const t1 = performance.now();
        const screen = manifest.screen ?? { width: 720, height: 1280 };
        const run = await play(join(tmp, 'runner.mjs'), { gameFile, outDir: out, root, cacheDir: join(root, 'node_modules/.cache/phaser-ae-smoke'), seconds, seed, width: screen.width, height: screen.height }, opts.stallSeconds ?? 30);
        report.playSeconds = secs(performance.now() - t1);
        const r = run.result;
        if (r) {
            Object.assign(report, { frames: r.steps, readyAt: r.readyAt, scenes: r.scenes, endStack: r.stack, errorTotal: r.errorTotal, frameThrewAt: r.frameThrewAt, objects: r.objects, input: r.input });
            report.errors = r.errors.map(e => ({ message: e.message, source: e.source, count: e.count, at: Math.round(e.at * 100) / 100, ...where(e) })).sort((a, b) => b.count - a.count);
            report.assets = { failed: r.assetFailures, neverLoaded: r.missingKeys, notInBuild: r.notInBuild };
            if (r.started && !r.mainDone && !run.hung) report.notes.push('main.ts was still waiting on a top-level await at the end');
            const fetched = r.downloads.filter(d => d.from === 'network'), failed = r.downloads.filter(d => d.from === 'failed');
            if (fetched.length) report.notes.push(`downloaded once and cached: ${fetched.slice(0, 3).map(d => d.url).join(', ')}${fetched.length > 3 ? ` (+${fetched.length - 3})` : ''}`);
            if (failed.length) report.notes.push(`could not download (offline?): ${failed.slice(0, 3).map(d => d.url).join(', ')}${failed.length > 3 ? ` (+${failed.length - 3})` : ''}`);
        }
        if (run.hung) {
            const at = r?.time ?? 0, scene = r?.stack.at(-1);
            report.errors.unshift({ message: `the game stopped answering for ${opts.stallSeconds ?? 30}s${r?.started ? ` at ${at.toFixed(2)}s${scene ? ` in "${scene}"` : ''}` : ' while main.ts loaded'}: an endless loop?`, source: 'hang', count: 1, at, where: null, thrownIn: null });
            report.errorTotal++;
        }
        if (run.crash) report.notes.push(`the smoke runner itself failed: ${run.crash.split('\n')[0]}`);
        if (report.errors.length) report.why.push(report.errors.length === 1 ? 'an error' : `${report.errors.length} different errors`);
        if (!r?.started) report.why.push('main.ts never reached game.start()');
        else if (report.frames === 0) report.why.push('no frame ran');
        else if (!report.scenes.length) report.why.push('no scene was ever entered');
        // A game that never becomes ready cannot be played: random taps on a loading screen are not a pass.
        else if (r.knowsReady && r.readyAt === null) report.why.push(`never became ready${r.notReady.length ? ` (${r.notReady.join('; ')})` : ''}`);
        // A title that never gives way to play is the fault this catches; a game that starts in `play` is already playing.
        else if (!r.leftFirst && report.scenes[0]!.name !== 'play') report.why.push(`never left "${report.scenes[0]!.name}"`);
        if (run.crash && !r) report.why.push('the smoke runner failed');
        report.pass = report.why.length === 0;
        return report;
    } finally { rmSync(tmp, { recursive: true, force: true }); }
}

/**
 * The same bundle again, with a source map, to turn game.js positions back into the game's own files and lines.
 * These are `buildGame`'s esbuild options (`gameBundle`); if they drifted the outputs would differ, and errors would be placed by module name only.
 */
async function sourceMap(dir: string, out: string, root: string): Promise<SourceMap | null> {
    try {
        const r = await build({ ...gameBundle(dir, join(out, 'game.js'), root), sourcemap: 'external', sourcesContent: false, write: false, logLevel: 'silent' });
        const js = r.outputFiles.find(f => f.path.endsWith('.js')), map = r.outputFiles.find(f => f.path.endsWith('.map'));
        if (!js || !map || js.text !== readFileSync(join(out, 'game.js'), 'utf8')) return null;
        return new SourceMap(JSON.parse(map.text) as ConstructorParameters<typeof SourceMap>[0]);
    } catch { return null; }
}

/** Turns an error's bundle stack into `where` (the first frame in the game's own files) and `thrownIn`. */
function locator(dir: string, root: string, out: string, gameFile: string, map: SourceMap | null): (e: RawError) => { where: string | null; thrownIn: string | null } {
    // Without a map: esbuild heads each module with a `// path` comment, which names the file at least.
    const modules: { line: number; file: string }[] = [];
    if (!map) readFileSync(gameFile, 'utf8').split('\n').forEach((text, i) => { const m = /^\/\/ (\S+\.(?:[cm]?[jt]sx?|json))$/.exec(text); if (m) modules.push({ line: i + 1, file: resolve(m[1]!) }); });
    const moduleAt = (line: number): string | null => { let found: string | null = null; for (const m of modules) { if (m.line > line) break; found = m.file; } return found; };
    // Map sources are relative to game.js; a plugin's virtual module (`portable-runtime:node-module`) is named as it is.
    const source = (s: string): string => s.startsWith('file://') ? fileURLToPath(s) : isAbsolute(s) || /^[\w-]+:/.test(s) ? s : resolve(out, s);
    const show = (f: { fn: string | null; file: string; line: number }): string => `${inside(dir, f.file) ? relative(dir, f.file) : inside(root, f.file) ? relative(root, f.file) : f.file}${f.line ? `:${f.line}` : ''}${f.fn ? ` in ${f.fn}` : ''}`;
    const own = (file: string): boolean => inside(dir, file) && !/^(engine\.ts|node_modules|docs)\b/.test(relative(dir, file));
    return e => {
        const frames: { fn: string | null; file: string; line: number }[] = [];
        for (const text of e.stack.split('\n')) {
            const m = /^\s*at (?:(.*?) \()?(.*?):(\d+):(\d+)\)?$/.exec(text);
            if (!m) continue;
            const file = m[2]!.startsWith('file://') ? fileURLToPath(m[2]!) : m[2]!, line = Number(m[3]), col = Number(m[4]);
            const fn = m[1]?.replace(/^(async |new )/, '').replace(/^Object\./, '') ?? null;
            if (resolve(file) === gameFile) {
                const entry = map?.findEntry(line - 1, col - 1);
                if (entry && 'originalSource' in entry) frames.push({ fn, file: source(entry.originalSource), line: entry.originalLine + 1 });
                else frames.push({ fn, file: moduleAt(line) ?? gameFile, line: modules.length ? 0 : line });
            } else if (!file.startsWith('node:') && !/runner\.mjs$/.test(file)) frames.push({ fn, file, line });
        }
        const mine = frames.find(f => own(f.file)), top = frames[0];
        return { where: mine ? show(mine) : top ? show(top) : null, thrownIn: mine && top && top !== mine ? show(top) : null };
    };
}

/**
 * Run the built game in a worker; a worker that stops answering is terminated. The runner is compiled to plain
 * JavaScript first and the worker starts without the TypeScript loader, which would otherwise re-transform game.js
 * (moving every line the source map points at).
 */
async function play(runner: string, input: RunnerInput, stallSeconds: number): Promise<{ result: RunnerResult | null; hung: boolean; crash: string | null }> {
    const source = fileURLToPath(new URL('./smoke-runner.ts', import.meta.url));
    writeFileSync(runner, (await transform(readFileSync(source, 'utf8'), { loader: 'ts', format: 'esm', target: 'es2022', sourcefile: source })).code);
    return new Promise(done => {
        const worker = new Worker(runner, { workerData: input, stdout: true, stderr: true, execArgv: [] });
        let result: RunnerResult | null = null, finished = false, hung = false, crash: string | null = null, timer: ReturnType<typeof setTimeout> | undefined;
        const stderr: string[] = [];
        worker.stdout.resume();
        worker.stderr.on('data', (d: Buffer) => { stderr.push(String(d)); if (stderr.length > 40) stderr.shift(); });
        const arm = (): void => { clearTimeout(timer); timer = setTimeout(() => { hung = true; void worker.terminate(); }, stallSeconds * 1000); };
        worker.on('message', (m: { type: 'progress' | 'done'; result: RunnerResult }) => {
            result = m.result;
            if (m.type === 'done') { finished = true; clearTimeout(timer); void worker.terminate(); } else arm();
        });
        worker.on('error', (error: unknown) => { crash = error instanceof Error ? error.stack ?? error.message : String(error); });
        worker.on('exit', () => {
            clearTimeout(timer);
            if (!finished && !hung && !crash) crash = stderr.join('').trim().split('\n').slice(-3).join(' ') || 'the runner stopped before the end';
            done({ result, hung, crash });
        });
        arm();
    });
}

/** The report in at most about 40 lines: the verdict, the scenes, the errors (capped), the assets, the play. */
export function formatReport(r: SmokeReport): string {
    const lines: string[] = [];
    const list = <T>(items: T[], n: number, show: (x: T) => string): string => items.slice(0, n).map(show).join(', ') + (items.length > n ? `, +${items.length - n} more` : '');
    lines.push(`${r.pass ? 'PASS' : 'FAIL'} ${r.game}${r.why.length ? `: ${r.why.join('; ')}` : ''}`);
    if (r.build) {
        for (const d of r.build.slice(0, 12)) lines.push(`  ${d.file}:${d.line}  ${d.message.split('\n')[0]!.slice(0, 200)}`);
        if (r.build.length > 12) lines.push(`  +${r.build.length - 12} more; run build for all of them`);
        return lines.join('\n');
    }
    lines.push(`scenes: ${r.scenes.length ? list(r.scenes, 12, s => `${s.name} ${s.at.toFixed(2)}s${s.entries > 1 ? ` ×${s.entries}` : ''}`).replaceAll(', ', ' → ') : 'none'}${r.endStack.length > 1 ? ` (at the end: ${r.endStack.join(' > ')})` : ''}`);
    lines.push(r.readyAt !== null ? `ready after ${r.readyAt.toFixed(2)}s` : 'ready: never');
    if (!r.errors.length) lines.push('errors: none');
    else {
        lines.push(`errors: ${r.errors.length} different, ${r.errorTotal} in all`);
        for (const e of r.errors.slice(0, 8)) {
            lines.push(`  ${e.count}× ${e.message.slice(0, 180)}  [${e.source}${e.count === 1 || e.at > 0 ? `, ${e.at.toFixed(2)}s` : ''}]`);
            if (e.where) lines.push(`      at ${e.where}${e.thrownIn ? ` (thrown in ${e.thrownIn})` : ''}`);
        }
        if (r.errors.length > 8) lines.push(`  +${r.errors.length - 8} more different errors (--json lists them)`);
        if (r.frameThrewAt !== null) lines.push(`a frame threw at ${r.frameThrewAt.toFixed(2)}s: in a browser the game stops there`);
    }
    const a = r.assets, asset: string[] = [];
    if (a.failed.length) asset.push(`failed to load: ${list(a.failed, 6, f => `${f.key} (${f.error.slice(0, 80)})`)}`);
    if (a.neverLoaded.length) asset.push(`asked for, never loaded: ${list(a.neverLoaded, 6, k => k)}`);
    if (a.notInBuild.length) asset.push(`not in the build (list them in manifest.assets): ${list(a.notInBuild, 6, k => k)}`);
    lines.push(`assets: ${asset.length ? asset.join('; ') : 'no failures'}`);
    const i = r.input, n = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;
    lines.push(`played ${r.seconds}s (seed ${r.seed}): ${n(r.frames, 'frame')}; ${n(i.taps, 'tap')}${i.widgetTaps ? ` (${i.widgetTaps} on ui widgets)` : ''}, ${n(i.swipes, 'swipe')}, ${n(i.keys, 'key')}`);
    const layers = Object.entries(r.objects).sort((x, y) => y[1] - x[1]);
    lines.push(`objects at the end: ${r.errors.some(e => e.source === 'hang') ? 'not counted (the game hung)' : layers.length ? list(layers, 10, ([l, c]) => `${l} ${c}`) : 'none'}`);
    for (const n of r.notes.slice(0, 4)) lines.push(`note: ${n}`);
    lines.push(`took ${r.buildSeconds}s to build, ${r.playSeconds}s to play`);
    return lines.join('\n');
}
