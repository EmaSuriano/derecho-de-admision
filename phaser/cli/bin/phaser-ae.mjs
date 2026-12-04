#!/usr/bin/env node
// phaser-ae: build the games you design on phaser.io on your own machine, with your own coding agent.
// Zero dependencies: Node 20 or later and its built-ins.

import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { needProject, siteFor } from '../lib/config.mjs';
import { changes } from '../lib/changes.mjs';
import { doctor } from '../lib/doctor.mjs';
import { bake, fetchUiFonts, installEngine } from '../lib/engine.mjs';
import { blankArgs, buildBlank, buildDesign, claudeLaunch, claudeSettings, CLI_VERSION, copyCli, pull, refreshScripts } from '../lib/folder.mjs';
import { serveSignIn } from '../lib/signin.mjs';
import { setup } from '../lib/skill.mjs';
import { crew, tool } from '../lib/crew.mjs';
import { credits, gdd, idea, playtest, status, tools } from '../lib/about.mjs';
import { upload } from '../lib/upload.mjs';
import { games, openSite } from '../lib/games.mjs';
import { login, logout, whoami } from '../lib/login.mjs';
import { add, info, installed, search } from '../lib/packs.mjs';
import { publish } from '../lib/publish.mjs';
import { stopRoom, streamRoom, touchRoom } from '../lib/room.mjs';
import { serve } from '../lib/serve.mjs';
import { apiAccess, siteClient } from '../lib/site.mjs';
import { bold, cyan, dim, flag, ok, playScript, red, say, Stop, stop, warn, words } from '../lib/ui.mjs';

const HELP = `${bold('phaser-ae')} ${CLI_VERSION}: build the games you design on phaser.io on your own machine, with your own coding agent.

${bold('Your account')}
  phaser-ae setup                    sign in, and teach Claude Code about Phaser AE (--remove takes that out)
  phaser-ae login                    sign in again through your browser (any command signs you in when it has to)
  phaser-ae whoami                   who you're signed in as
  phaser-ae logout

${bold('Your games')}
  phaser-ae games                    your designs and games, and where to play them
  phaser-ae new                      open the crew on phaser.io for a new game idea
  phaser-ae design <game>            open a design on phaser.io, to work on it with the crew
  phaser-ae credits                  your credits (--buy opens the page to buy more)

${bold('About the game on phaser.io')}  ${dim('(in the game\'s folder)')}
  phaser-ae status                   the game at a glance, with its links
  phaser-ae tools [<tool>]           every tool, linked to this game (--open opens one)
  phaser-ae tool <tool> "<prompt>"   ask one tool's bot ("show me the logo", "what sprites are there?", "make a
                                     victory jingle"); what it shows lands in design/shown/ (--open opens it)
  phaser-ae crew                     who is on the crew, and what each is doing
  phaser-ae gdd                      the design document as it is now, into design/design.md
  phaser-ae idea "<idea>"            the game's idea onto its design (--title "<name>" names it)
  phaser-ae playtest                 open the latest version's playtest page

${bold('Building')}
  phaser-ae build <game> [folder]    a folder to build a design in: its design, the engine, the brief
  phaser-ae blank [name] [folder]    a fresh game with no design, named or not (--core 2d|3d|vector, --landscape, --idea "…")
  phaser-ae pull                     the design again, as the crew has it now
  phaser-ae packs search <words>     find expansion packs for what the game needs
  phaser-ae packs info <id>          one pack: what it does, its options, its reference
  phaser-ae packs add <id> [<id>…]   download packs into the game and its manifest
  phaser-ae packs list               the packs in the game
  phaser-ae play <steps…>            play the game: npm run -s play -- "shot"
  phaser-ae serve                    the game on localhost, built again when the code changes
  phaser-ae changes                  the designer's change requests from the review page (--wait waits for them)
  phaser-ae crew "<request>"         ask the game's crew on phaser.io for art or sound, follow them, bring it in
                                     (--follow keeps following, --answer "<reply>" answers the Chief, --pull brings in)
  phaser-ae upload <file…>           your own files into the game on phaser.io, each by a key in assets.json (Pro)
                                     (--note "<what it's for>", --key <key>, --resize, --list, --remove <key>)
  phaser-ae publish "<what changed>" put the game on phaser.io as its next version
  phaser-ae room                     the link to watch the game being built, live (--stop stops following)
  phaser-ae update                   the latest engine and CLI in this folder
  phaser-ae doctor                   check this machine (--fix gets Chromium)

${dim('--site <url> talks to another phaser.io (a dev server). Inside a game folder, the folder\'s commands are also npm scripts: npm run -s build | smoke | play | packs | serve | crew | tool | upload | publish | playtest | status | tools | credits | gdd | idea.')}`;

