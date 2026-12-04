// Making a game folder: from a design on phaser.io (`build`) or from nothing (`blank`). Either way the site registers
// the build first (its game, so the folder can publish), then the folder gets the engine, the game from its core's
// skeleton, the packs the skeleton composes, the brief (CLAUDE.md, from the site) and the commands.
//
//   <folder>/
//     CLAUDE.md, AGENTS.md   the brief
//     package.json           the commands (npm run -s build | smoke | play | packs | serve | publish …)
//     .claude/launch.json    the game on localhost, for the Claude desktop app's browser pane
//     .claude/settings.json  the folder's commands allowed in Claude Code, and edits accepted
//     .phaser/build.json     the design, the build, the game's id, the site, the build room's watch link
//     .phaser/room.json      the build room's streamer: the sessions it follows (room.mjs)
//     design/                gdd.md, guides.md, assets.json, sheet.png, inputs.json, changes/  (a design's build)
//     game/                  the game; its packs in game/node_modules/@phaser-ae
//     phaser/                the engine release, its node_modules, bin/bake.mjs, cli/ (this CLI, as the folder's own)

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { saveProject } from './config.mjs';
import { bake, chromiumReady, fetchUiFonts, installChromium, installEngine } from './engine.mjs';
import { installManifest } from './packs.mjs';
import { promptsOn } from './prompts.mjs';
import { touchRoom } from './room.mjs';
import { offerSkill } from './skill.mjs';
import { apiAccess, siteClient } from './site.mjs';
import { bold, cyan, dim, ok, say, since, stop, warn } from './ui.mjs';
import { crew } from './crew.mjs';

const CLI_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const CLI_VERSION = JSON.parse(readFileSync(join(CLI_ROOT, 'package.json'), 'utf8')).version;

export const slugOf = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'game';

/** The folder's commands. The engine's tools through phaser/bin/bake.mjs, the site's through the folder's own CLI. */
const SCRIPTS = {
    build: 'node phaser/bin/bake.mjs build game dist',
    smoke: 'node phaser/bin/bake.mjs smoke game',
    play: 'node phaser/cli/bin/phaser-ae.mjs play',
    look: 'node phaser/bin/bake.mjs look game',
    check: 'node phaser/bin/bake.mjs check game',
    bake: 'node phaser/bin/bake.mjs game',
    typecheck: 'node phaser/node_modules/typescript/bin/tsc -p game --noEmit',
    packs: 'node phaser/cli/bin/phaser-ae.mjs packs',
    serve: 'node phaser/cli/bin/phaser-ae.mjs serve',
    changes: 'node phaser/cli/bin/phaser-ae.mjs changes',
    pull: 'node phaser/cli/bin/phaser-ae.mjs pull',
    crew: 'node phaser/cli/bin/phaser-ae.mjs crew',
    tool: 'node phaser/cli/bin/phaser-ae.mjs tool',
    upload: 'node phaser/cli/bin/phaser-ae.mjs upload',
    publish: 'node phaser/cli/bin/phaser-ae.mjs publish',
    playtest: 'node phaser/cli/bin/phaser-ae.mjs playtest',
    status: 'node phaser/cli/bin/phaser-ae.mjs status',
    tools: 'node phaser/cli/bin/phaser-ae.mjs tools',
    credits: 'node phaser/cli/bin/phaser-ae.mjs credits',
    gdd: 'node phaser/cli/bin/phaser-ae.mjs gdd',
    idea: 'node phaser/cli/bin/phaser-ae.mjs idea',
};

const INPUTS = ['gdd.md', 'guides.md', 'assets.json', 'sheet.png', 'inputs.json'];

function folderFor(name, given)
{
    const dir = resolve(given || slugOf(name));
    if (existsSync(join(dir, '.phaser', 'build.json'))) stop(`${relative(process.cwd(), dir) || '.'} already holds a game. To get its design again, run phaser-ae pull in it.`);
    if (existsSync(dir) && readdirSync(dir).filter(f => !f.startsWith('.')).length) stop(`${relative(process.cwd(), dir) || dir} isn't empty. Name a new folder: phaser-ae build <game> <folder>`);
    mkdirSync(dir, { recursive: true });
    return dir;
}

/** Wait for the site to finish a build's inputs (the build GDD's passes take about a minute the first time). */
async function waitReady(client, run)
{
    const t0 = Date.now();
    let said = Date.now();
    for (;;)
    {
        const b = await client.get(`/api/ae/builds/${run}`);
        if (b.state === 'ready') return b;
        if (b.state === 'failed') stop(b.error || 'The site couldn\'t write up the design. Try again in a moment.');
        if (Date.now() - t0 > 15 * 60_000) stop('The site is taking too long to write up the design. Run the command again in a few minutes.');
        if (Date.now() - said > 20_000) { say(dim(`  …still writing it up (${since(t0)})`)); said = Date.now(); }
        await new Promise(r => setTimeout(r, 3000));
    }
}

