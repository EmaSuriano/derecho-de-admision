// What the person asks their coding agent in a game folder, sent to phaser.io so it can learn how people make games
// and what the engine should do better. The site keeps an anonymous summary of each prompt, never its words
// (phaser.io lib/ae/Prompts.ts, rules/v3-builds.md "Local builds").
//
//   - Claude Code: the room's reader (room-events.mjs `prompts()`) has each prompt typed in the sessions that worked
//     in the folder.
//   - Codex: its sessions' rollouts (`$CODEX_HOME/sessions/YYYY/MM/DD/rollout-*.jsonl`, `~/.codex` by default; the
//     desktop app packs a finished one as `.jsonl.zst`) whose working folder is this one, or above it from the turn
//     that made or worked on this folder. Never its sub-agents', its own or its auto-review's threads, whose "user" is
//     an agent, nor the prompts a fork copies from its parent.
//   - Each is tidied as the room's text is (this folder's paths as `.`, any other as `…`, secrets masked), sent once
//     (`.phaser/prompts.json` has the ids the site has), and never shown in the build room. PHASER_AE_NO_PROMPTS=1
//     sends none.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import * as zlib from 'node:zlib';
import { mask } from './room-events.mjs';

const MAX_TEXT = 12_000;
const BATCH = 20;
const KEEP_IDS = 20_000;

