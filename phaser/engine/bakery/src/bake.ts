import { mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PackEntry } from './catalogue.js';
import { validatePackOptions, validateManifest } from './schema.js';

/** The kernel this bakery belongs to, which a game's lock records. */
const KERNEL_VERSION = (JSON.parse(readFileSync(fileURLToPath(new URL('../../kernel/package.json', import.meta.url)), 'utf8')) as { version: string }).version;

/** What the planner writes. Deterministic input to a deterministic step. */
export interface Manifest {
    name: string;
    screen: { width: number; height: number; fit: 'letterbox' | 'height' | 'fill' | 'fixed'; pixelArt?: boolean; dprCap?: number; background?: string };
    seed?: number;
    /** Hidden-page simulation policy; default continue. */
    backgroundPolicy?: 'continue' | 'pause';
    step?: number;
    /** Seconds of input muted on every scene entry. Default 0.25; 0 turns it off. */
    inputGrace?: number;
    /** The texture atlas's side in pixels. Default 2048; raise it (4096) only when the art needs it. */
    atlas?: number;
    /** Files copied into a standalone build, relative to this workspace or examples/. */
    assets?: string[];
    packs: { id: string; version?: string; options?: Record<string, unknown> }[];
}

/** A bake: engine.ts, the docs pack, the composed order, the lock, each acquired pack's package hash, and where the
 *  types are of each composed pack the engine has itself (its source). A package the game downloaded isn't in `types`:
 *  it is in the game's own node_modules, where TypeScript and esbuild both find it by name. */
export interface BakeResult { engineTs: string; docs: Record<string, string>; order: string[]; lock: Record<string, string>; artifacts: Record<string, string>; types: Record<string, string> }

const mdLink = /(!?\[[^\]]+\])\(([^)]+)\)/g;

/** Source references can point outside a composed game's small docs pack. */
function packReferenceLinks(body: string, source: string, packed: Map<string, string>, knownPacks: Map<string, string>): string {
    return body.replace(mdLink, (whole, label: string, target: string) => {
        if (target.startsWith('#') || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(target)) return whole;
        const [path, fragment] = target.split('#', 2);
        if (!path) return whole;
        const absolute = resolve(dirname(source), path);
        const local = packed.get(absolute);
        if (local) return `${label}(${local}${fragment ? `#${fragment}` : ''})`;
        if (label.startsWith('!')) throw new Error(`bake: image ${target} from ${source} is not in the docs pack`);
        const pack = knownPacks.get(absolute);
        return pack ? `${label.slice(1, -1)} (in the ${pack} pack's page; this game doesn't compose it)` : label.slice(1, -1);
    });
}

/** Every relative Markdown target must be present in the generated pack. */
export function validateDocsPack(docs: Record<string, string>): void {
    const base = '/phaser-ae-docs-pack';
    for (const [name, body] of Object.entries(docs)) {
        for (const match of body.matchAll(mdLink)) {
            const target = match[2]!;
            if (target.startsWith('#') || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(target)) continue;
            const path = target.split('#', 1)[0]!;
            const destination = relative(base, resolve(base, dirname(name), path)).split('\\').join('/');
            if (!destination || destination.startsWith('../') || !Object.hasOwn(docs, destination)) {
                throw new Error(`bake: docs/${name} links to missing ${target}`);
            }
        }
    }
}

const AXIS_RANK: Record<PackEntry['axis'], number> = { backend: 0, world: 1, rig: 2, capability: 3 };

/**
 * A bundle (a pack with `includes`: core-2d, core-3d, core-vector) brings its packs with it: each goes in before
 * the bundle, in the bundle's order, with the bundle's `includeOptions` for it, unless the manifest names it itself
 * (then the manifest's entry, options and place stand). An included backend is left out when the manifest names a
 * backend, an included world when the manifest names a world of the same kind (world-topdown in place of core-2d's
 * world-side), and an included rig when the manifest names a rig (rig-fps in place of core-3d's rig-orbit). A
 * replacement the manifest names after the bundle takes the place of the pack it replaces, because order is
 * meaning: the first world's first layer is where an object with no layer goes, so core-vector's wrapping
 * world-side must stay ahead of its screen layers. Returns the packs to compose and the ids that came from a bundle.
 */