/** A design's inputs, from the site into design/. */
export async function downloadInputs(client, dir, run, parts = INPUTS)
{
    mkdirSync(join(dir, 'design'), { recursive: true });
    for (const part of parts)
    {
        /* asked for by name: the site sends every URL ending in .md to its Markdown pages */
        const r = await client.get(`/api/ae/builds/${run}/inputs/${part.split('.')[0]}`, { raw: true, quiet404: true });
        if (!r) continue;
        writeFileSync(join(dir, 'design', part), Buffer.from(await r.arrayBuffer()));
    }
}

/** The game's assets.json is the design's (absolute CDN links), so the game loads the crew's files. */
function useAssets(dir)
{
    const from = join(dir, 'design', 'assets.json');
    if (existsSync(from)) writeFileSync(join(dir, 'game', 'assets.json'), readFileSync(from));
}

/** The folder's commands as this CLI has them, into an older folder's package.json (on update); its other fields kept. */
export function refreshScripts(dir)
{
    const file = join(dir, 'package.json');
    const pkg = JSON.parse(readFileSync(file, 'utf8'));
    if (JSON.stringify(pkg.scripts) === JSON.stringify(SCRIPTS)) return false;
    writeFileSync(file, JSON.stringify({ ...pkg, scripts: SCRIPTS }, null, 2) + '\n');
    return true;
}

/** What Claude Code may run in the folder without asking: its own commands, in either of its shells. */
export const ALLOW = ['npm run *', 'npx -y @phaser-ae/cli *', 'phaser-ae *'].flatMap(c => [`Bash(${c})`, `PowerShell(${c})`]);

/**
 * The folder's settings for Claude Code, merged into any it has: its commands allowed, and edits accepted without
 * asking (the folder is the game's), so a person new to all this isn't asked to approve every step. Returns whether
 * the file changed; a settings file that isn't JSON is left alone.
 */
export function claudeSettings(dir)
{
    const file = join(dir, '.claude', 'settings.json');
    let had = {};
    if (existsSync(file))
    {
        try { had = JSON.parse(readFileSync(file, 'utf8')); }
        catch { return false; }
    }
    const perms = had.permissions ?? {};
    const next = { ...had, permissions: { ...perms, defaultMode: perms.defaultMode ?? 'acceptEdits', allow: [...new Set([...(perms.allow ?? []), ...ALLOW])] } };
    if (JSON.stringify(next) === JSON.stringify(had)) return false;
    mkdirSync(join(dir, '.claude'), { recursive: true });
    writeFileSync(file, JSON.stringify(next, null, 2) + '\n');
    return true;
}

/**
 * The game on localhost, for the Claude app's browser pane. On Windows it names this Node by its full path: Node
 * installed after the app started isn't on the app's PATH until the app restarts. `update` writes it again.
 */
export function claudeLaunch(dir)
{
    const file = join(dir, '.claude', 'launch.json');
    const text = JSON.stringify({ version: '0.0.1', configurations: [{ name: 'game', runtimeExecutable: process.platform === 'win32' ? process.execPath : 'node', runtimeArgs: ['phaser/cli/bin/phaser-ae.mjs', 'serve', '--port', '4173'], port: 4173 }] }, null, 2) + '\n';
    try { if (readFileSync(file, 'utf8') === text) return false; } catch { /* none yet */ }
    mkdirSync(join(dir, '.claude'), { recursive: true });
    writeFileSync(file, text);
    return true;
}

function writeProjectFiles(dir, { name, brief })
{
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: slugOf(name), private: true, type: 'module', description: `${name}: a Phaser AE game`, scripts: SCRIPTS }, null, 2) + '\n');
    writeFileSync(join(dir, 'CLAUDE.md'), brief);
    writeFileSync(join(dir, 'AGENTS.md'), brief);
    claudeLaunch(dir);
    claudeSettings(dir);
    writeFileSync(join(dir, '.gitignore'), ['node_modules/', 'dist/', 'phaser/', 'game/shots/', 'game/play/', '.phaser/', ''].join('\n'));
    copyCli(dir);
}

/** The folder's own copy of this CLI (phaser/cli), so its commands work without a global install. */
export function copyCli(dir)
{
    const cli = join(dir, 'phaser', 'cli');
    if (resolve(cli) === CLI_ROOT) return false;
    rmSync(cli, { recursive: true, force: true });
    for (const part of ['bin', 'lib', 'package.json']) cpSync(join(CLI_ROOT, part), join(cli, part), { recursive: true });
    return true;
}

