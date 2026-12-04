// The build room, fed from this folder: phaser.io's pixel-art studio, playing the folder's build live at the watch
// link the site gave when the folder was made (`.phaser/build.json` `watch`), and as a replay after
// (phaser.io lib/ae/Room.ts, rules/v3-builds.md "Local builds").
//
//   - Every command the agent runs in Claude Code carries its session's id (CLAUDE_CODE_SESSION_ID); the CLI notes it
//     in `.phaser/room.json` and makes sure the streamer runs, so a session that made the folder from elsewhere (the
//     Chief's line: `npx @phaser-ae/cli build <game>`) is followed too. Sessions opened in the folder itself are found
//     where Claude Code files them.
//   - The streamer is a detached `phaser-ae room --stream`: every few seconds it reads what the transcripts and play's
//     log gained (room-events.mjs), uploads the pictures the room shows, and sends phaser.io the events that changed.
//     After 20 minutes with nothing new it says the room has stopped and exits; the next command starts it again.
//   - A stretch is the work from the folder's start, or a publish, to the next publish. `publish` sends the stretch's
//     last push itself (not live, with the notes as its report), and the site closes it; the next stretch starts at the
//     next thing asked for or done.
//   - The person's prompts (prompts.mjs) go out beside the room, on their own route, never in it: every 30 seconds
//     and at a publish. The site keeps an anonymous summary of each. PHASER_AE_NO_PROMPTS=1 sends none.

import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { siteFor, tokenFor } from './config.mjs';
import { sendPrompts } from './prompts.mjs';
import { createRoomReader, projectFolderOf, projectsDir } from './room-events.mjs';

const BIN = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'phaser-ae.mjs');
const EVERY = 3000;
const IDLE = 20 * 60_000;
const HELD = 10 * 60_000;   // a publish holds the streamer back at most this long
const PROMPTS = 30_000;   // how often the person's prompts are sent

const roomFile = dir => join(dir, '.phaser', 'room.json');
const pidFile = dir => join(dir, '.phaser', 'room.pid');
const picturesFile = dir => join(dir, '.phaser', 'room-pictures.json');
const logFile = dir => join(dir, '.phaser', 'room.log');