const argv = process.argv.slice(2);
const [cmd, ...rest] = argv;
const site = flag(argv, 'site');
const SWITCHES = ['prototype', 'no-browser', 'landscape', 'json', 'no-shots', 'no-watch', 'fix', 'help', 'touch', 'stream', 'stop', 'follow', 'pull', 'list', 'remove', 'resize', 'serve', 'open', 'buy'];
const args = words(rest, SWITCHES);
const has = name => argv.includes(`--${name}`);

/** The game folder this command runs in, with its build room following it (room.mjs). */
function folder()
{
    const project = needProject();
    touchRoom(project, { site });
    return project;
}

/** The build room's link: the folder's, or the site's once the room's first update has made it. */
async function room()
{
    const project = needProject();
    if (has('stream')) return streamRoom(project, { site });
    if (has('stop')) return say(stopRoom(project) ? 'The build room stopped following this folder. Any phaser-ae command starts it again.' : 'The build room isn\'t following this folder.');
    if (!project.design) stop('This game has no design on phaser.io, so it has no build room.');
    touchRoom(project, { site });
    const client = siteClient({ site, project });
    for (let i = 0; i < 6; i++)
    {
        const b = await client.get(`/api/ae/builds/${project.run}`);
        if (b.watch) return say(`Watch it: ${cyan(b.watch)}\n${dim('Live while this folder\'s game is being built; a replay of each version after it is published.')}`);
        await new Promise(t => setTimeout(t, 2000));
    }
    stop('The build room has no link yet. Run phaser-ae room again in a moment.');
}

async function packs(sub, ids)
{
    const project = folder();
    if (sub === 'list' || !sub)
    {
        const list = installed(join(project.dir, 'game'));
        for (const p of list) say(`${p.id} ${dim(p.version)}`);
        return say(dim(`${list.length} packs in the game. Search the registry: phaser-ae packs search "<what the game needs>"`));
    }
    const client = siteClient({ site, project });
    const access = await apiAccess(client);
    if (sub === 'search') return search(access, project.dir, ids.join(' '), Number(flag(argv, 'limit') ?? 8));
    if (sub === 'info' || sub === 'get') return ids[0] ? info(access, project.dir, ids[0]) : stop('Name the pack: phaser-ae packs info <id>');
    if (sub === 'add')
    {
        for (const line of await add(access, project.dir, ids)) say(line);
        await fetchUiFonts(project.dir);
        const baked = bake(project.dir, ['game']);
        if (baked.status !== 0) stop(`The game didn't bake with them:\n${baked.out.trim().split('\n').slice(-6).join('\n')}`);
        return ok('Baked: game/engine.ts has them, and game/docs/ has their reference pages.');
    }
    stop(`phaser-ae packs ${sub}: use search, info, add or list.`);
}

