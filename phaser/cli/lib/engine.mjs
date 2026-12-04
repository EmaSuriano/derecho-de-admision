// The engine in a game folder: Phaser AE's latest release from api.phaser.io, unpacked into <folder>/phaser and its
// tools installed with npm (esbuild, TypeScript, tsx, Playwright: the release's own package.json). The same release a
// hosted build installs (v3-gameblocks `yarn engine:release`): the kernel, the bakery and its skeletons.
//
// The game sits beside it in <folder>/game: the bakery bundles with the engine's node_modules on its path, so the game
// needn't be inside the engine, and the packs the game uses are in game/node_modules/@phaser-ae (packs.mjs).

import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { untgz } from './archive.mjs';
import { clientHeader } from './client.mjs';
import { apiGet } from './site.mjs';
import { dim, ok, say, stop } from './ui.mjs';

const MARK = '.engine-release.json';

/** What release a folder's engine is, or null. */
export function engineOf(dir)
{
    try { return JSON.parse(readFileSync(join(dir, 'phaser', MARK), 'utf8')); }
    catch { return null; }
}

/** The kernel's version, which a pack download names. */
export function kernelOf(dir)
{
    try { return JSON.parse(readFileSync(join(dir, 'phaser', 'engine', 'kernel', 'package.json'), 'utf8')).version; }
    catch { return null; }
}

/** npm, with fixed arguments. On Windows npm is npm.cmd, which only runs through a shell; the command goes as one
    string, since Node 24 warns about arguments passed to a shell separately (they aren't quoted). */
export function npm(args, cwd)
{
    const opts = { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] };
    return process.platform === 'win32' ? spawnSync(['npm.cmd', ...args].join(' '), { ...opts, shell: true }) : spawnSync('npm', args, opts);
}

/** Do the engine's workspace links (node_modules/@phaser-ae: the kernel, the bakery, typography) all reach their folders? */
export function linked(ae)
{
    const gb = join(ae, 'node_modules', '@phaser-ae');
    try { return readdirSync(gb).every(name => existsSync(join(gb, name, 'package.json'))); }
    catch { return false; }
}

/**
 * The latest release into <dir>/phaser, unless it is there already. A new release is unpacked beside the old one and
 * swapped in before npm runs; if the install fails, the old engine goes back. npm has to run where the engine stays:
 * on Windows it links the engine's workspaces as junctions, which hold absolute paths, so a folder renamed after the
 * install leaves them pointing at a folder that's gone.
 */
export async function installEngine(dir, access, { quiet = false } = {})
{
    const t0 = Date.now();
    const r = await apiGet(access, '/v3/engine/latest');
    if (!r) stop('No engine release is published yet.');
    const release = await r.json();
    const have = engineOf(dir);
    const ae = join(dir, 'phaser');
    if (have?.id === release.id && existsSync(join(ae, 'node_modules')))
    {
        /* an engine installed by CLI 0.1.0 on Windows has its links in the staging folder it was installed in */
        if (!linked(ae))
        {
            if (!quiet) say(dim('Relinking the engine\'s packages…'));
            const fix = npm(['install', '--no-audit', '--no-fund', '--loglevel=error'], ae);
            if (fix.status !== 0 || !linked(ae)) stop(`npm couldn't relink the engine's packages:\n${npmError(fix)}`);
        }
        if (!quiet) ok(`Engine ${release.id} is here already.`);
        writeLauncher(ae);
        return { ...release, kept: true };
    }
    if (!quiet) say(dim(`Downloading the engine (${release.id}, ${(release.bytes / 1048576).toFixed(1)} MB)…`));
    let tgz;
    try { tgz = Buffer.from(await (await fetch(release.url, { headers: { 'X-Phaser-AE-Client': clientHeader({ run: access.run, reason: have ? 'update' : 'install' }) }, signal: AbortSignal.timeout(300_000) })).arrayBuffer()); }
    catch { stop('The engine download failed. Check your connection and run the command again.'); }
    if (tgz.length !== release.bytes || createHash('sha256').update(tgz).digest('hex') !== release.sha256) stop('The engine download was damaged on the way. Run the command again.');

    const next = join(dir, '.phaser', 'engine.next');
    const old = join(dir, '.phaser', 'engine.old');
    for (const d of [next, old]) rmSync(d, { recursive: true, force: true });
    mkdirSync(next, { recursive: true });
    untgz(tgz, next);
    if (existsSync(ae)) renameSync(ae, old);
    renameSync(next, ae);
    /* the old engine's packages come across when the lockfile is the same: npm then has nothing to fetch */
    const carried = have?.lock && have.lock === release.lock && existsSync(join(old, 'node_modules'));
    if (carried) renameSync(join(old, 'node_modules'), join(ae, 'node_modules'));
    if (!quiet) say(dim('Installing the engine\'s tools with npm…'));
    const inst = npm(['install', '--no-audit', '--no-fund', '--loglevel=error'], ae);
    if (inst.status !== 0)
    {
        if (carried && existsSync(join(ae, 'node_modules'))) renameSync(join(ae, 'node_modules'), join(old, 'node_modules'));
        rmSync(ae, { recursive: true, force: true });
        if (existsSync(old)) renameSync(old, ae);
        stop(`npm couldn't install the engine's tools:\n${npmError(inst)}`);
    }
    writeFileSync(join(ae, MARK), JSON.stringify({ id: release.id, commit: release.commit, kernel: release.kernel, sha256: release.sha256, lock: release.lock, installed: new Date().toISOString() }, null, 2) + '\n');
    /* keep what the folder added to the old engine: this CLI's copy and the headless fonts */
    for (const keep of ['cli', join('examples', 'assets')]) if (existsSync(join(old, keep)) && !existsSync(join(ae, keep))) { mkdirSync(join(ae, keep, '..'), { recursive: true }); renameSync(join(old, keep), join(ae, keep)); }
    rmSync(old, { recursive: true, force: true });
    writeLauncher(ae);
    if (!quiet) ok(`Engine ${release.id} installed (${Math.round((Date.now() - t0) / 1000)}s).`);
    return release;
}

