// The game's crew on phaser.io, asked by the agent building the game in this folder. A request goes to the Chief as
// the designer's own line; the crew is followed until they're done, the Chief asks the designer something, or a
// minute and a half has gone (agents' commands time out); and what they made comes into the game: the design's
// assets.json into game/, what each file is for in design/assets.md, the pictures in design/crew/ to look at
// (phaser.io lib/ae/Crew.ts, rules/v3-builds.md "Local builds").
//
//   phaser-ae crew                       who is on the crew, and what each is doing (about.mjs)
//   phaser-ae crew "<request>"           ask the crew, then follow them
//   phaser-ae crew --answer "<reply>"    the designer's answer to the Chief's question, then follow on
//   phaser-ae crew --follow              follow the request again
//   phaser-ae crew --pull                bring in what the crew has made, with no request (work asked for on phaser.io)
//   phaser-ae tool <tool> "<prompt>"     the same, to one tool's bot (logo, sprites, music…), as if typed into that
//                                        tool's own prompt box; what the bot shows lands in design/shown/
//
// .phaser/crew.json keeps the request being followed: its chain, where its feed was read to, and what was asked.

import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { openBrowser } from './signin.mjs';
import { dirname, join, relative } from 'node:path';
import { crewList } from './about.mjs';
import { bake } from './engine.mjs';
import { siteClient } from './site.mjs';
import { bold, cyan, dim, ok, say, stop, warn } from './ui.mjs';

const WINDOW = 90_000;
const EVERY = 3000;
const stateFile = dir => join(dir, '.phaser', 'crew.json');

