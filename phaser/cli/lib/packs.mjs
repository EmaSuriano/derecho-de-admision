// The expansion packs: search the registry, read one pack's card and reference, and download packs into the game.
// The registry is api.phaser.io's /v3/packs (Foundry's published packs). A pack downloads as its published package:
// compiled code, its types and its reference page, into game/node_modules/@phaser-ae/<id>, where the bakery uses it,
// with the packs it needs. The same packages a hosted build downloads (phaser.io scripts/buildlab/packs.mjs).

import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { writeTree } from './archive.mjs';
import { kernelOf } from './engine.mjs';
import { apiGet } from './site.mjs';
import { bold, dim, say, stop } from './ui.mjs';

const SCOPE = '@phaser-ae/';
const PACKS = game => join(game, 'node_modules', '@phaser-ae');
/** The engine's own packages share the scope; any other name in it is a pack (v3 engine/bakery/src/names.ts). */
const ENGINE = new Set(['kernel', 'bakery', 'typography-core', 'cli']);

/** The packs a pack must have composed before it: its plain `requires` (not `world:…` or `backend:…`). */
const requiresOf = card => (card.requires ?? []).filter(r => !r.includes(':'));

/** What a basic account is told of the Pro packs (api.phaser.io refuses it their packages). */
const BASIC_NOTE = 'Packs marked Pro come with Phaser AE Pro or a Pro Pass (https://phaser.io/pricing); this account can add the free ones.';

export async function search(access, dir, query, limit = 8)
{
    if (!query.trim()) stop('Say what the game needs, in a few words: phaser-ae packs search "top-down stealth guards"');
    const r = await apiGet(access, '/v3/packs', { q: query, limit: Math.min(limit, 10), kernel: kernelOf(dir) });
    const d = await r.json();
    if (!d.packs.length) return say('No packs match. Try other words.');
    for (const b of d.packs) say(`${bold(b.id)} ${dim(`— ${b.title}${b.dimension ? ` [${b.dimension}]` : ''}`)}${b.tier === 'pro' ? ` ${bold('Pro')}` : ''}\n  ${b.summary}\n`);
    say(d.matched > d.packs.length ? dim(`${d.matched - d.packs.length} more match: use more words to narrow it.`) : dim(`${d.packs.length} matching pack${d.packs.length === 1 ? '' : 's'}.`));
    if (access.tier === 'basic' && d.packs.some(b => b.tier === 'pro')) say(dim(BASIC_NOTE));
}

export async function info(access, dir, id)
{
    const r = await apiGet(access, `/v3/packs/${encodeURIComponent(id)}`, { kernel: kernelOf(dir) });
    if (!r) stop(`No pack "${id}". Search for one: phaser-ae packs search "<what the game needs>"`);
    const b = await r.json();
    say(`# ${b.id} — ${b.title} (v${b.version})${b.tier === 'pro' ? ' · Pro' : b.tier === 'free' ? ' · free' : ''}\n\n${b.summary}\n\n${b.description ?? ''}\n`);
    if (b.tier === 'pro' && access.tier === 'basic') say(`${BASIC_NOTE}\n`);
    say(`requires: ${(b.requires ?? []).join(', ') || 'nothing'} · needs: ${(b.needs ?? []).join(', ') || '-'}\n`);
    const props = b.schema?.properties ?? {};
    if (Object.keys(props).length) say('## Manifest options\n' + Object.entries(props).map(([k, v]) => `- ${k}${v.type ? ` (${[].concat(v.type).join('|')})` : ''}${v.description ? `: ${v.description}` : ''}`).join('\n') + '\n');
    say(b.docs ?? '(no reference page)');
}

/** The packs in the game: id, version, family. */
export function installed(game)
{
    if (!existsSync(PACKS(game))) return [];
    return readdirSync(PACKS(game)).filter(n => !ENGINE.has(n)).map(n =>
    {
        try { return JSON.parse(readFileSync(join(PACKS(game), n, '.v3-artifact.json'), 'utf8')); }
        catch { return null; }
    }).filter(Boolean).sort((a, b) => a.id.localeCompare(b.id));
}

const safeFile = p => typeof p === 'string' && !!p && !p.startsWith('/') && !p.includes('\\') && !p.includes(':') && p.split('/').every(s => s && s !== '.' && s !== '..');

