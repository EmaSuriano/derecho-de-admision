#!/usr/bin/env -S node --import tsx
// bake <workspace>        manifest.json → engine.ts + docs/ + manifest.lock.json
// bake check <workspace>  the structural gate
// bake menu               the planner's catalogue
// bake new <workspace> [--core 2d|3d|vector] [--screen 720x1280] [--name n] [--seed n] [--no-bake]   a game from its core's skeleton, baked unless --no-bake
// bake smoke <workspace> [--seconds 30] [--seed 1] [--json]   build, play headless, report PASS/FAIL
// bake look <workspace> [--script "shot; tap 360 900; wait 1; shot"] [--out dir] [--seed 1] [--touch] [--realtime] [--json]   build, play in a real browser, screenshot
// bake play <workspace> start [--touch] [--seed n] [--max-shots n]   open the game in a browser and hold it
// bake play <workspace> "<steps>"   run steps in the open game (opening it if needed): shot, wait, tap, key, inspect…
// bake play <workspace> stop        close it
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadCatalogue, loadCatalogueWithArtifacts, menu } from './catalogue.js';
import { bake, expandIncludes, writeBake, type Manifest } from './bake.js';
import { buildGame } from './build-game.js';
import { check } from './check.js';
import { CORES, newGame, type Core } from './new-game.js';
import { formatReport, smoke } from './smoke.js';
import { formatLook, look } from './look.js';
import { playDaemon, runPlay, startPlay, stopAllPlay, stopPlay, type PlayOptions } from './play.js';

const root = resolve(fileURLToPath(import.meta.url), '../../../..');
const cat = loadCatalogue(join(root, 'engine/packs'));
const [cmd, arg] = process.argv.slice(2);

if (cmd === 'build') { if (!arg) throw new Error('usage: bake build <workspace> [output]'); await buildGame(arg, process.argv[4] ?? join(arg, 'dist'), root); process.exit(0); }
if (cmd === 'new') {
    if (!arg) throw new Error('usage: bake new <workspace> [--core 2d|3d|vector] [--screen 720x1280] [--name n] [--seed n]');
    const flag = (name: string): string | undefined => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined; };
    const screen = flag('screen')?.match(/^(\d+)x(\d+)$/), seed = flag('seed'), name = flag('name'), core = flag('core');
    if (flag('screen') && !screen) throw new Error('new: --screen is WIDTHxHEIGHT, like 720x1280');
    if (core !== undefined && !(CORES as readonly string[]).includes(core)) throw new Error(`new: --core is ${CORES.join(', ')}`);
    for (const w of newGame(arg, root, { ...(core ? { core: core as Core } : {}), ...(name ? { name } : {}), ...(screen ? { width: Number(screen[1]), height: Number(screen[2]) } : {}), ...(seed ? { seed: Number(seed) } : {}), ...(process.argv.includes('--no-bake') ? { bake: false } : {}) })) console.log(`wrote ${w}`);
    process.exit(0);
}
if (cmd === 'smoke') {
    if (!arg) throw new Error('usage: bake smoke <workspace> [--seconds 30] [--seed 1] [--json]');
    const flag = (name: string): number | undefined => { const i = process.argv.indexOf(`--${name}`); const n = i > 0 ? Number(process.argv[i + 1]) : undefined; if (n !== undefined && !(n >= 0)) throw new Error(`smoke: --${name} takes a number`); return n; };
    const seconds = flag('seconds'), seed = flag('seed');
    if (seconds === 0) throw new Error('smoke: --seconds must be more than 0');
    const report = await smoke(arg, root, { ...(seconds !== undefined ? { seconds } : {}), ...(seed !== undefined ? { seed } : {}) });
    console.log(process.argv.includes('--json') ? JSON.stringify(report, null, 2) : formatReport(report));
    process.exit(report.pass ? 0 : 1);
}
if (cmd === 'look') {
    if (!arg) throw new Error('usage: bake look <workspace> [--script "shot; tap 360 900; wait 1; shot"] [--out dir] [--seed 1] [--touch] [--realtime] [--json]');
    const flag = (name: string): string | undefined => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined; };
    const script = flag('script'), out = flag('out'), seed = flag('seed');
    const report = await look(arg, root, { ...(script ? { script } : {}), ...(out ? { out } : {}), ...(seed ? { seed: Number(seed) } : {}), ...(process.argv.includes('--touch') ? { touch: true } : {}), ...(process.argv.includes('--realtime') ? { realtime: true } : {}) });
    console.log(process.argv.includes('--json') ? JSON.stringify(report, null, 2) : formatLook(report));
    process.exit(report.ok ? 0 : 1);
}
if (cmd === 'play' || cmd === 'play-daemon') {
    const usage = 'usage: bake play <workspace> start [--touch] [--seed n] [--max-shots n] | bake play <workspace> "<steps>" | bake play <workspace> stop [--all]; --session <name> for a session of its own';
    if (!arg) throw new Error(usage);
    const flag = (name: string): string | undefined => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined; };
    const seed = flag('seed'), max = flag('max-shots') ?? process.env.PHASER_AE_PLAY_MAX_SHOTS;
    const name = flag('session');
    const opts: PlayOptions = { ...(process.argv.includes('--touch') ? { touch: true } : {}), ...(seed ? { seed: Number(seed) } : {}), ...(max ? { maxShots: Number(max) } : {}), ...(name ? { session: name } : {}) };
    // The session lives on in its servers until `stop` or idleness ends the process; nothing below is for it.
    if (cmd === 'play-daemon') { await playDaemon(arg, root, opts); await new Promise<never>(() => {}); }
    else {
        const what = process.argv[4];
        if (what === undefined) throw new Error(usage);
        const r = what === 'stop' ? { text: process.argv.includes('--all') ? await stopAllPlay(arg) : await stopPlay(arg, opts.session), ok: true } : what === 'start' ? await startPlay(arg, root, opts) : await runPlay(arg, root, what, opts);
        console.log(r.text);
        process.exit(r.ok ? 0 : 1);
    }
}
else if (cmd === 'menu') { console.log(menu(cat)); process.exit(0); }
const dir = resolve(cmd === 'check' ? arg! : cmd!);
const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as Manifest;
// The game's own downloaded packs (node_modules/@phaser-ae) in place of the checkout's, as `build` bakes and checks with them.
const packs = loadCatalogueWithArtifacts(join(root, 'engine/packs'), join(dir, 'node_modules/@phaser-ae'));
if (cmd === 'check') {
    const findings = check(dir, expandIncludes(m.packs, packs).packs.map(b => b.id), undefined, packs);
    for (const f of findings) console.log(`${f.file}:${f.line}  [${f.rule}]  ${f.text}`);
    console.log(findings.length ? `${findings.length} finding(s)` : 'clean');
    process.exit(findings.length ? 1 : 0);
}
const r = bake(m, packs, { kernelDocs: join(root, 'engine/kernel/docs/kernel.md'), conventions: join(root, 'docs/reference/CONVENTIONS.md') });
for (const w of writeBake(dir, r, root)) console.log(`wrote ${w}`);