export function expandIncludes(packs: Manifest['packs'], cat: Map<string, PackEntry>): { packs: Manifest['packs']; included: Set<string> } {
    const entries = packs.map(b => cat.get(b.id));
    /** Does the manifest's pack `n` stand in for the included pack `id` (catalogue entry `e`)? */
    const standsIn = (n: number, id: string, e: PackEntry): boolean => {
        const x = entries[n];
        return packs[n]!.id === id || (!!x && x.axis === e.axis && (e.axis === 'backend' || e.axis === 'rig' || (e.axis === 'world' && !!e.kind && x.kind === e.kind)));
    };
    const out: Manifest['packs'] = [], included = new Set<string>(), placed = new Set<number>();
    packs.forEach((b, i) => {
        if (placed.has(i)) return;
        for (const id of entries[i]?.includes ?? []) {
            if (included.has(id)) continue;
            const e = cat.get(id);
            if (!e) throw new Error(`bake: ${b.id} includes "${id}", which is not in the catalogue`);
            if (packs.some((_, n) => n < i && standsIn(n, id, e))) continue;               // named before the bundle: already in place
            const later = packs.findIndex((_, n) => n > i && !placed.has(n) && standsIn(n, id, e));
            if (later >= 0) { out.push(packs[later]!); placed.add(later); continue; }   // named after it: into this place
            const options = entries[i]?.includeOptions?.[id];
            out.push(options ? { id, options } : { id }); included.add(id);
        }
        out.push(b); placed.add(i);
    });
    return { packs: out, included };
}

/**
 * Game code is strict TypeScript without two of the engine's flags. `noUncheckedIndexedAccess` and
 * `exactOptionalPropertyTypes` cost a build round trip in 11 of 13 measured agent builds and left 22–70 `x[i]!`
 * per game, for little safety in game code. The engine's own sources keep them.
 */
export const GAME_COMPILER_OPTIONS = { noUncheckedIndexedAccess: false, exactOptionalPropertyTypes: false } as const;

/**
 * How a game's TypeScript finds the engine wherever the game lives (inside a checkout, or beside a release in a CLI
 * folder): the kernel and the engine's own packs by name (`types`: a pack's id → its types entry), and the engine's
 * type roots. The build's check (validate-game.ts) and the tsconfig.json every bake writes into a game both use it, so
 * a plain `tsc -p <game>` checks what the build checks. esbuild reads that tsconfig's paths too, so a pack the game
 * downloaded (whose types entry is a .d.ts) is left to the game's node_modules. Absolute paths.
 */
export function gameResolution(root: string, types: Record<string, string>): { module: 'ESNext'; moduleResolution: 'Bundler'; paths: Record<string, string[]>; typeRoots: string[] } {
    const paths: Record<string, string[]> = { '@phaser-ae/kernel': [join(root, 'engine/kernel/src/index.ts')], '@phaser-ae/kernel/*': [join(root, 'engine/kernel/src/*.ts')] };
    for (const [id, file] of Object.entries(types)) paths[`@phaser-ae/${id}`] = [file];
    return { module: 'ESNext', moduleResolution: 'Bundler', paths, typeRoots: [join(root, 'node_modules/@types'), join(root, 'node_modules')] };
}

/**
 * Validate and order the manifest, generate engine.ts and the docs pack.
 * Refuses loudly: unknown pack, duplicate, no backend, two backends, a world
 * the backend cannot draw, a requirement not composed before its dependant.
 */