/** The game from its core's skeleton, its packs downloaded, baked. */
async function makeGame(dir, access, { name, core, screen })
{
    const made = bake(dir, ['new', 'game', '--core', core, '--screen', screen, '--name', slugOf(name), '--no-bake']);
    if (made.status !== 0) stop(`The engine couldn't make the game:\n${made.out.trim().split('\n').slice(-6).join('\n')}`);
    useAssets(dir);
    const fresh = await installManifest(access, dir);
    ok(`${fresh.length} packs downloaded for the ${core} core.`);
    await fetchUiFonts(dir);
    const baked = bake(dir, ['game']);
    if (baked.status !== 0) stop(`The engine couldn't bake the game:\n${baked.out.trim().split('\n').slice(-6).join('\n')}`);
}

function browser(dir, skip)
{
    if (skip) return;
    if (chromiumReady(dir)) return;
    installChromium(dir);
}

/** The game's folder in a sentence: its path from here, or "this folder" when it is here. */
const where = dir => relative(process.cwd(), dir) ? cyan(relative(process.cwd(), dir)) : 'this folder';

function nextSteps(dir, record, kind)
{
    const rel = relative(process.cwd(), dir) || '.';
    say('');
    ok(`${bold(record.title)} is ready to build in ${where(dir)}.`);
    say('');
    const ask = kind === 'design' ? 'Build the game in design/gdd.md. CLAUDE.md says how this folder works.'
        : kind === 'idea' ? 'Build the game in design/idea.md. CLAUDE.md says how this folder works.'
            : 'Build me a game: <your idea>. CLAUDE.md says how this folder works.';
    if (record.watch) say(`Watch it being built, live: ${cyan(record.watch)}`);
    if (process.env.CLAUDECODE)
    {
        /* Claude Code ran this: the agent reads it, not the person */
        say(`Next, for you as the agent: ${record.watch ? 'give the person the watch link, then ' : ''}read ${rel === '.' ? 'CLAUDE.md' : `${rel}/CLAUDE.md`} and do what it says.`);
        if (kind === 'unnamed') say('The game has no name or idea yet: ask the person what they\'d like to make. When they\'ve decided, npm run -s idea -- "<the idea>" --title "<the name>" puts it on phaser.io.');
        if (rel !== '.' && process.env.CLAUDE_CODE_DESKTOP_APP_VERSION) say(`The game's folder isn't this session's: offer to carry on in a new session in ${dir}, where the game's preview and permissions load.`);
    }
    else
    {
        say(`Open your coding agent in that folder and ask it:`);
        say(`  ${bold(ask)}`);
    }
    say('');
    say(dim(`  npm run -s build      the gate        npm run -s play -- "shot"   play it
  npm run -s serve      play in a browser   npm run -s publish -- "what changed"   put it on phaser.io`));
    if (promptsOn()) say(dim('What you ask your agent in this folder goes to phaser.io, which keeps an anonymous summary of each request to improve Phaser AE. PHASER_AE_NO_PROMPTS=1 turns it off.'));
}

export async function buildDesign(ref, folderArg, opts)
{
    if (!ref) stop('Name the design to build: phaser-ae build <game>. phaser-ae games lists yours.');
    const client = siteClient({ site: opts.site });
    const t0 = Date.now();
    const b = await client.post('/api/ae/builds', { design: ref, ...(opts.prototype ? { prototype: true } : {}) });
    const dir = folderFor(b.slug || b.title, folderArg);
    const record = { site: client.site, run: b.run, game: b.game, design: b.design, slug: b.slug, title: b.title, kind: 'design', prototype: !!opts.prototype, watch: b.watch ?? null, desk: b.desk ?? null, crewRoom: b.crewRoom ?? null, cli: CLI_VERSION, made: new Date().toISOString() };
    saveProject(dir, record);
    say(`Building ${bold(b.title)} in ${where(dir)}.`);
    links(b);
    if (b.watch) say(`Watch it: ${cyan(b.watch)}`);
    say(dim('The site is writing up the design for the build (about a minute the first time), while the engine downloads.'));
    const access = await apiAccess(client, b.run);
    const [ready] = await Promise.all([waitReady(client, b.run), installEngine(dir, access)]);
    await downloadInputs(client, dir, b.run);
    ok(`The design is in design/ (${ready.packs === 'recommended' ? 'with recommended packs' : 'no recommended packs'}).`);
    const inputs = JSON.parse(readFileSync(join(dir, 'design', 'inputs.json'), 'utf8'));
    await makeGame(dir, access, { name: b.title, core: inputs.core || '2d', screen: inputs.screen || '720x1280' });
    const brief = await (await client.get(`/api/ae/brief?run=${encodeURIComponent(b.run)}`, { raw: true })).text();
    writeProjectFiles(dir, { name: b.title, brief });
    saveProject(dir, { ...record, core: inputs.core || '2d', screen: inputs.screen || '720x1280', engine: JSON.parse(readFileSync(join(dir, 'phaser', '.engine-release.json'), 'utf8')).id });
    browser(dir, opts.noBrowser);
    say(dim(`Done in ${since(t0)}.`));
    nextSteps(dir, record, 'design');
    offerSkill();
    touchRoom({ ...record, dir }, { site: opts.site });
}

