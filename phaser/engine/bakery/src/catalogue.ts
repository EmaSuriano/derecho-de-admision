import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { ENGINE_PACKAGES, SCOPE } from './names.js';

/** A pack.json, as the planner reads it: one line per pack in the menu, docs only on request. */
export interface PackEntry {
    id: string;
    version: string;
    summary: string;
    /** The searchable card (docs/reference/PACK-DOCS.md): a spoken name, a real description, search terms, 2d/3d/both/none. */
    title?: string;
    description?: string;
    tags?: string[];
    dimension?: '2d' | '3d' | 'both' | 'none';
    export: string;
    /** Persisted schema for the factory's JSON options. */
    optionSchema?: { file: string; version: number };
    /** Public helper exports callable without constructing the pack. */
    helpers?: string[];
    /** Job name to source module, exporting one default handler. */
    workers?: Record<string, string>;
    axis: 'backend' | 'world' | 'rig' | 'capability';
    kind?: '2d' | '3d' | 'screen';
    draws?: string[];
    needs?: string[];
    requires?: string[];
    /**
     * A bundle's packs (core-2d, core-3d, core-vector): composed with it, in this order and before it, unless the
     * manifest names them itself. A backend is left out when the manifest names one, a world when the manifest names
     * one of its kind, and a rig when the manifest names a rig.
     */
    includes?: string[];
    /** Options for some of a bundle's `includes`, by id: used when the bundle brings the pack, never when the manifest names it. */
    includeOptions?: Record<string, Record<string, unknown>>;
    /** Explicit rendering restrictions; omitted means both supported APIs. */
    backends?: ('webgpu' | 'webgl2')[];
    docs?: string;
    /** The family folder it lives in (backend, world, rig, physics, logic, look, post, backdrop, audio, debug…). */
    family: string;
    dir: string;
    /** Set only for an acquired, immutable artifact from the pack registry. */
    artifactHash?: string;
    typesEntry?: string;
    prebuiltWorkers?: boolean;
    referenceSource?: string;
}

/**
 * A card's names are written into generated source (engine.ts imports the id and calls the export; each worker job
 * names a file) and its paths are read from disk (the docs page, the option schema, a package's types). So an id, an
 * export or a job that is not a plain name, and a path outside the pack's own folder, are refused wherever the card
 * came from: the checkout or a downloaded package.
 */
function checkCard(j: Omit<PackEntry, 'dir' | 'family'>, dir: string, paths: Record<string, string | undefined> = {}): void {
    if (typeof j.id !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(j.id)) throw new Error(`catalogue: ${dir} has id ${JSON.stringify(j.id)}; an id is lowercase letters, digits and hyphens`);
    if (!j.export) throw new Error(`catalogue: ${j.id} has no "export" (the factory function name)`);
    if (typeof j.export !== 'string' || !/^[A-Za-z_$][\w$]*$/.test(j.export)) throw new Error(`catalogue: ${j.id}'s "export" ${JSON.stringify(j.export)} is not a function name`);
    for (const job of Object.keys(j.workers ?? {})) if (!/^[a-z0-9-]+$/.test(job)) throw new Error(`catalogue: ${j.id}'s worker job ${JSON.stringify(job)} is not lowercase letters, digits and hyphens`);
    const files = { docs: j.docs, 'optionSchema.file': j.optionSchema?.file, ...Object.fromEntries(Object.entries(j.workers ?? {}).map(([job, entry]) => [`workers.${job}`, entry])), ...paths };
    for (const [key, path] of Object.entries(files)) {
        if (path === undefined) continue;
        const rel = typeof path === 'string' ? relative(dir, resolve(dir, path)) : '';
        if (!rel || rel.startsWith('..') || isAbsolute(rel)) throw new Error(`catalogue: ${j.id}'s ${key} ${JSON.stringify(path)} is not a file in its own folder`);
    }
}

/**
 * Packs live in FAMILY folders: `engine/packs/<family>/<name>/pack.json`. The id stays flat and unique
 * (`post-looks` in `engine/packs/post/looks`, `backdrops` in `engine/packs/backdrop/backdrops`): it must equal the
 * directory name or `<family>-<name>`, so the tree and the manifest can never disagree. No pack takes one of the
 * engine's own package names (names.ts).
 */
export function loadCatalogue(packsDir: string): Map<string, PackEntry> {
    const out = new Map<string, PackEntry>();
    // An engine release has no packs of its own: a game downloads the ones it uses (loadCatalogueWithArtifacts).
    if (!existsSync(packsDir)) return out;
    for (const family of readdirSync(packsDir).sort()) {
        const fdir = join(packsDir, family);
        if (!statSync(fdir).isDirectory()) continue;
        for (const name of readdirSync(fdir).sort()) {
            const dir = join(fdir, name), file = join(dir, 'pack.json');
            if (!existsSync(file)) continue;
            const j = JSON.parse(readFileSync(file, 'utf8')) as Omit<PackEntry, 'dir' | 'family'>;
            if (j.id !== name && j.id !== `${family}-${name}`) throw new Error(`catalogue: ${file} declares id "${j.id}" but lives in "${family}/${name}" (expected "${name}" or "${family}-${name}")`);
            if (ENGINE_PACKAGES.has(j.id)) throw new Error(`catalogue: ${file} takes the engine's package name "${SCOPE}${j.id}"`);
            checkCard(j, dir);
            if (out.has(j.id)) throw new Error(`catalogue: id "${j.id}" appears twice (${out.get(j.id)!.dir} and ${dir})`);
            out.set(j.id, { ...j, family, dir });
        }
    }
    return out;
}

/**
 * Overlay the packs a workspace downloaded (`node_modules/@phaser-ae/<id>`, each with its `.v3-artifact.json` marker) on
 * the checkout's catalogue. The engine's own packages share the folder in a checkout, and are skipped.
 */
export function loadCatalogueWithArtifacts(packsDir: string, packagesDir: string): Map<string, PackEntry> {
    const out = loadCatalogue(packsDir);
    if (!existsSync(packagesDir)) return out;
    for (const name of readdirSync(packagesDir).sort()) {
        if (ENGINE_PACKAGES.has(name)) continue;
        const dir = join(packagesDir, name);
        const marker = join(dir, '.v3-artifact.json');
        if (!existsSync(marker)) continue;
        const meta = JSON.parse(readFileSync(marker, 'utf8')) as { id: string; version: string; family: string; artifactHash: string; typesEntry: string; referenceSource?: string };
        const card = JSON.parse(readFileSync(join(dir, 'pack.json'), 'utf8')) as Omit<PackEntry, 'dir' | 'family'>;
        if (name !== meta.id || card.id !== meta.id || card.version !== meta.version || !/^[a-f0-9]{64}$/.test(meta.artifactHash)) {
            throw new Error(`catalogue: invalid acquired package ${dir}`);
        }
        checkCard(card, dir, { typesEntry: meta.typesEntry });
        out.set(meta.id, { ...card, family: meta.family, dir, artifactHash: meta.artifactHash, typesEntry: meta.typesEntry,
            ...(meta.referenceSource ? { referenceSource: meta.referenceSource } : {}) });
    }
    return out;
}

/** The planner's menu: one line each. */
export function menu(cat: Map<string, PackEntry>): string {
    return [...cat.values()].map(b => `${b.id.padEnd(18)} ${b.family.padEnd(9)} ${b.axis.padEnd(10)} ${(b.dimension ?? '').padEnd(4)} ${b.title ? b.title + ' — ' : ''}${b.summary}${b.tags?.length ? `  [${b.tags.join(', ')}]` : ''}`).join('\n');
}