export function bake(m: Manifest, cat: Map<string, PackEntry>, paths: { kernelDocs: string; conventions: string }): BakeResult {
    validateManifest(m);
    const { packs, included } = expandIncludes(m.packs, cat);
    const entries = packs.map((b, index) => {
        const e = cat.get(b.id);
        if (!e) throw new Error(`bake: unknown pack "${b.id}". The catalogue has: ${[...cat.keys()].join(', ')}`);
        if (b.version && b.version !== e.version) throw new Error(`bake: ${b.id} requested version ${b.version}, but ${e.version} is installed`);
        validatePackOptions(e, b.options === undefined ? {} : b.options, `packs[${index}].options`);
        return { e, options: b.options ?? {} };
    });
    const ids = entries.map(x => x.e.id);
    const dup = ids.find((id, i) => ids.indexOf(id) !== i);
    if (dup) throw new Error(`bake: "${dup}" is composed twice`);

    // order: backend → worlds → rigs → capabilities, manifest order within an axis (stable)
    const ordered = entries.map((x, i) => ({ ...x, i })).sort((a, b) => AXIS_RANK[a.e.axis] - AXIS_RANK[b.e.axis] || a.i - b.i);
    const backends = ordered.filter(x => x.e.axis === 'backend');
    if (backends.length !== 1) throw new Error(`bake: a manifest names exactly one backend; this one names ${backends.length} (${backends.map(b => b.e.id).join(', ') || 'none'})`);
    const backend = backends[0]!.e;
    const requested = backend.id === 'render-auto' ? backends[0]!.options['backend'] ?? 'auto' : backend.id.slice(7);
    const supported = (['webgpu', 'webgl2'] as const).filter(api => entries.every(({ e }) => !e.backends || e.backends.includes(api)));
    if (!supported.length || (requested !== 'auto' && !supported.includes(requested as 'webgpu' | 'webgl2'))) {
        throw new Error(`bake: incompatible backend ${String(requested)}; ${entries.filter(x => x.e.backends).map(x => `${x.e.id} requires ${x.e.backends!.join(' or ')}`).join('; ')}`);
    }
    const worlds = ordered.filter(x => x.e.axis === 'world');
    if (worlds.length === 0) throw new Error('bake: a manifest names at least one world');
    for (const w of worlds) {
        const missing = (w.e.needs ?? []).filter(n => !(backend.draws ?? []).includes(n));
        if (missing.length) throw new Error(`bake: ${w.e.id} needs [${missing.join(', ')}] which ${backend.id} does not draw (it draws [${(backend.draws ?? []).join(', ')}])`);
    }
    const seen: PackEntry[] = [];
    for (const x of ordered) {
        for (const req of x.e.requires ?? []) {
            // `world:2d` = a world of that kind; `backend:webgpu` = that backend (a shader-bound pack can never be composed into a canvas or DOM game)
            const ok = req.startsWith('world:') ? seen.some(s => s.axis === 'world' && s.kind === req.slice(6)) : req.startsWith('backend:') ? seen.some(s => s.axis === 'backend' && s.id === `render-${req.slice(8)}`) : seen.some(s => s.id === req);
            if (!ok) throw new Error(`bake: ${x.e.id} requires "${req}", which is not composed before it`);
        }
        seen.push(x.e);
    }

    // engine.ts
    const imp = ordered.map(x => `import { ${x.e.export} } from '@phaser-ae/${x.e.id}';`).join('\n');
    const uses = ordered.map(x => `    .use(${x.e.export}(${Object.keys(x.options).length ? JSON.stringify(x.options) : ''}))`).join('\n');
    const gameOpts = { ...m.screen, ...(m.backgroundPolicy ? { backgroundPolicy: m.backgroundPolicy } : {}), ...(m.seed !== undefined ? { seed: m.seed } : {}), ...(m.step !== undefined ? { step: m.step } : {}), ...(m.inputGrace !== undefined ? { inputGrace: m.inputGrace } : {}), ...(m.atlas !== undefined ? { atlas: m.atlas } : {}) };
    const workerEntries = ordered.flatMap(x => Object.keys(x.e.workers ?? {}).map(job => `${JSON.stringify(x.e.id + '/' + job)}: new URL('./workers/${x.e.id}-${job}.js', import.meta.url)`));
    const optionsSource = workerEntries.length ? `${JSON.stringify(gameOpts).slice(0, -1)}, "workers": { "entries": { ${workerEntries.join(', ')} } } }` : JSON.stringify(gameOpts);
    const engineTs = `// GENERATED by the bakery from manifest.json — do not edit. Composed: ${ordered.map(x => x.e.id).join(', ')}.
import { createGame } from '@phaser-ae/kernel';
${imp}

export const composed = createGame(${optionsSource})
${uses};

/** The whole visible API. A capability not listed above does not exist. */
export const game = composed.game;
export const signals = composed.signals;
/**
 * The type of an object: what spawn() returns, with every composed pack's data on it (h.fsm, h.collide …).
 * Its own \`data\` is the one thing it cannot know — each spawn() types that from the literal it was given:
 *   const ball = game.spawn({ …, data: { speed: 3 } });   // leave it INFERRED: ball.data.speed is a number
 *   function bounce(b: Obj<{ speed: number }>) { … }       // name the data wherever you name the type
 * A bare Obj is any object, and its data is Record<string, unknown>. Declare data shapes with \`type\`, not
 * \`interface\` — an interface has no index signature, so spawn() and every pack API refuse it. Never annotate as Handle.
 */
export type Obj<S extends Record<string, unknown> = Record<string, unknown>> = Omit<ReturnType<typeof game.spawn>, 'data'> & { data: S };
/**
 * A sprite: what spawn() returns. The same type as Obj, by the name every game engine uses:
 *   const cup = game.spawn({ id: 'cup', texture: 'cup', x: 640, y: 620 });   // sized by its picture
 *   function hit(c: Sprite<{ hp: number }>) { c.data.hp -= 1; if (c.data.hp <= 0) c.destroy(); }
 */
export type Sprite<S extends Record<string, unknown> = Record<string, unknown>> = Obj<S>;
/** The same type, by the name 3D code uses: what spawn({ mesh }) or spawn({ model }) returns. */
export type Mesh<S extends Record<string, unknown> = Record<string, unknown>> = Obj<S>;
/** The same type, by the name vector code uses: what spawn({ shape }) returns. */
export type Shape<S extends Record<string, unknown> = Record<string, unknown>> = Obj<S>;
/**
 * Procedural art, the long way: draws \`frames\` frames of w×h side by side on one OffscreenCanvas. Prefer
 * game.paint('crab', 28, 20, (ctx, i) => { … }, { frames: 2 }), which names the picture and sizes its sprites.
 */
export const sheet = (w: number, h: number, frames: number, draw: (g: OffscreenCanvasRenderingContext2D, i: number) => void): OffscreenCanvas => {
    const c = new OffscreenCanvas(Math.max(1, w * frames), Math.max(1, h));
    const g = c.getContext('2d')!;
    for (let i = 0; i < frames; i++) {
        g.save(); g.translate(i * w, 0); g.beginPath(); g.rect(0, 0, w, h); g.clip();
        draw(g, i);
        g.restore();
    }
    return c;
};
`;

    // docs pack: a bundle's page first, under its own name (make-a-2d-game.md); the kernel page, conventions, then one
    // page per composed pack in composed order, as reference
    const docs: Record<string, string> = {};
    const bundles = ordered.filter(x => x.e.includes?.length && x.e.docs && existsSync(join(x.e.dir, x.e.docs)));
    docs['00-kernel.md'] = readFileSync(paths.kernelDocs, 'utf8');
    docs['01-conventions.md'] = readFileSync(paths.conventions, 'utf8');
    const packedBySource = new Map<string, string>();
    const sourceByPacked = new Map<string, string>([['00-kernel.md', paths.kernelDocs], ['01-conventions.md', paths.conventions]]);
    const knownPacks = new Map([...cat.values()].filter(x => x.docs).map(x => [resolve(x.referenceSource ?? join(x.dir, x.docs!)), x.id]));
    ordered.forEach((x, i) => {
        const f = x.e.docs ? join(x.e.dir, x.e.docs) : null;
        const name = bundles.includes(x) ? x.e.docs!.split('/').pop()! : `${String(i + 2).padStart(2, '0')}-${x.e.id}.md`;
        docs[name] = f && existsSync(f) ? readFileSync(f, 'utf8') : `# ${x.e.id}\n\n${x.e.summary}\n`;
        if (f) { const source = x.e.referenceSource ?? f; packedBySource.set(resolve(source), name); sourceByPacked.set(name, source); }
    });
    docs['renderer-capabilities.md'] = `# Rendering contract\n\nAllowed APIs: ${supported.join(', ')}. Requested: ${String(requested)}. Automatic selection never falls back to an incompatible API.\n\n${entries.filter(x => x.e.backends).map(x => `- ${x.e.id}: ${x.e.backends!.join(', ')}`).join('\n')}\n\nWebGL2 render-3d uses one directional shadow map and at most eight local lights. Video recording is provided by render-webgpu; it is not a shared WebGL2 guarantee.\n`;
    if (ordered.some(x => x.e.id === 'typography')) {
        const fontCatalog = join(dirname(paths.conventions), 'FONTS.md');
        if (existsSync(fontCatalog)) docs['font-catalog.md'] = readFileSync(fontCatalog, 'utf8');
        packedBySource.set(resolve(fontCatalog), 'font-catalog.md');
        sourceByPacked.set('font-catalog.md', fontCatalog);
    }
    for (const [name, body] of Object.entries(docs)) {
        const source = sourceByPacked.get(name);
        if (!source) continue;
        docs[name] = packReferenceLinks(body, source, packedBySource, knownPacks);
    }
    const start = bundles.map(x => x.e.docs!.split('/').pop()!);
    const lead = start.length
        ? `**Start with ${start.map(n => `[${n}](${n})`).join(' and ')}, and read it whole:** the whole surface in one page. The other pages are reference: look a thing up there when the page sends you, or for a pack you added.\n\n`
        : '';
    const code = (xs: typeof ordered): string => xs.map(x => `\`${x.e.id}\``).join(', ');
    const own = ordered.filter(x => !included.has(x.e.id) && !bundles.includes(x));
    const composes = bundles.length
        ? `${code(bundles)}, which brings ${code(ordered.filter(x => included.has(x.e.id)))}${own.length ? `; and ${code(own)}` : ''}`
        : `in order: ${code(ordered)}`;
    docs['index.md'] = `# ${m.name} — composed engine\n\n${lead}This game composes ${composes}.\nNothing else exists. Import \`game\` from \`./engine.js\`.\n\n${[...start, ...Object.keys(docs).filter(k => k !== 'index.md' && !start.includes(k))].map(k => `- [${k}](${k})`).join('\n')}\n`;
    validateDocsPack(docs);

    const lock: Record<string, string> = {};
    for (const x of ordered) lock[x.e.id] = x.e.version;
    const artifacts = Object.fromEntries(ordered.filter(x => x.e.artifactHash).map(x => [x.e.id, x.e.artifactHash!]));
    const types = Object.fromEntries(ordered.filter(x => !x.e.artifactHash).map(x => [x.e.id, join(x.e.dir, x.e.typesEntry ?? 'src/index.ts')]));
    return { engineTs, docs, order: ordered.map(x => x.e.id), lock, artifacts, types };
}