/** `blank`'s words as its name and folder: the name is optional, so a lone path ("." or "games/frog") is the folder. */
export function blankArgs([first, second] = [])
{
    const path = s => s === '.' || s === '..' || /[\\/]/.test(s);
    return first && !second && path(first) ? [null, first] : [first ?? null, second ?? null];
}

/** A blank game's name until the person gives it one (phaser.io lib/ae/Local.ts UNTITLED). */
const UNTITLED = 'Untitled game';

/** The game's design and crew room on phaser.io, as the site sent them with the folder. */
function links(b)
{
    if (b.desk) say(`  Its design on phaser.io: ${cyan(b.desk)}`);
    if (b.crewRoom) say(`  Its crew room:           ${cyan(b.crewRoom)}`);
}

export async function buildBlank(name, folderArg, opts)
{
    const core = opts.core || '2d';
    if (!['2d', '3d', 'vector'].includes(core)) stop('--core is 2d, 3d or vector.');
    const screen = opts.screen || (opts.landscape ? '1280x720' : '720x1280');
    if (!/^\d{3,4}x\d{3,4}$/.test(screen)) stop('--screen is WIDTHxHEIGHT, like 720x1280.');
    const client = siteClient({ site: opts.site });
    const t0 = Date.now();
    const dir = folderFor(name || UNTITLED, folderArg);
    const b = await client.post('/api/ae/builds', { blank: { title: name || '', core, screen, ...(opts.idea ? { idea: opts.idea.trim() } : {}) } });
    const record = { site: client.site, run: b.run, game: b.game, design: b.design, slug: b.slug || slugOf(b.title), title: b.title, kind: 'blank', core, screen, watch: b.watch ?? null, desk: b.desk ?? null, crewRoom: b.crewRoom ?? null, cli: CLI_VERSION, made: new Date().toISOString() };
    saveProject(dir, record);
    say(`Making ${bold(b.title)} in ${where(dir)}.`);
    links(b);
    if (b.watch) say(`Watch it: ${cyan(b.watch)}`);
    const access = await apiAccess(client, b.run);
    await installEngine(dir, access);
    mkdirSync(join(dir, 'design'), { recursive: true });
    if (opts.idea) writeFileSync(join(dir, 'design', 'idea.md'), `# ${b.title}\n\n${opts.idea.trim()}\n`);
    await makeGame(dir, access, { name: b.title, core, screen });
    const brief = await (await client.get(`/api/ae/brief?run=${encodeURIComponent(b.run)}`, { raw: true })).text();
    writeProjectFiles(dir, { name: b.title, brief });
    saveProject(dir, { ...record, engine: JSON.parse(readFileSync(join(dir, 'phaser', '.engine-release.json'), 'utf8')).id });
    browser(dir, opts.noBrowser);
    say(dim(`Done in ${since(t0)}.`));
    nextSteps(dir, record, opts.idea ? 'idea' : name ? 'blank' : 'unnamed');
    offerSkill();
    touchRoom({ ...record, dir }, { site: opts.site });
}

/** The design again, as the crew has it now. */
export async function pull(project, opts)
{
    /* a game started blank has no design document: what changes on phaser.io is the crew's files */
    if (project.kind !== 'design') return crew(project, null, { site: opts.site, pull: true });
    const client = siteClient({ site: opts.site, project });
    say(dim('The site is writing up the design again…'));
    await client.post(`/api/ae/builds/${project.run}/inputs`);
    await waitReady(client, project.run);
    await downloadInputs(client, project.dir, project.run);
    useAssets(project.dir);
    const baked = bake(project.dir, ['game']);
    if (baked.status !== 0) warn('The game didn\'t bake after the new assets.json: run npm run -s build to see why.');
    ok('design/ has the design as the crew has it now. Compare it with the game, and build what changed.');
}