const readJson = (f, fallback) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return fallback; } };
function writeJson(f, v)
{
    mkdirSync(dirname(f), { recursive: true });
    const tmp = `${f}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(v, null, 2) + '\n');
    renameSync(tmp, f);
}

/** The folder's room state: the sessions that worked in it, and when the last stretch was closed. */
export const roomState = dir => readJson(roomFile(dir), { sessions: [], closed: null, publishing: null });
const patchRoom = (dir, patch) => writeJson(roomFile(dir), { ...roomState(dir), ...patch });

/** Is the streamer running for this folder? Its pid, or null. */
function streamerPid(dir)
{
    const pid = Number(readJson(pidFile(dir), {})?.pid);
    if (!pid) return null;
    try { process.kill(pid, 0); return pid; }
    catch (e) { return e.code === 'EPERM' ? pid : null; }
}

/**
 * Called by the CLI's commands in a game folder: notes the Claude Code session running it, and starts the streamer
 * when it isn't running. Never fails the command.
 */
export function touchRoom(project, { site } = {})
{
    try
    {
        const dir = project.dir;
        const session = process.env.CLAUDE_CODE_SESSION_ID;
        if (session && /^[\w-]{8,80}$/.test(session))
        {
            const st = roomState(dir);
            if (!st.sessions.includes(session)) patchRoom(dir, { sessions: [...st.sessions, session].slice(-20) });
        }
        /* a game with no design on phaser.io (made before blank games had one) has no build room */
        if (!project.design || process.env.PHASER_AE_NO_ROOM || streamerPid(dir)) return;
        const log = logFile(dir);
        mkdirSync(dirname(log), { recursive: true });
        try { if (statSync(log).size > 2 * 1048576) renameSync(log, `${log}.1`); } catch { /* no log yet */ }
        const out = openSync(log, 'a');
        const child = spawn(process.execPath, [BIN, 'room', '--stream', ...(site ? ['--site', site] : [])], { cwd: dir, detached: true, stdio: ['ignore', out, out], windowsHide: true });
        child.unref();
        closeSync(out);
        writeJson(pidFile(dir), { pid: child.pid, at: new Date().toISOString() });
    }
    catch { /* the room is never worth failing a command for */ }
}

/** Stop the folder's streamer. */
export function stopRoom(project)
{
    const pid = streamerPid(project.dir);
    if (!pid) return false;
    try { process.kill(pid); } catch { /* gone already */ }
    return true;
}

/** Where each session's transcript was found: Claude Code files it under the folder it started in, wherever that was. */
const found = new Map();

/** Every transcript of the sessions that worked in the folder: the ones the CLI saw, and the ones filed under it. */
function transcripts(dir, sessions, since)
{
    const out = new Set();
    const root = projectsDir();
    let folders = null;
    for (const id of sessions)
    {
        if (found.has(id)) { out.add(found.get(id)); continue; }
        folders ??= existsSync(root) ? readdirSync(root) : [];
        for (const f of folders) { const p = join(root, f, `${id}.jsonl`); if (existsSync(p)) { found.set(id, p); out.add(p); break; } }
    }
    const own = projectFolderOf(dir);
    if (existsSync(own))
        for (const n of readdirSync(own).filter(x => x.endsWith('.jsonl')))
        {
            const p = join(own, n);
            try { if (!since || statSync(p).mtimeMs >= Date.parse(since)) out.add(p); } catch { /* gone */ }
        }
    return [...out];
}

/** phaser.io, from inside the streamer: a failure is a value, never a stop. */
function siteOf(project, site)
{
    const base = siteFor({ site, project });
    let token = null;
    try { token = tokenFor(base); } catch { /* not signed in */ }
    async function call(path, body, { gzip = false } = {})
    {
        if (!token) return { status: 401, json: null };
        const headers = { Authorization: `Bearer ${token}`, 'X-Phaser-AE': 'cli', 'Content-Type': gzip ? 'application/gzip' : 'application/json' };
        const text = JSON.stringify(body);
        try
        {
            const r = await fetch(base + path, { method: 'POST', headers, body: gzip ? gzipSync(text) : text, signal: AbortSignal.timeout(60_000) });
            return { status: r.status, json: await r.json().catch(() => null) };
        }
        catch (e) { return { status: 0, json: null, error: e.message }; }
    }
    return { base, call };
}

/** A hash of a value, for knowing what the site already has. */
const hash = v => createHash('sha1').update(JSON.stringify(v)).digest('base64url').slice(0, 16);

/** The `local:` pictures the data names, swapped for their URLs once uploaded (or dropped). */
async function pictures(dir, site, room, data, log)
{
    const known = readJson(picturesFile(dir), {});
    const refs = new Set();
    const visit = v => { if (typeof v === 'string' && v.startsWith('local:')) refs.add(v); };
    for (const e of data.events) { visit(e.image); visit(e.url); for (const s of e.shots ?? []) visit(s.url); }
    const want = new Map();   // id → { ref, file, key }
    const urlOf = new Map();
    for (const ref of refs)
    {
        const file = join(dir, ref.slice(6));
        let st;
        try { st = statSync(file); } catch { continue; }
        const key = `${ref}|${st.size}|${Math.round(st.mtimeMs)}`;
        if (known[key]) { urlOf.set(ref, known[key]); continue; }
        const name = basename(file).replace(/[^A-Za-z0-9._-]/g, '-').slice(-80);
        want.set(`${createHash('sha1').update(key).digest('hex').slice(0, 10)}-${name}`, { ref, file, key });
    }
    const ids = [...want.keys()];
    for (let i = 0; i < ids.length && room; i += 40)
    {
        const r = await site.call(`/api/ae/builds/${data.run}/room/pictures`, { room, ids: ids.slice(i, i + 40) });
        if (r.status !== 200 || !r.json?.uploads) { log(`pictures: ${r.status} ${r.json?.error ?? r.error ?? ''}`); break; }
        const ups = Object.entries(r.json.uploads);
        for (let j = 0; j < ups.length; j += 4)
            await Promise.all(ups.slice(j, j + 4).map(async ([id, up]) =>
            {
                const w = want.get(id);
                try
                {
                    const put = await fetch(up.url, { method: 'PUT', headers: up.headers, body: readFileSync(w.file), signal: AbortSignal.timeout(120_000) });
                    if (!put.ok) throw new Error(`storage answered ${put.status}`);
                    known[w.key] = up.publicUrl;
                    urlOf.set(w.ref, up.publicUrl);
                }
                catch (e) { log(`picture ${w.ref}: ${e.message}`); }
            }));
        writeJson(picturesFile(dir), known);
    }
    const swap = v => (typeof v === 'string' && v.startsWith('local:') ? urlOf.get(v) ?? null : v);
    return data.events.map(e =>
    {
        if (!('image' in e) && !('url' in e) && !e.shots) return e;
        const x = { ...e };
        if ('image' in x) x.image = swap(x.image);
        if ('url' in x) x.url = swap(x.url);
        if (x.shots) x.shots = x.shots.map(s => ({ ...s, url: swap(s.url) })).filter(s => s.url);
        return x;
    });
}

/**
 * The stretch being streamed: from the folder's start, or from the first thing asked for or done after the last
 * publish (null while there is nothing new since it).
 */
function stretchStart(project, reader)
{
    const { closed } = roomState(project.dir);
    return closed ? reader.activityAfter(closed) : (project.made ?? null);
}

/** One room as the site keeps it, sent: the events from where they first differ from what was sent before. */
async function send(site, project, reader, since, sent, { live, done } = {}, log = () => {})
{
    const d = reader.data(since);
    if (done) d.events.push({ at: new Date().toISOString(), agent: 'lead', kind: 'done', report: done.report, files: reader.filesNow(d.events) });
    const data = { run: project.run, ...d };
    const events = await pictures(project.dir, site, sent.room, data, log);
    const hashes = events.map(hash);
    let keep = 0;
    while (keep < hashes.length && keep < sent.hashes.length && hashes[keep] === sent.hashes[keep]) keep++;
    const head = hash([d.agents, d.assets, live]);
    if (keep === hashes.length && keep === sent.hashes.length && head === sent.head && sent.room) return { status: 'same' };
    const body = { room: sent.room, keep, had: sent.hashes.length, events: events.slice(keep), agents: d.agents, assets: d.assets, screen: d.screen, live: live !== false };
    const r = await site.call(`/api/ae/builds/${project.run}/room`, body, { gzip: true });
    if (r.status === 200) return { status: 'sent', sent: { room: r.json.room, hashes, head }, watch: r.json.watch };
    if (r.status === 409) return { status: 'again', sent: { room: r.json?.room ?? null, hashes: [], head: null } };
    return { status: 'failed', code: r.status, error: r.json?.error ?? r.error ?? '' };
}

/** The streamer: `phaser-ae room --stream`, detached, for as long as the folder's build is being worked on. */
export async function streamRoom(project, { site } = {})
{
    const dir = project.dir;
    const log = line => console.log(`${new Date().toISOString()} ${line}`);
    writeJson(pidFile(dir), { pid: process.pid, at: new Date().toISOString() });
    const s = siteOf(project, site);
    log(`streaming ${project.run} to ${s.base}`);
    const reader = createRoomReader(dir, { screen: project.screen });
    let sent = { room: null, hashes: [], head: null };
    let closed = roomState(dir).closed;
    let quietSince = Date.now(), live = true, failures = 0;
    let prompts = 0, promptsGone = false;
    for (;;)
    {
        if (Number(readJson(pidFile(dir), {})?.pid) !== process.pid) { log('another streamer took over'); return; }
        const st = roomState(dir);
        if (st.closed !== closed) { closed = st.closed; sent = { room: null, hashes: [], head: null }; log(`stretch closed at ${closed}`); }
        const held = st.publishing && Date.now() - Date.parse(st.publishing) < HELD;
        /* every session since the folder was made, so a prompt from an earlier stretch is still sent; the room keeps to its own */
        reader.sessions(transcripts(dir, st.sessions, project.made));
        if (reader.update()) { quietSince = Date.now(); live = true; }
        if (!promptsGone && Date.now() >= prompts)
        {
            const r = await sendPrompts(s, project, reader, log).catch(e => { log(`prompts: ${e.message}`); return 'failed'; });
            promptsGone = r === 'gone';
            prompts = Date.now() + (r === 'failed' ? 5 * PROMPTS : PROMPTS);
        }
        const since = stretchStart(project, reader);
        const quiet = Date.now() - quietSince > IDLE;
        if (!held && since && (live || !quiet))
        {
            const r = await send(s, project, reader, since, sent, { live: !quiet }, log);
            if (r.status === 'sent') { sent = r.sent; failures = 0; if (quiet) { live = false; log('quiet: the room has stopped'); } }
            else if (r.status === 'again') { sent = r.sent; log(`the site asked for the whole room (${sent.room ?? 'a new stretch'})`); }
            else if (r.status === 'failed')
            {
                failures++;
                log(`push failed: ${r.code} ${r.error}`);
                /* signed out, no such build, or a game the site keeps no room for: trying again won't change it */
                if (r.code === 400 || r.code === 401 || r.code === 404) return;
            }
        }
        if (quiet && (!live || !since || failures > 10)) { log('nothing new for 20 minutes: stopping'); return; }
        await new Promise(t => setTimeout(t, failures ? Math.min(60_000, EVERY * 2 ** Math.min(failures, 5)) : EVERY));
    }
}

/**
 * The stretch's last push, from `publish`: the room as it ends, not live, with the notes as its report. The streamer
 * is held back until `closeRoom` (or ten minutes). Returns whether the site has it.
 */
export async function finishRoom(project, notes, { site } = {})
{
    patchRoom(project.dir, { publishing: new Date().toISOString() });
    try
    {
        const s = siteOf(project, site);
        const reader = createRoomReader(project.dir, { screen: project.screen });
        const st = roomState(project.dir);
        reader.sessions(transcripts(project.dir, st.sessions, project.made));
        reader.update();
        await sendPrompts(s, project, reader).catch(() => 'failed');
        const since = stretchStart(project, reader);
        if (!since) return false;
        const last = { live: false, done: { report: notes || null } };
        /* the first send finds the stretch; the second puts up its pictures, which need the stretch's name */
        let r = await send(s, project, reader, since, { room: null, hashes: [], head: null }, last);
        if (r.status === 'again' || r.status === 'sent') r = await send(s, project, reader, since, r.sent, last);
        return r.status === 'sent' || r.status === 'same';
    }
    catch { return false; }
}

/** After a publish: the stretch is closed (`published`), or the streamer goes on as it was. */
export function closeRoom(project, published)
{
    try { patchRoom(project.dir, { publishing: null, ...(published ? { closed: new Date().toISOString() } : {}) }); }
    catch { /* never fails a publish */ }
}