/** Write a file unless it already holds exactly this. */
function writeChanged(file: string, body: string): void {
    if (existsSync(file) && readFileSync(file, 'utf8') === body) return;
    writeFileSync(file, body);
}

/** Write a bake into a game workspace — including a tsconfig, so the workspace typechecks on its own wherever it lives
 *  (`gameResolution`: the engine's names and type roots, relative to the game). Returns every file of the bake, but
 *  writes only the ones that changed, so a rebake that changes nothing gives file watchers and indexers (an editor,
 *  Spotlight) nothing to re-read: across hundreds of games, rewriting them all kept the machine busy. */
export function writeBake(dir: string, r: BakeResult, repoRoot?: string): string[] {
    const written: string[] = [];
    writeChanged(join(dir, 'engine.ts'), r.engineTs); written.push('engine.ts');
    if (repoRoot) {
        /* relative to the game, and always with ./ or ../ in front: a bare path isn't allowed without a baseUrl */
        const rel = (p: string): string => { const r = relative(dir, p).split('\\').join('/'); return r.startsWith('.') ? r : `./${r}`; };
        const { paths, typeRoots, ...resolution } = gameResolution(repoRoot, r.types);
        const compilerOptions = { ...GAME_COMPILER_OPTIONS, ...resolution, paths: Object.fromEntries(Object.entries(paths).map(([name, to]) => [name, to.map(rel)])), typeRoots: typeRoots.map(rel) };
        writeChanged(join(dir, 'tsconfig.json'), JSON.stringify({ extends: rel(join(repoRoot, 'tsconfig.base.json')), compilerOptions, include: ['**/*.ts'], exclude: ['node_modules', 'dist'] }, null, 2) + '\n'); written.push('tsconfig.json');
    }
    const docsDir = join(dir, 'docs');
    mkdirSync(docsDir, { recursive: true });
    // what the bake no longer has goes (a pack taken out of the manifest); Windows file watchers can briefly hold one
    for (const name of readdirSync(docsDir)) if (!Object.hasOwn(r.docs, name)) rmSync(join(docsDir, name), { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
    for (const [name, body] of Object.entries(r.docs)) { writeChanged(join(docsDir, name), body); written.push(join('docs', name)); }
    writeChanged(join(dir, 'manifest.lock.json'), JSON.stringify({ kernel: KERNEL_VERSION, packs: r.lock, order: r.order, artifacts: r.artifacts }, null, 2) + '\n'); written.push('manifest.lock.json');
    return written.map(w => relative(process.cwd(), join(dir, w)));
}