/** A pack's package from the registry, checked against its hash and unpacked in memory. */
async function fetchPackage(access, dir, id, version)
{
    const r = await apiGet(access, `/v3/packs/${encodeURIComponent(id)}/artifact`, { version, kernel: kernelOf(dir) });
    if (!r) stop(`No published pack "${id}"${version ? ` at ${version}` : ''}. Search for one: phaser-ae packs search "<what the game needs>"`);
    const bytes = Buffer.from(await r.arrayBuffer());
    const hash = createHash('sha256').update(bytes).digest('hex');
    if (hash !== r.headers.get('x-artifact-sha256')) stop(`The download of "${id}" was damaged on the way. Run the command again.`);
    const p = JSON.parse(gunzipSync(bytes, { maxOutputLength: 100_000_000 }).toString('utf8'));
    if (p.format !== 'phaser-ae-pack-artifact' || p.id !== id || !p.files?.['package.json'] || !p.files['pack.json']) stop(`"${id}" isn't a pack package.`);
    if (Object.keys(p.files).some(f => !safeFile(f))) stop(`"${id}" has a file with an unsafe path, so it wasn't installed.`);
    const file = f => Buffer.from(p.files[f], 'base64');
    const pkg = JSON.parse(file('package.json'));
    /* each pack it imports: an exact pin at that version; a range (^3.0.0-1) or none, the newest */
    const deps = (p.dependencies ?? []).filter(d => d.startsWith(SCOPE) && !ENGINE.has(d.slice(SCOPE.length))).map(d => ({ id: d.slice(SCOPE.length), version: /^\d+\.\d+\.\d+(-[a-z0-9.]+)?$/.test(pkg.dependencies?.[d] ?? '') ? pkg.dependencies[d] : null }));
    return { id, version: p.version, family: p.family, hash, files: p.files, file, card: JSON.parse(file('pack.json')), typesEntry: String(pkg.exports?.['.']?.types ?? '').replace(/^\.\//, ''), deps };
}

function install(game, pkg)
{
    const dir = join(PACKS(game), pkg.id);
    if (lstatSync(dir, { throwIfNoEntry: false })) rmSync(dir, { recursive: true, force: true });
    writeTree(dir, Object.fromEntries(Object.keys(pkg.files).map(f => [f, pkg.file(f)])));
    writeFileSync(join(dir, '.v3-artifact.json'), JSON.stringify({ id: pkg.id, version: pkg.version, family: pkg.family, artifactHash: pkg.hash, typesEntry: pkg.typesEntry }) + '\n');
}

/** Each pack named, and every pack they import, require or include, into the game. Returns what was got, by id. */
export async function fetchAll(access, dir, ids)
{
    const game = join(dir, 'game');
    const have = new Map(installed(game).map(a => [a.id, a]));
    const got = new Map();
    const walk = async (x, version = null) =>
    {
        if (got.has(x)) return;
        if (have.has(x))
        {
            got.set(x, { card: JSON.parse(readFileSync(join(PACKS(game), x, 'pack.json'), 'utf8')), version: have.get(x).version, kept: true });
        }
        else
        {
            const pkg = await fetchPackage(access, dir, x, version);
            install(game, pkg);
            got.set(x, { card: pkg.card, version: pkg.version, kept: false, deps: pkg.deps });
        }
        const g = got.get(x);
        for (const d of g.deps ?? []) await walk(d.id, d.version);
        for (const r of requiresOf(g.card)) await walk(r);
        /* a bundle (core-2d) brings its packs: the bakery composes them, so the game needs them */
        for (const i of g.card.includes ?? []) await walk(i);
    };
    for (const id of ids) await walk(id);
    return got;
}

/** Every pack the manifest names, and what they need: a new game's first download. */
export async function installManifest(access, dir)
{
    access = { ...access, reason: 'install' };
    const ids = JSON.parse(readFileSync(join(dir, 'game', 'manifest.json'), 'utf8')).packs.map(b => b.id);
    const got = await fetchAll(access, dir, ids);
    return [...got].filter(([, g]) => !g.kept).map(([x, g]) => `${x} ${g.version}`);
}

/**
 * Put a pack in the manifest after the packs it requires (the bake refuses a requirement composed after the pack that
 * needs it). `cardOf` gives any pack's card. Returns the ids it added.
 */
export function placeInManifest(manifest, id, cardOf)
{
    const added = [];
    const indexOf = x => manifest.packs.findIndex(b => b.id === x);
    /* every pack is placed before the one that needs it; a pack already there, but too late, moves up (never down, so
       what needs it stays after it), and its own requirements are checked again from its new place */
    const seen = new Set();
    const place = (x, before) =>
    {
        const at = before === undefined ? -1 : indexOf(before);
        if (indexOf(x) === -1)
        {
            if (at === -1) manifest.packs.push({ id: x }); else manifest.packs.splice(at, 0, { id: x });
            added.push(x);
        }
        else if (at !== -1 && indexOf(x) > at) manifest.packs.splice(at, 0, ...manifest.packs.splice(indexOf(x), 1));
        else if (seen.has(x)) return;
        seen.add(x);
        for (const req of requiresOf(cardOf(x))) place(req, x);
    };
    place(id);
    return added;
}

/** Download packs and put them in the game's manifest. Returns a line per pack. */
export async function add(access, dir, ids)
{
    access = { ...access, reason: 'add' };
    if (!ids.length) stop('Name the packs to add: phaser-ae packs add <id> [<id> …]');
    const got = await fetchAll(access, dir, ids);
    const file = join(dir, 'game', 'manifest.json');
    const manifest = JSON.parse(readFileSync(file, 'utf8'));
    const added = new Set();
    for (const id of ids) for (const x of placeInManifest(manifest, id, y => got.get(y)?.card ?? { requires: [] })) added.add(x);
    writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n');
    return [...got].map(([x, g]) => `${x} ${g.version}: ${g.kept ? 'in the game already' : 'downloaded'}${added.has(x) ? ', added to manifest.json' : ''}`);
}
