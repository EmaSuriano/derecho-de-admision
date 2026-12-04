import { build, type BuildOptions } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync, copyFileSync, existsSync, mkdtempSync, readdirSync, lstatSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep, relative } from 'node:path';
import { bake, expandIncludes, writeBake, type Manifest } from './bake.js';
import { loadCatalogueWithArtifacts } from './catalogue.js';
import { buildWorkers } from './build-workers.js';
import { deterministicMath } from './deterministic-math.js';
import { portableRuntime } from './portable-runtime.js';
import { validateGame, ReleaseValidationError } from './validate-game.js';

const TRACKING = '.phaser-ae-output.json';
const RESERVED = new Set(['game.js', 'index.html', 'build.json', TRACKING, 'box3d-core.mjs', 'physics2d-core.mjs', 'text-shaper.wasm']);
/* the text shaper, which a game with typography fetches from beside game.js (portable-runtime.ts) */
const SHAPER = 'engine/vendor/typography/dist/text-shaper.wasm';
const digest = (file: string): string => createHash('sha256').update(readFileSync(file)).digest('hex');
function safePath(path: string): boolean {
    return !!path && !path.startsWith('/') && !path.includes('\\') && !path.includes(':') && path.split('/').every(p => p !== '..' && p !== '.' && p !== '');
}
function inspectTarget(outdir: string, path: string): void {
    let cursor = outdir;
    for (const part of ['', ...path.split('/')]) {
        if (part) cursor = join(cursor, part);
        const stat = lstatSync(cursor, { throwIfNoEntry: false });
        if (!stat) continue;
        if (stat.isSymbolicLink()) throw new Error(`build: refusing output symlink ${cursor}`);
        if (cursor !== join(outdir, path) && !stat.isDirectory()) throw new Error(`build: output parent is not a directory: ${cursor}`);
    }
}
function publish(stage: string, outdir: string): void {
    inspectTarget(outdir, TRACKING);
    const tracking = join(outdir, TRACKING);
    let previous: Record<string, string> = {};
    if (existsSync(tracking)) {
        const data = JSON.parse(readFileSync(tracking, 'utf8')) as { version?: number; files?: Record<string, string> };
        if (data.version !== 1 || !data.files || typeof data.files !== 'object' || Array.isArray(data.files)) throw new Error('build: invalid output tracking; use a new output directory');
        previous = data.files;
        for (const [path, hash] of Object.entries(previous)) if (!safePath(path) || path === TRACKING || !/^[a-f0-9]{64}$/.test(hash)) throw new Error('build: invalid managed output entry; use a new output directory');
    }
    const next: Record<string, string> = Object.create(null);
    const walk = (dir: string): void => { for (const item of readdirSync(dir, { withFileTypes: true })) { const file = join(dir, item.name); if (item.isDirectory()) walk(file); else next[relative(stage, file).split(sep).join('/')] = digest(file); } };
    walk(stage);
    // Check everything before changing anything: user files, including modified generated files, survive.
    for (const path of new Set([...Object.keys(previous), ...Object.keys(next)])) {
        inspectTarget(outdir, path);
        const target = join(outdir, path);
        if (!existsSync(target)) continue;
        if (!lstatSync(target).isFile() || !Object.hasOwn(previous, path)) throw new Error(`build: output conflicts with an unmanaged file: ${path}; move it or choose a new output directory`);
        if (digest(target) !== previous[path]) throw new Error(`build: generated file was modified: ${path}; move it aside before rebuilding`);
    }
    mkdirSync(outdir, { recursive: true });
    for (const path of Object.keys(previous)) if (!Object.hasOwn(next, path)) rmSync(join(outdir, path), { force: true });
    for (const path of Object.keys(next)) { const target = join(outdir, path); mkdirSync(dirname(target), { recursive: true }); copyFileSync(join(stage, path), target); }
    writeFileSync(tracking, JSON.stringify({ version: 1, files: next }, null, 2) + '\n');
}

