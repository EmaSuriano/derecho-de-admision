import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import { bake, writeBake, type Manifest } from './bake.js';
import { loadCatalogueWithArtifacts } from './catalogue.js';

/** The cores a game can start on: the dimension the design is drawn in. */
export const CORES = ['2d', '3d', 'vector'] as const;
/** One of {@link CORES}. */
export type Core = typeof CORES[number];

/** How a new game starts: its core, its name, its screen and its seed. Everything else is the skeleton's. */
export interface NewGameOptions {
    /**
     * What it is drawn in: `'2d'` (default) composes `core-2d`, `'3d'` `core-3d` and `'vector'` `core-vector`. A core
     * other than 2D lays its own skeleton files (`engine/bakery/skeleton-<core>`) over the 2D skeleton's: its
     * manifest, its art, its play scene, its input and its README.
     */
    core?: Core;
    /** Default: the workspace folder's name. */
    name?: string;
    /** Logical screen size. Default: the skeleton's, 720×1280 portrait. */
    width?: number;
    height?: number;
    /** Default: one derived from the name, so the same name always starts the same way. */
    seed?: number;
    /** Default true. False leaves the bake for later: an engine without local packs downloads the skeleton's
     *  packs into the workspace first (the build kit's `packs.mjs install`), then bakes. */
    bake?: boolean;
}

/**
 * Start a game from the skeleton (`engine/bakery/skeleton`): `main.ts`, `assets.json`, the scenes and the
 * README that says how to lay the code out, then a bake, so `engine.ts` and `docs/` are there from the start.
 * The workspace must be new or empty; nothing is ever overwritten.
 */
export function newGame(dir: string, root: string, opts: NewGameOptions = {}): string[] {
    dir = resolve(dir);
    if (existsSync(dir) && readdirSync(dir).length) throw new Error(`new: ${dir} is not empty; a game starts in a new folder`);
    const core = opts.core ?? '2d';
    if (!CORES.includes(core)) throw new Error(`new: the core is ${CORES.join(', ')}, not "${String(core)}"`);
    mkdirSync(dir, { recursive: true });
    cpSync(join(root, 'engine/bakery/skeleton'), dir, { recursive: true });
    if (core !== '2d') cpSync(join(root, `engine/bakery/skeleton-${core}`), dir, { recursive: true, force: true });
    const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as Manifest;
    const name = opts.name ?? basename(dir);
    manifest.name = name;
    if (opts.width !== undefined || opts.height !== undefined) manifest.screen = { ...manifest.screen, width: opts.width ?? manifest.screen.width, height: opts.height ?? manifest.screen.height };
    manifest.seed = opts.seed ?? [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 100000;
    /* saves under the game's own name, so two games on one site never share scores */
    manifest.packs = manifest.packs.map(b => (b.id === 'save' ? { ...b, options: { ...b.options, namespace: name } } : b));
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    const written = ['main.ts', 'assets.json', 'manifest.json', 'README.md', ...readdirSync(join(dir, 'scenes')).map(f => `scenes/${f}`)].map(w => relative(process.cwd(), join(dir, w)));
    if (opts.bake === false) return written;
    return [...written, ...writeBake(dir, bake(manifest, loadCatalogueWithArtifacts(join(root, 'engine/packs'), join(dir, 'node_modules/@phaser-ae')), { kernelDocs: join(root, 'engine/kernel/docs/kernel.md'), conventions: join(root, 'docs/reference/CONVENTIONS.md') }), root)];
}