/** The last lines of a failed npm run. */
function npmError(r)
{
    return String(r.stderr || r.stdout || r.error?.message || '').trim().split('\n').slice(-8).join('\n');
}

/** phaser/bin/bake.mjs: the bakery's command line, run as TypeScript, from any folder. */
function writeLauncher(ae)
{
    mkdirSync(join(ae, 'bin'), { recursive: true });
    writeFileSync(join(ae, 'bin', 'bake.mjs'), `#!/usr/bin/env node
// The engine's tools (engine/bakery/src/cli.ts): new, bake, build, check, smoke, look, play. Written by phaser-ae.
import { register } from 'tsx/esm/api';
register();
await import('../engine/bakery/src/cli.ts');
`);
}

/** The bakery, run on the game: `bake(dir, ['build', 'game', 'dist'])`. Returns { status, out }. */
export function bake(dir, args, { inherit = false, env = {} } = {})
{
    const r = spawnSync(process.execPath, [join(dir, 'phaser', 'bin', 'bake.mjs'), ...args], { cwd: dir, encoding: 'utf8', stdio: inherit ? 'inherit' : ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...env } });
    return { status: r.status ?? 1, out: `${r.stdout ?? ''}${r.stderr ?? ''}` };
}

/** Is Playwright's Chromium on this machine? The engine's smoke, look and play need it. */
export function chromiumReady(dir)
{
    const r = spawnSync(process.execPath, ['-e', "const p=require('playwright');const fs=require('fs');process.stdout.write(String(fs.existsSync(p.chromium.executablePath())))"], { cwd: join(dir, 'phaser'), encoding: 'utf8' });
    return r.stdout === 'true';
}

/** Download Playwright's Chromium (about 150 MB, once per machine). */
export function installChromium(dir)
{
    say(dim('Downloading Chromium for playing the game headless (about 150 MB, once per machine)…'));
    const r = spawnSync(process.execPath, [join(dir, 'phaser', 'node_modules', 'playwright', 'cli.js'), 'install', 'chromium'], { cwd: join(dir, 'phaser'), stdio: 'inherit' });
    if (r.status !== 0) stop('Chromium didn\'t install. Run: phaser-ae doctor');
    ok('Chromium is ready.');
}

/**
 * The typography pack's six UI fonts, from the CDN into phaser/examples/assets/fonts/typography, where the engine's
 * headless smoke reads them (a release leaves fonts out; a game in a browser loads them from the CDN itself).
 */
export async function fetchUiFonts(dir)
{
    const out = join(dir, 'phaser', 'examples', 'assets', 'fonts', 'typography');
    const js = join(dir, 'game', 'node_modules', '@phaser-ae', 'typography', 'dist', 'index.js');
    if (!existsSync(js)) return 0;
    const found = [...readFileSync(js, 'utf8').matchAll(/"((?:sans|serif|mono)(?:-bold)?)":\s*"(https:\/\/[^"]+\/ui-[a-z-]+-[0-9a-f]+\.glb)"/g)];
    let got = 0;
    mkdirSync(out, { recursive: true });
    for (const [, name, url] of found)
    {
        const file = join(out, `ui-${name}.glb`);
        if (existsSync(file)) continue;
        try
        {
            const r = await fetch(url, { signal: AbortSignal.timeout(60_000) });
            if (r.ok) { writeFileSync(file, Buffer.from(await r.arrayBuffer())); got++; }
        }
        catch { /* smoke only warns without them */ }
    }
    return got;
}