/**
 * The esbuild options of a game's bundle: one browser module, with the kernel's deterministic maths in place of the
 * engine's own. Smoke rebuilds with exactly these for its source map, so they live in one place.
 */
export function gameBundle(dir: string, outfile: string, root: string): BuildOptions {
    const maths = deterministicMath();
    return { entryPoints: [join(dir, 'main.ts')], nodePaths: [join(root, 'node_modules')], outfile, bundle: true, format: 'esm', target: 'es2022', loader: { '.wasm': 'binary' }, inject: maths.inject, plugins: [portableRuntime(root), ...maths.plugins] };
}

/** An independently hostable game; assets are explicit, never the whole repository library. With no catalogue given,
 *  the checkout's packs, with any published pack the workspace acquired (`node_modules/@phaser-ae`) in place of its own. */
export async function buildGame(dir: string, outdir: string, root: string, acquiredCatalogue?: Map<string, import('./catalogue.js').PackEntry>): Promise<void> {
    dir = resolve(dir); outdir = resolve(outdir);
    if (outdir === dir || dir.startsWith(outdir + sep)) throw new Error('build: output must not contain the source workspace');
    let manifest: Manifest;
    try { manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as Manifest; }
    catch (error) { throw new ReleaseValidationError([{ file: 'manifest.json', line: 1, rule: 'manifest', pack: null, message: String(error), correction: 'Provide a valid JSON manifest.' }]); }
    const catalogue = acquiredCatalogue ?? loadCatalogueWithArtifacts(join(root, 'engine/packs'), join(dir, 'node_modules/@phaser-ae'));
    try { writeBake(dir, bake(manifest, catalogue, { kernelDocs: join(root, 'engine/kernel/docs/kernel.md'), conventions: join(root, 'docs/reference/CONVENTIONS.md') }), root); }
    catch (error) { const message = error instanceof Error ? error.message : String(error); throw new ReleaseValidationError([{ file: 'manifest.json', line: 1, rule: 'composition', pack: Array.isArray(manifest?.packs) ? manifest.packs.find(b => b && typeof b.id === 'string' && message.includes(b.id))?.id ?? null : null, message, correction: 'Use the selected pack schema and renderer-capabilities contract to correct the manifest.' }]); }
    for (const asset of manifest.assets ?? []) {
        if (!safePath(asset)) throw new Error(`build: asset path must be relative without traversal: ${asset}`);
        if (RESERVED.has(asset.split('/')[0]!.toLowerCase()) || asset.split('/')[0]!.toLowerCase() === 'workers') throw new Error(`build: asset path is reserved for generated artifacts: ${asset}`);
        if (/\.(ttf|otf|ttc|otc)$/i.test(asset)) throw new Error(`build: source font ${asset} must be baked and published as a GLB before building`);
    }
    const destination = outdir;
    // A bundle's packs (core-2d's) are composed like the manifest's own: check, bundle and record them all.
    manifest = { ...manifest, packs: expandIncludes(manifest.packs, catalogue).packs };
    validateGame(dir, root, catalogue, manifest.packs.map(b => b.id));
    outdir = mkdtempSync(join(tmpdir(), 'phaser-ae-build-'));
    try {
        const result = await build({ ...gameBundle(dir, join(outdir, 'game.js'), root), metafile: true });
        await buildWorkers(manifest.packs.map(b => b.id), catalogue, outdir);
        // The text shaper beside game.js: the engine's, for typography from the checkout; the package's own, for a
        // typography package the game downloaded (it loads the shaper from beside its code, which is game.js now).
        const bundled = Object.keys(result.metafile!.inputs).map(file => file.replaceAll('\\', '/'));
        const packaged = bundled.find(file => `/${file}`.includes('/node_modules/@phaser-ae/typography/dist/'));
        const shaper = packaged ? join(resolve(dirname(packaged)), 'text-shaper.wasm') : bundled.some(file => file.endsWith('packs/look/typography/src/portable-wasm.ts')) ? join(root, SHAPER) : null;
        if (shaper) copyFileSync(shaper, join(outdir, 'text-shaper.wasm'));
        for (const asset of manifest.assets ?? []) {
            const source = existsSync(join(dir, asset)) ? join(dir, asset) : join(root, 'examples', asset);
            const target = join(outdir, asset); mkdirSync(dirname(target), { recursive: true }); copyFileSync(source, target);
        }
        const title = manifest.name.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
        // THE PAGE IS THE LETTERBOX. The kernel sizes a letterboxed canvas to fit inside `#game` and leaves placing
        // it to the page, so `#game` centers it (a portrait game on a wide window sits in the middle, not at the
        // left) and the bars are the game's clear color, opaque, rather than the browser's white. `margin:auto`
        // rather than flex alignment: a canvas bigger than the window (a `fixed` screen) then pins to the corner
        // instead of losing both edges. Only a hex color reaches the CSS; anything else gets the kernel's default.
        const hex = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(manifest.screen?.background ?? '')?.[0];
        const background = hex ? hex.slice(0, hex.length > 5 ? 7 : 4) : '#14171c';
        writeFileSync(join(outdir, 'index.html'), `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${title}</title><style>html,body,#game{margin:0;width:100%;height:100%;overflow:hidden;background:${background}}#game{display:flex}canvas{display:block;flex:none;margin:auto}</style></head><body><div id="game"></div><script type="module" src="./game.js"></script></body></html>\n`);
        // Build provenance contains relative source paths and exact locked pack versions, no timestamp.
        const inputs = [...Object.keys(result.metafile!.inputs), ...(shaper ? [relative(process.cwd(), shaper).replaceAll('\\', '/')] : [])].sort();
        const sources = Object.fromEntries(inputs.filter(file => existsSync(resolve(file))).map(file => [file.replaceAll('\\', '/'), digest(resolve(file))]));
        for (const b of manifest.packs) { const entry = catalogue.get(b.id)!; for (const file of [join(entry.dir, 'pack.json'), join(entry.dir, 'schema.json'), ...Object.values(entry.workers ?? {}).map(f => join(entry.dir, f))]) if (existsSync(file)) sources[relative(root, file).replaceAll('\\', '/')] = digest(file); }
        for (const file of readdirSync(join(root, 'engine/bakery/src')).filter(f => f.endsWith('.ts'))) sources[`engine/bakery/src/${file}`] = digest(join(root, 'engine/bakery/src', file));
        const outputs: Record<string, string> = {};
        const hashOutputs = (path: string) => { for (const entry of readdirSync(path, { withFileTypes: true })) { const file = join(path, entry.name); if (entry.isDirectory()) hashOutputs(file); else outputs[relative(outdir, file).replaceAll('\\', '/')] = digest(file); } }; hashOutputs(outdir);
        const sourceIdentity = createHash('sha256').update(JSON.stringify(sources)).update(readFileSync(join(dir, 'manifest.json'))).digest('hex');
        writeFileSync(join(outdir, 'build.json'), JSON.stringify({ name: manifest.name, sourceIdentity, sources, outputs, checks: { composition: 'passed', typecheck: 'passed', gameGate: 'passed', bundle: 'passed', browser: 'not-run', playthrough: 'not-run', performance: 'not-run' }, packs: manifest.packs.map(b => ({ id: b.id, version: catalogue.get(b.id)!.version, ...(catalogue.get(b.id)!.artifactHash ? { artifactHash: catalogue.get(b.id)!.artifactHash } : {}) })), assets: manifest.assets ?? [], inputs }, null, 2) + '\n');
        publish(outdir, destination);
    } finally { rmSync(outdir, { recursive: true, force: true }); }
}