const readJson = (f, fallback) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return fallback; } };
function writeJson(f, v)
{
    mkdirSync(dirname(f), { recursive: true });
    const tmp = `${f}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(v, null, 2) + '\n');
    renameSync(tmp, f);
}

/** Every file in an assets.json, by pack and key: what it loads (a url, or a sprite's file) and its kind. */
export function filesOf(assets)
{
    const out = new Map();
    for (const [pack, items] of Object.entries(assets?.packs ?? {}))
        for (const it of Array.isArray(items) ? items : []) out.set(`${pack}/${it.key}`, { pack, key: it.key, kind: it.kind, at: it.url ?? it.file ?? '' });
    return out;
}

/** What changed between two assets.json: files added, changed (the same key, another file) and gone. */
export function assetChanges(before, after)
{
    const a = filesOf(before), b = filesOf(after);
    return {
        added: [...b.values()].filter(f => !a.has(`${f.pack}/${f.key}`)),
        changed: [...b.values()].filter(f => a.has(`${f.pack}/${f.key}`) && a.get(`${f.pack}/${f.key}`).at !== f.at),
        gone: [...a.values()].filter(f => !b.has(`${f.pack}/${f.key}`)),
    };
}

/** A file's address: a full one as it is, a name under the pack's baseURL; a sprite's copy at the size the game loads. */
function addressOf(assets, f)
{
    if (f.kind === 'sprite') return assets.spriteSize ? `${assets.baseURL}${f.at}-${assets.spriteSize}.webp` : null;
    return /^https?:\/\//.test(f.at) ? f.at : `${assets.baseURL ?? ''}${f.at}`;
}

/** The design's files into the game (the crew's and the designer's uploads): assets.json, the notes on each, the new pictures; the game baked again. */
export async function bringIn(project, got)
{
    const dir = project.dir;
    const game = join(dir, 'game', 'assets.json');
    const before = readJson(game, null);
    const after = JSON.parse(got.json);
    const { added, changed, gone } = assetChanges(before, after);
    mkdirSync(join(dir, 'design'), { recursive: true });
    writeFileSync(game, got.json);
    writeFileSync(join(dir, 'design', 'assets.json'), got.json);
    if (got.notes) writeFileSync(join(dir, 'design', 'assets.md'), `${got.notes}\n`);
    if (!added.length && !changed.length && !gone.length) return say(dim('Nothing new in the game\'s files.'));

    /* the pictures, to look at: the agent can see a picture, not hear a sound */
    const pictures = [];
    for (const f of [...added, ...changed].filter(x => x.kind === 'image' || x.kind === 'sprite'))
    {
        const url = addressOf(after, f);
        if (!url) continue;
        try
        {
            const r = await fetch(url, { signal: AbortSignal.timeout(60_000) });
            if (!r.ok) continue;
            const ext = (/\.(png|webp|jpe?g|gif|svg)(?:\?|$)/i.exec(url)?.[1] ?? 'png').toLowerCase();
            const file = join(dir, 'design', 'crew', `${f.pack}-${f.key}.${ext}`);
            mkdirSync(dirname(file), { recursive: true });
            writeFileSync(file, Buffer.from(await r.arrayBuffer()));
            pictures.push(relative(dir, file));
        }
        catch { /* the file is still in assets.json; only the copy to look at is missing */ }
    }
    if (bake(dir, ['game']).status !== 0) warn('The game didn\'t bake with the new assets.json. Run npm run -s build to see why.');
    const line = (mark, f) => `  ${mark} ${f.pack}/${bold(f.key)} (${f.kind})`;
    say(`\n${bold('The game\'s files')} (game/assets.json; what each is for: design/assets.md):`);
    for (const f of added) say(line('+', f));
    for (const f of changed) say(line('~', f));
    for (const f of gone) say(line('-', f));
    if (pictures.length) say(`Pictures to look at: ${pictures.join(', ')}`);
    say(dim('Put each new file into the game by its key, check it with play, and tell them what came in.'));
}

/** What the bots showed under their replies (their `show` tool): into design/shown/, each with its link. */
async function showFiles(project, shown, opts)
{
    if (!shown?.length) return;
    const saved = [];
    for (const f of shown)
    {
        const ext = (/\.([a-z0-9]{2,5})(?:\?|$)/i.exec(f.url)?.[1] ?? 'bin').toLowerCase();
        const base = String(f.name || f.id).replace(/\.[a-z0-9]{2,5}$/i, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || f.id;
        const file = join(project.dir, 'design', 'shown', `${base}.${ext}`);
        try
        {
            const r = await fetch(f.url, { signal: AbortSignal.timeout(60_000) });
            if (!r.ok) throw new Error(String(r.status));
            mkdirSync(dirname(file), { recursive: true });
            writeFileSync(file, Buffer.from(await r.arrayBuffer()));
            saved.push({ ...f, at: relative(process.cwd(), file) || file });
        }
        catch { saved.push({ ...f, at: null }); }
    }
    say(`\n${bold('Shown')} (${saved.filter(s => s.at).length ? 'saved in design/shown/: look at the pictures before you describe them' : 'not saved'}):`);
    for (const s of saved) say(`  ${s.name || s.id} ${dim(`(${s.kind})`)}${s.at ? ` ${cyan(s.at)}` : ''}\n    ${cyan(s.url)}`);
    if (opts.open) for (const s of saved.slice(0, 3)) openBrowser(s.url);
}

/** Follow the request until the crew is done, the Chief asks something, or the window closes. */
async function follow(client, project, st, windowMs)
{
    const who = project.kind === 'design' ? 'designer' : 'person';
    const until = Date.now() + windowMs;
    let shown = '';
    for (;;)
    {
        const p = await client.get(`/api/ae/builds/${project.run}/crew?chain=${encodeURIComponent(st.chain)}&since=${st.since}`);
        for (const line of p.lines) say(`  ${line}`);
        shown = p.lines.at(-1) ?? shown;
        st.since = p.since;
        writeJson(stateFile(project.dir), st);
        if (p.state === 'working')
        {
            if (Date.now() < until) { await new Promise(t => setTimeout(t, EVERY)); continue; }
            say(`\n${bold('The crew is still working.')} Run ${bold('npm run -s crew -- --follow')} to keep following (you can build in between).`);
            return;
        }
        /* the Chief's last word, unless the last line shown was it (a room line is on one line, clipped with …) */
        const said = (p.reply ?? '').replace(/\s+/g, ' ').trim();
        const last = shown.slice(shown.indexOf(': ') + 2).replace(/…$/, '');
        if (said && !(last && said.startsWith(last))) say(`\n${bold(st.chief ?? 'Chief')}: ${p.reply}`);
        await showFiles(project, p.shown, st);
        if (p.assets) await bringIn(project, p.assets);
        if (p.state === 'asking')
        {
            say(`\n${bold(`${st.chief ?? 'The Chief'} is asking the ${who} something.`)} Ask them, and don't answer for them. Then: ${bold('npm run -s crew -- --answer "<their reply>"')}`);
            process.exitCode = 2;
        }
        else if (p.state === 'stopped') { warn(`The crew stopped: ${p.stopped}`); process.exitCode = 1; }
        else ok('The crew is done.');
        return;
    }
}