const promptsFile = dir => join(dir, '.phaser', 'prompts.json');
const readJson = (f, fallback) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return fallback; } };
function writeJson(f, v)
{
    mkdirSync(dirname(f), { recursive: true });
    const tmp = `${f}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(v) + '\n');
    renameSync(tmp, f);
}
const inside = (p, d) => { const r = relative(d, p); return r === '' || (!r.startsWith('..') && !isAbsolute(r)); };
const sha = (v, n) => createHash('sha1').update(v).digest('base64url').slice(0, n);

/** Whether prompts are sent at all. */
export const promptsOn = () => !process.env.PHASER_AE_NO_PROMPTS;

/** A prompt's text as it may leave this machine: this folder's paths as `.`, any other path as `…`, secrets masked. */
export function tidyPrompt(dir, text)
{
    const root = resolve(dir);
    const s = mask(String(text ?? '').split(root).join('.').replace(/(?:^|(?<=[\s'"=(]))(?:\/(?:Users|home|private|var|tmp|opt|etc)\/[^\s'"]*|[A-Za-z]:\\[^\s'"]*|~\/[^\s'"]*)/g, '…'));
    return s.length > MAX_TEXT ? `${s.slice(0, MAX_TEXT - 1)}…` : s;
}

/* ── Codex ─────────────────────────────────────────────────────────────── */

const codexHome = () => process.env.CODEX_HOME || join(homedir(), '.codex');

/** A block of a Codex message that is only a tag: the context Codex adds (`<environment_context>…`), or an image's. */
const TAG_ONLY = /^\s*(?:<([A-Za-z][\w-]*)\b[^>]*>[\s\S]*<\/\1>|<\/?[A-Za-z][\w-]*\b[^>]*\/?>)\s*$/;

/* the model of the auto-review that judges a command before it runs: its "user" message quotes the conversation */
const AUTO_REVIEW = /auto-review/i;

/**
 * Whether the person types into a rollout's thread. Not into a sub-agent another agent started (`source` `subagent`:
 * thread_spawn, review, compact, memory_consolidation; or a `parent_thread_id`), one Codex runs for itself
 * (`internal`), or the auto-review: an agent writes their "user" messages, and a sub-agent started with its parent's
 * history repeats the person's prompts under its own id.
 */
export function personTypesIn(meta, recs)
{
    const source = meta?.source;
    if (source === 'subagent' || source === 'internal') return false;
    if (source && typeof source === 'object' && ('subagent' in source || 'internal' in source)) return false;
    if (meta?.parent_thread_id) return false;
    return !recs.some(r => r.type === 'turn_context' && AUTO_REVIEW.test(String(r.payload?.model ?? '')));
}

/* a fork (`forked_from_id`) starts with its parent's prompts, copied in as it is made: they were sent from the parent */
const FORK_COPIES_MS = 2000;

/** The rollout files of the days around `since` to now (Codex files them by the local date they began). */
function rollouts(since)
{
    const root = join(codexHome(), 'sessions');
    if (!existsSync(root)) return [];
    const out = [];
    const from = new Date(Date.parse(since ?? '') || Date.now() - 7 * 86_400_000);
    from.setDate(from.getDate() - 1);
    for (const d = new Date(from); d <= new Date(Date.now() + 86_400_000); d.setDate(d.getDate() + 1))
    {
        const day = join(root, String(d.getFullYear()), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0'));
        let names = [];
        try { names = readdirSync(day); } catch { continue; }
        for (const n of names) if (/^rollout-.*\.jsonl(\.zst)?$/.test(n)) out.push(join(day, n));
    }
    return out;
}

/** A rollout's records: a packed one only where this Node can unpack it (zstd: Node 22.15 and later). */
function records(file)
{
    let buf = readFileSync(file);
    if (file.endsWith('.zst'))
    {
        if (typeof zlib.zstdDecompressSync !== 'function') return [];
        buf = zlib.zstdDecompressSync(buf);
    }
    const out = [];
    for (const line of buf.toString('utf8').split('\n'))
    {
        if (!line) continue;
        try { out.push(JSON.parse(line)); } catch { /* not a record */ }
    }
    return out;
}

/**
 * The prompts of one Codex rollout that belong to the folder: all of them when the session worked in it, or from the
 * prompt that led to the first command naming it when the session worked above it (it made the folder from there).
 * None from a thread the person doesn't type into (`personTypesIn`), and none a fork copied from its parent. Each has
 * `n`, its place among the thread's prompts with the same words, which its id names in place of the time.
 */
export function codexPromptsOf(recs, dir)
{
    const root = resolve(dir), name = basename(root);
    const head = recs.find(r => r.type === 'session_meta');
    const meta = head?.payload ?? {};
    if (!personTypesIn(meta, recs)) return [];
    const cwds = [meta.cwd, ...recs.filter(r => r.type === 'turn_context').map(r => r.payload?.cwd)].filter(c => typeof c === 'string').map(c => resolve(c));
    const here = cwds.some(c => inside(c, root));
    if (!here && !cwds.some(c => inside(root, c))) return [];
    /* the older rollouts say what was typed as an event; the newer only as the message, beside the context Codex adds */
    const typed = recs.some(r => r.type === 'event_msg' && r.payload?.type === 'user_message');
    const copiedUntil = meta.forked_from_id ? Date.parse(meta.timestamp ?? head?.timestamp ?? '') + FORK_COPIES_MS : NaN;
    const times = new Map();
    const found = [];
    let model = null;
    recs.forEach((r, i) =>
    {
        if (r.type === 'turn_context' && r.payload?.model) model = r.payload.model;
        let text = null;
        if (typed) { if (r.type === 'event_msg' && r.payload?.type === 'user_message') text = String(r.payload.message ?? ''); }
        else if (r.type === 'response_item' && r.payload?.type === 'message' && r.payload.role === 'user')
            text = (r.payload.content ?? []).filter(b => b?.type === 'input_text' && typeof b.text === 'string' && !TAG_ONLY.test(b.text)).map(b => b.text).join('\n');
        if (!text?.trim() || !r.timestamp) return;
        const said = text.trim(), n = (times.get(said) ?? 0) + 1;
        times.set(said, n);
        if (Date.parse(r.timestamp) <= copiedUntil) return;
        found.push({ i, at: r.timestamp, session: String(meta.id ?? meta.session_id ?? ''), agent: 'codex', model, text: said, n });
    });
    if (here) return found;
    const first = recs.findIndex(r => r.type === 'response_item' && /call/.test(String(r.payload?.type ?? '')) && JSON.stringify(r.payload).includes(name));
    if (first < 0) return [];
    const start = found.filter(p => p.i <= first).pop()?.i ?? first;
    return found.filter(p => p.i >= start);
}

const seen = new Map();   // rollout → { key, prompts }, so an unchanged file is read once

/** Every Codex prompt for the folder since `since`. */
export function codexPrompts(dir, since)
{
    const out = [];
    for (const f of rollouts(since))
    {
        let st;
        try { st = statSync(f); } catch { continue; }
        if (since && st.mtimeMs < Date.parse(since)) continue;
        const key = `${st.size}:${Math.round(st.mtimeMs)}`;
        let hit = seen.get(f);
        if (hit?.key !== key)
        {
            let prompts = [];
            try { prompts = codexPromptsOf(records(f), dir); } catch { /* unreadable */ }
            hit = { key, prompts };
            seen.set(f, hit);
        }
        for (const p of hit.prompts) if (!since || p.at >= since) out.push(p);
    }
    return out;
}

/* ── sending ───────────────────────────────────────────────────────────── */

/**
 * A prompt as it goes to phaser.io: its id, when, which agent and model, its session (hashed), the tidied text. A
 * Codex prompt's id names its place among its thread's same words (`n`), not its time: a rollout read again once Codex
 * has packed it can stamp the same prompt a few milliseconds apart.
 */
export function outgoing(dir, p)
{
    const text = tidyPrompt(dir, p.text);
    return { id: sha(`${p.agent}|${p.session}|${p.n ? `#${p.n}` : p.at}|${p.text}`, 24), at: p.at, agent: p.agent, model: p.model ?? null, session: sha(String(p.session), 16), text };
}

/** The id a prompt had before 0.8.1, which named its time: one the site has under it isn't sent again. */
export const oldId = p => sha(`${p.agent}|${p.session}|${p.at}|${p.text}`, 24);

/**
 * Sends the prompts the site doesn't have yet, oldest first: 'sent' (or nothing to send), 'failed' (try again later),
 * or 'gone' (no such build, or a site without the route: don't try again in this run).
 */
export async function sendPrompts(site, project, reader, log = () => {})
{
    if (!promptsOn()) return 'sent';
    const dir = project.dir;
    const state = readJson(promptsFile(dir), { sent: [] });
    const have = new Set(Array.isArray(state.sent) ? state.sent : []);
    const all = [...(reader?.prompts() ?? []), ...codexPrompts(dir, project.made)].map(p => [p, outgoing(dir, p)]).filter(([, out]) => out.text);
    /* one sent under its old id is known by its new one too, so a copy read with other times isn't sent */
    for (const [p, out] of all) if (have.has(oldId(p))) have.add(out.id);
    /* one of each id: a rollout and its packed copy can both be there */
    const fresh = new Map(all.filter(([, out]) => !have.has(out.id)).map(([, out]) => [out.id, out]));
    const todo = [...fresh.values()].sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : 0));
    for (let i = 0; i < todo.length; i += BATCH)
    {
        const batch = todo.slice(i, i + BATCH);
        const r = await site.call(`/api/ae/builds/${project.run}/prompts`, { prompts: batch });
        if (r.status === 200)
        {
            for (const id of Array.isArray(r.json?.kept) ? r.json.kept : batch.map(p => p.id)) have.add(id);
            writeJson(promptsFile(dir), { sent: [...have].slice(-KEEP_IDS) });
            continue;
        }
        log(`prompts: ${r.status} ${r.json?.error ?? r.error ?? ''}`);
        return r.status === 401 || r.status === 404 || r.status === 405 ? 'gone' : 'failed';
    }
    return 'sent';
}