async function main()
{
    if (!cmd || cmd === 'help' || has('help')) return say(HELP);
    switch (cmd)
    {
        case 'version': case '--version': case '-v': return say(CLI_VERSION);
        case 'setup': return setup({ site, remove: has('remove') });
        /* --serve is the detached half of a sign-in (signin.mjs), started by whichever command needed one */
        case 'login': return has('serve') ? serveSignIn(siteFor({ site }), flag(argv, 'state')) : login(args, { site, token: flag(argv, 'token') });
        case 'logout': return logout(site);
        case 'whoami': return whoami(site);
        case 'games': case 'list': return games({ site, json: has('json') });
        case 'new': return openSite({ site });
        case 'design': return args[0] ? openSite({ site }, args[0]) : stop('Name the design: phaser-ae design <game>. phaser-ae games lists yours.');
        case 'build': return buildDesign(args[0], args[1], { site, prototype: has('prototype'), noBrowser: has('no-browser') });
        case 'blank':
        {
            /* the name is optional: "blank ." makes an unnamed game here */
            const [name, dir] = blankArgs(args);
            return buildBlank(name, dir, { site, core: flag(argv, 'core'), screen: flag(argv, 'screen'), landscape: has('landscape'), idea: flag(argv, 'idea'), noBrowser: has('no-browser') });
        }
        case 'pull': return pull(folder(), { site });
        case 'packs': return packs(args[0], args.slice(1));
        case 'play':
        {
            const project = folder();
            const passthrough = ['session', 'seed', 'max-shots'].flatMap(f => flag(argv, f) ? [`--${f}`, flag(argv, f)] : []);
            const script = playScript(args);
            if (!script) stop('Say what to do: phaser-ae play "shot" (steps: shot, wait <s>, tap <x> <y>, key <Code>, scene <name>, cheat, inspect, restart, stop)');
            const r = spawnSync(process.execPath, [join(project.dir, 'phaser', 'bin', 'bake.mjs'), 'play', 'game', script, ...passthrough, ...(has('touch') ? ['--touch'] : [])], { cwd: project.dir, stdio: 'inherit' });
            process.exitCode = r.status ?? 1;
            return;
        }
        case 'serve': return serve(folder(), { port: flag(argv, 'port'), watch: !has('no-watch') });
        case 'changes': return changes(folder(), { site, wait: has('wait') ? (Number(flag(argv, 'wait')) || true) : false });
        case 'playtest': return playtest(folder(), { site, noBrowser: has('no-browser') });
        case 'status': return status({ site, design: flag(argv, 'design') });
        case 'tools': return tools({ site, design: flag(argv, 'design'), open: has('open') }, args[0]);
        case 'credits': return credits({ site, buy: has('buy') });
        case 'gdd': return gdd({ site, design: flag(argv, 'design') });
        /* tool <tool> "<prompt>", or tool --id <tool> --prompt "<prompt>" */
        case 'tool': return tool(folder(), flag(argv, 'id') ?? args[0], flag(argv, 'prompt') ?? (flag(argv, 'id') ? args : args.slice(1)).join(' '), { site, open: has('open'), wait: Number(flag(argv, 'wait')) || null });
        case 'idea': return idea(folder(), args.join(' '), { site, title: flag(argv, 'title') });
        case 'crew': return crew(folder(), args.join(' '), { site, answer: flag(argv, 'answer'), follow: has('follow'), pull: has('pull'), wait: Number(flag(argv, 'wait')) || null });
        case 'upload': return upload(folder(), args, { site, key: flag(argv, 'key'), note: flag(argv, 'note'), list: has('list'), remove: has('remove'), resize: has('resize') });
        case 'publish': return publish(folder(), args.join(' ') || flag(argv, 'notes'), { site, noShots: has('no-shots') });
        case 'room': return room();
        case 'update':
        {
            const project = needProject();
            await installEngine(project.dir, await apiAccess(siteClient({ site, project })));
            if (copyCli(project.dir)) ok(`The folder's CLI is ${CLI_VERSION}.`);
            if (refreshScripts(project.dir)) ok('The folder\'s commands are up to date.');
            if ([claudeLaunch(project.dir), claudeSettings(project.dir)].some(Boolean)) ok('The folder\'s settings for Claude Code are up to date.');
            /* the game's engine.ts, docs and tsconfig.json come from the engine: bake them again with this one */
            if (bake(project.dir, ['game']).status === 0) ok('The game is baked again with this engine.');
            else warn('The game didn\'t bake with this engine. Run npm run -s build to see why.');
            return;
        }
        case 'doctor': { const bad = await doctor({ site, fix: has('fix') }); process.exitCode = bad ? 1 : 0; return; }
        default: stop(`No command "${cmd}". phaser-ae help lists them.`);
    }
}

main().catch((e) =>
{
    if (e instanceof Stop) { console.error(`${red('✗')} ${e.message}`); process.exitCode = 1; return; }
    console.error(`${red('✗')} Something went wrong in phaser-ae: ${e.message}\n${dim('If it keeps happening, tell us at https://phaser.io/contact with the command you ran.')}`);
    if (process.env.PHASER_AE_DEBUG) console.error(e.stack);
    process.exitCode = 1;
});