/** The person's words to one tool of the game: that tool's bot answers, shows what it means, and makes what's asked. */
export async function tool(project, kind, request, opts = {})
{
    if (!project.design) stop('This game has no design on phaser.io: it was made before local games had one. Make a new folder with phaser-ae blank to get one.');
    const text = String(request ?? '').trim();
    if (!kind || !text) stop('Name the tool and say what to ask it: phaser-ae tool <tool> "<question>" (phaser-ae tools lists them).');
    const client = siteClient({ site: opts.site, project });
    const r = await client.post(`/api/ae/builds/${project.run}/tool`, { tool: kind.toLowerCase(), text });
    const st = { chain: r.chain, since: 0, asked: text, chief: r.chief, room: r.room, tool: kind.toLowerCase(), open: !!opts.open, at: new Date().toISOString() };
    writeJson(stateFile(project.dir), st);
    say(`Asked ${r.chief}, on ${cyan(r.page)}`);
    if (!r.queued) warn('phaser.io\'s crew isn\'t running right now; the request waits until it is.');
    return follow(client, project, st, opts.wait ? opts.wait * 1000 : WINDOW);
}

export async function crew(project, request, opts = {})
{
    if (!project.design) stop('This game has no crew on phaser.io: it was made before local games had a design. Make a new folder with phaser-ae blank to get one.');
    const client = siteClient({ site: opts.site, project });
    if (opts.pull)
    {
        say(dim('Bringing in what the crew has made…'));
        return bringIn(project, await client.get(`/api/ae/builds/${project.run}/crew/assets`));
    }
    let st = readJson(stateFile(project.dir), null);
    const text = String(opts.answer ?? request ?? '').trim();
    /* no request: who is on the crew, and what each is doing */
    if (!text && opts.answer === undefined && !opts.follow) return crewList(project, opts);
    if (opts.answer !== undefined && !st) stop('There is no request from this folder for an answer to go to. Ask the crew first: npm run -s crew -- "<what to make>"');
    if (text)
    {
        const answering = opts.answer !== undefined;
        const r = await client.post(`/api/ae/builds/${project.run}/crew`, { text, ...(answering ? { chain: st.chain } : {}) });
        st = { ...(answering ? st : {}), chain: r.chain, since: answering && st.chain === r.chain ? st.since : 0, asked: answering ? st.asked : text, chief: r.chief, room: r.room, at: new Date().toISOString() };
        writeJson(stateFile(project.dir), st);
        if (r.hired?.length) say(`The crew has ${r.hired.join(', ')} now, to make the game's files.`);
        say(`${answering ? 'Answered' : 'Asked'} ${r.chief}. The crew room: ${cyan(r.room)}`);
        if (!r.queued) warn('phaser.io\'s crew isn\'t running right now; the request waits until it is.');
    }
    else if (!st) stop('Nothing to follow. Ask the crew first: npm run -s crew -- "<what to make>"');
    return follow(client, project, st, opts.wait ? opts.wait * 1000 : WINDOW);
}
