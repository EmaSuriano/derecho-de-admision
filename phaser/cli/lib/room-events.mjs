// The build room's events from a game folder: what phaser.io's build room plays (its player and studio, in phaser.io
// packages/build-room), made from what the folder's agent leaves on this machine. A port of the room's adapter for
// hosted builds (phaser.io scripts/buildlab/room/adapter.mjs), with three differences:
//
//   - the files are read a piece at a time as they grow (a Claude Code transcript holds every picture the agent
//     looked at, so it runs to tens of MB), and only the events are kept;
//   - there is no lead's stream: the agent's thinking is read off the transcript's timing, and one agent builds the
//     whole game, with its sub-agents as helpers;
//   - only the build goes out: paths are made relative to the folder, anything outside it is dropped, values that
//     look like secrets are masked, and tokens are counted with no price.
//
// It reads:
//   - the Claude Code sessions that worked in the folder (~/.claude/projects/*/<session>.jsonl) and their sub-agents
//     (<session>/subagents/*.jsonl, each with a .meta.json naming its type);
//   - play's log, game/play/events.jsonl: every play command and its shots (in game/shots/);
//   - game/assets.json (the crew's art and sound) and game/manifest.json (the packs).
//
// A picture is named `local:<path in the folder>`; the streamer (room.mjs) uploads it and puts its URL in.
//
// The person's prompts are read here too (`prompts()`), tidied the same way, but they are never in the room's events:
// prompts.mjs sends them to phaser.io on their own, which keeps an anonymous summary of each.

import { closeSync, existsSync, openSync, readdirSync, readFileSync, readSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path';

const IMAGE = /\.(png|jpe?g|webp|gif)$/i;
const LABEL = { lead: 'Lead', fixer: 'Fixer', player: 'Player', helper: 'Helper' };

const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const firstLine = s => String(s ?? '').replace(/[*`#>]/g, '').trim().split('\n').find(l => l.trim()) ?? '';
const readJson = (f, fallback = null) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return fallback; } };
const toSlash = p => p.split(sep).join('/');

/** Values that look like secrets, masked: keys, tokens, passwords, `.env` lines. */
const SECRETS = [
    /\b(?:sk|pk|rk)-[A-Za-z0-9_-]{16,}/g, /\bpga_[A-Za-z0-9_-]{8,}/g, /\bv3b\.[A-Za-z0-9._-]{8,}/g, /\bgh[pousr]_[A-Za-z0-9]{20,}/g,
    /\bxox[abpr]-[A-Za-z0-9-]{10,}/g, /\bAKIA[0-9A-Z]{16}\b/g, /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{4,}/g,
    /\b[A-Za-z0-9+/]{40,}={0,2}(?=["'\s]|$)/g,
];
export function mask(text)
{
    let s = String(text ?? '');
    s = s.replace(/\b([A-Za-z0-9_]*(?:KEY|TOKEN|SECRET|PASSWORD|PASSWD)[A-Za-z0-9_]*)(\s*[=:]\s*)(['"]?)[^\s'"]+\3/gi, '$1$2$3…$3');
    s = s.replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/g, '$1 …');
    for (const re of SECRETS) s = s.replace(re, '…');
    return s;
}

/** Where Claude Code keeps its transcripts. */
export const projectsDir = () => join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'projects');
/** The folder Claude Code files a working directory's sessions under. */
export const projectFolderOf = dir => join(projectsDir(), resolve(dir).replace(/[^A-Za-z0-9]/g, '-'));

/** What Claude Code adds to a message the person sent, or sends as one (a background task's end): never what they asked. */
const ADDED = /<(system-reminder|ide_opened_file|ide_selection|ide_diagnostics|user-prompt-submit-hook|task-notification)\b[^>]*>[\s\S]*?<\/\1>/g;

/**
 * The words of a prompt the person typed, from a Claude Code message's content: null for a slash command, a shell
 * command (`!`), an interruption, or a message that is only what Claude Code added.
 */
export function promptText(content)
{
    const text = typeof content === 'string' ? content : Array.isArray(content) ? content.filter(b => b?.type === 'text').map(b => b.text ?? '').join('\n') : '';
    if (/^\s*<(command-|local-command|bash-)/.test(text) || /^\s*\[Request interrupted by user/.test(text)) return null;
    const words = text.replace(ADDED, '').trim();
    return words || null;
}

/** A file read a piece at a time: each call gives the lines added since the last, parsed. */
export function tail(file)
{
    let offset = 0, rest = Buffer.alloc(0);
    return {
        file,
        size: () => { try { return statSync(file).size; } catch { return 0; } },
        read()
        {
            let size;
            try { size = statSync(file).size; } catch { return []; }
            if (size < offset) { offset = 0; rest = Buffer.alloc(0); }   // rewritten from the start
            if (size === offset) return [];
            const buf = Buffer.alloc(size - offset);
            const fd = openSync(file, 'r');
            try { readSync(fd, buf, 0, buf.length, offset); } finally { closeSync(fd); }
            offset = size;
            const all = rest.length ? Buffer.concat([rest, buf]) : buf;
            const end = all.lastIndexOf(0x0a);
            if (end < 0) { rest = all; return []; }
            rest = all.subarray(end + 1);
            const out = [];
            for (const line of all.subarray(0, end).toString('utf8').split('\n'))
            {
                if (!line) continue;
                try { out.push(JSON.parse(line)); } catch { /* not a record */ }
            }
            return out;
        },
    };
}

/** What a shell command is in a game folder: play, build, smoke, bake, a pack added, publishing, or something else. */
export function shellKind(cmd)
{
    const c = String(cmd);
    if (/\b(?:npm run(?: -s)? play|phaser-ae(?:\.mjs)? play|bake\.mjs play)\b/.test(c)) return 'play';
    if (/\b(?:npm run(?: -s)? publish|phaser-ae(?:\.mjs)? publish)\b/.test(c)) return 'publish';
    if (/\b(?:npm run(?: -s)? smoke|bake\.mjs smoke)\b/.test(c)) return 'smoke';
    if (/\b(?:npm run(?: -s)? build|bake\.mjs build)\b/.test(c)) return 'build';
    if (/\b(?:npm run(?: -s)? packs(?: --)? add|phaser-ae(?:\.mjs)? packs add)\b/.test(c)) return 'packs';
    if (/\b(?:npm run(?: -s)? bake|bake\.mjs game)\b/.test(c)) return 'bake';
    return 'shell';
}

/** The steps of a play command: its quoted script. */
const playScript = cmd => (String(cmd).match(/\bplay(?:\s+--)?\s+(["'])((?:(?!\1)[^\\]|\\.)*)\1/) ?? [])[2] ?? '';

/** Numbered (or bulleted) items of a list sent to a helper. */
function fixItems(text)
{
    const numbered = [], bullets = [];
    for (const l of String(text).split('\n'))
    {
        const n = l.match(/^\s*(?:\*\*)?(\d+)[.)]\s+(.+)/);
        if (n) numbered.push(clip(n[2].replace(/\*\*/g, '').trim(), 110));
        else { const b = l.match(/^\s{0,3}[-*]\s+(.+)/); if (b) bullets.push(clip(b[1].replace(/\*\*/g, '').trim(), 110)); }
    }
    return (numbered.length >= 2 ? numbered : bullets).slice(0, 24).map(mask);
}

/** Files a heredoc writes in a shell command (`cat > f <<'EOF' … EOF`). */
function heredocs(cmd)
{
    const out = [];
    const re = /cat\s*>\s*(\S+)\s*<<\s*'?"?(\w+)'?"?\s*\n([\s\S]*?)\n\2\b/g;
    let m;
    while ((m = re.exec(cmd))) out.push({ path: m[1], text: m[3], at: m.index });
    return out;
}

/**
 * The room's reader for one game folder. `sessions()` names the transcripts to read (the streamer finds them);
 * `update()` reads what is new; `data(since)` is the room from `since` on: { events, agents, assets }.
 */
export function createRoomReader(dir, { screen = '720x1280' } = {})
{
    const root = resolve(dir), game = join(root, 'game');
    const [W, H] = String(screen).split('x').map(Number);
    const inside = (p, d) => { const r = relative(d, p); return r === '' || (!r.startsWith('..') && !isAbsolute(r)); };
    /** A path as the room shows it: inside game/ relative to it, else relative to the folder; outside the folder, null. */
    const rel = (p, cwd = root) =>
    {
        if (!p) return null;
        const a = resolve(cwd, String(p));
        if (inside(a, game) && a !== game) return toSlash(relative(game, a));
        if (inside(a, root) && a !== root) return toSlash(relative(root, a));
        return null;
    };
    /** A picture in the folder, for the streamer to upload: `local:<path in the folder>`. */
    const picture = (p, cwd = root) =>
    {
        const a = resolve(cwd, String(p ?? ''));
        return IMAGE.test(a) && inside(a, root) && existsSync(a) ? `local:${toSlash(relative(root, a))}` : null;
    };
    /** Text that may name places on this machine: the folder becomes `.`, anywhere else `…`; secrets masked. */
    const tidy = text => mask(String(text ?? '').split(root).join('.').replace(/(?:^|(?<=[\s'"=(]))(?:\/(?:Users|home|private|var|tmp|opt|etc)\/[^\s'"]*|[A-Za-z]:\\[^\s'"]*|~\/[^\s'"]*)/g, '…'));

    const files = new Map();   // transcript path → its reader and what it has given
    const agents = [];
    const counts = {};
    const spans = [];   // play commands: [start ms, end ms, agent id]
    const written = new Map();   // absolute path → text, for every file written whole
    const marks = [];   // when someone asked for something, or the agent did something: where a stretch can start
    const asks = [];   // each prompt the person typed, tidied: never in the room's events (prompts.mjs sends them)
    let play = null, playEvents = [];
    let assets = [], assetsAt = 0;
    const used = new Set();
    const packEvents = [];

    function readAssets()
    {
        const f = join(game, 'assets.json');
        let m = 0;
        try { m = statSync(f).mtimeMs; } catch { return; }
        if (m === assetsAt) return;
        assetsAt = m;
        const pack = readJson(f, null);
        assets = [];
        if (pack?.packs)
            for (const items of Object.values(pack.packs))
                for (const it of items)
                    assets.push({ key: it.key, kind: it.kind, thumb: !/^https:\/\//.test(pack.baseURL ?? '') ? null : it.kind === 'image' ? pack.baseURL + it.url : it.kind === 'sprite' ? `${pack.baseURL}${it.file}-256.webp` : null });
    }
    const packsNow = () => (readJson(join(game, 'manifest.json'), {})?.packs ?? []).map(b => b.id ?? b).filter(x => typeof x === 'string');

    /** One transcript: its agent and the state its events are made from, record by record. */
    function addFile(file, main, meta)
    {
        if (files.has(file)) return;
        let id, role, label;
        if (main)
        {
            /* named for its session until the room is made: the first session at work in it is the room's lead */
            id = `session-${basename(file).slice(0, 8)}`;
            role = 'lead'; label = LABEL.lead;
        }
        else
        {
            const type = String(meta?.agentType ?? '');
            role = /fix/i.test(type) ? 'fixer' : /play|test|qa/i.test(type) ? 'player' : 'helper';
            counts[role] = (counts[role] ?? 0) + 1;
            id = basename(file).replace(/\.jsonl$/, '');
            label = `${LABEL[role]} ${counts[role]}`;
        }
        const agent = { id, role, label, start: null, end: null, model: null, task: meta?.description ? mask(meta.description) : null, parentCall: meta?.toolUseId ?? null };
        const s = { tail: tail(file), main, agent, session: main ? basename(file).replace(/\.jsonl$/, '') : null, events: [], usage: new Map(), pending: new Map(), answered: new Set(), prev: null, last: null, lastText: null };
        files.set(file, s);
        agents.push(agent);
    }

    function feed(s, r)
    {
        const at = r.timestamp, a = s.agent, ev = s.events;
        if (!at) return;
        if (r.type !== 'assistant' && r.type !== 'user' && !(r.type === 'system' && r.subtype === 'compact_boundary')) return;
        if (!a.start) { a.start = at; ev.push({ at, agent: a.id, kind: 'agent', role: a.role, label: a.label, task: a.task }); }
        a.end = at;
        /* the mind: each stretch the agent spent producing its next message, from the entry before it to the one it produced */
        if (r.type === 'assistant' && s.prev && Date.parse(at) - Date.parse(s.prev) >= 4000)
        {
            const c = (r.message?.content ?? [])[0] ?? {}, size = JSON.stringify(c.input ?? c.text ?? '').length;
            ev.push({ at: s.prev, agent: a.id, kind: 'mind', on: c.type !== 'thinking' && size > 600 ? 'typing' : 'thinking' });
            ev.push({ at, agent: a.id, kind: 'mind', on: null });
        }
        if (r.type === 'assistant' || r.type === 'user') { s.prev = at; s.last = { type: r.type, at, stop: r.message?.stop_reason ?? null }; }
        if (r.type === 'system') { ev.push({ at, agent: a.id, kind: 'compact', pre: r.compactMetadata?.preTokens ?? null }); return; }
        const content = r.message?.content;
        const cwd = typeof r.cwd === 'string' ? r.cwd : root;

        /* someone asking for something: a stretch of work can start here */
        if (s.main && r.type === 'user' && !r.isMeta && !r.isCompactSummary && (typeof content === 'string' || (Array.isArray(content) && content.some(b => b.type === 'text') && !content.some(b => b.type === 'tool_result'))))
        {
            const text = typeof content === 'string' ? content : content.filter(b => b.type === 'text').map(b => b.text).join('\n');
            if (!/^\s*<(command-|local-command|system-reminder|bash-)/.test(text)) marks.push(at);
            /* the person's own say `origin.kind` "human" (or nothing, before it was written); a task's end says "task-notification" */
            const words = r.origin?.kind && r.origin.kind !== 'human' ? null : promptText(content);
            if (words) asks.push({ at, session: s.session, agent: a, text: tidy(words) });
        }
        if (r.type === 'assistant' && Array.isArray(content))
        {
            const m = r.message;
            a.model = m.model ?? a.model;
            if (m.id && m.usage) { const u = s.usage.get(m.id); if (!u || (m.usage.output_tokens ?? 0) >= (u.usage.output_tokens ?? 0)) s.usage.set(m.id, { at: u?.at ?? at, usage: m.usage }); }
            for (const b of content)
            {
                if (b.type === 'text' && b.text?.trim()) { s.lastText = b.text; ev.push({ at, agent: a.id, kind: 'status', text: clip(tidy(firstLine(b.text)), 140), said: true }); }
                if (b.type !== 'tool_use') continue;
                if (s.main) marks.push(at);
                s.pending.set(b.id, { at, name: b.name, input: b.input ?? {}, cwd });
                const i = b.input ?? {};
                if (b.name === 'Write')
                {
                    const text = String(i.content ?? '');
                    written.set(resolve(cwd, String(i.file_path)), text);
                    const p = rel(i.file_path, cwd);
                    if (!p) continue;
                    markUsed(at, a.id, text);
                    if (p === 'manifest.json') markPacks(at, a.id, text);
                    ev.push({ at, agent: a.id, kind: 'write', path: p, lines: text.split('\n').length, snippet: mask(text.split('\n').slice(0, 14).map(l => clip(l, 110)).join('\n')) });
                }
                else if (b.name === 'Edit' || b.name === 'MultiEdit')
                {
                    const edits = b.name === 'MultiEdit' ? (i.edits ?? []) : [i];
                    const p = rel(i.file_path, cwd);
                    if (!p) continue;
                    const added = edits.reduce((n, e) => n + String(e.new_string ?? '').split('\n').length - String(e.old_string ?? '').split('\n').length, 0);
                    markUsed(at, a.id, edits.map(e => String(e.new_string ?? '')).join('\n'));
                    ev.push({ at, agent: a.id, kind: 'edit', path: p, added, snippet: mask(String(edits[0]?.new_string ?? '').split('\n').slice(0, 10).map(l => clip(l, 110)).join('\n')) });
                }
                else if (b.name === 'Read')
                {
                    /* only what is in the folder: a picture looked at goes up on the studio's wall */
                    const p = rel(i.file_path, cwd);
                    if (!p) continue;
                    const image = picture(i.file_path, cwd);
                    ev.push({ at, agent: a.id, kind: 'read', path: p, image, text: `${image ? 'Looking at' : 'Reading'} ${p}` });
                }
                else if (b.name === 'Bash')
                {
                    const cmd = String(i.command ?? '');
                    const cds = [...cmd.matchAll(/(?:^|&&|;|\n)\s*cd\s+([^;&\s]+)/g)];
                    const dirOf = (pos) => resolve(cwd, cds.filter(c => c.index < pos).pop()?.[1] ?? '.');
                    const wrote = new Set();
                    for (const h of heredocs(cmd))
                    {
                        const abs = resolve(dirOf(h.at), h.path), p = rel(abs);
                        written.set(abs, h.text);
                        if (!p) continue;
                        wrote.add(p);
                        markUsed(at, a.id, h.text);
                        if (p === 'manifest.json') markPacks(at, a.id, h.text);
                        ev.push({ at, agent: a.id, kind: 'write', path: p, lines: h.text.split('\n').length, snippet: mask(h.text.split('\n').slice(0, 14).map(l => clip(l, 110)).join('\n')) });
                    }
                    /* edits made through the shell: the files they name, without a snippet */
                    if (/\bsed -i|perl -pi|writeFileSync|\.write_text\(|open\([^)]*['"][wa]\+?['"]/.test(cmd))
                        for (const m2 of cmd.matchAll(/[\w./\\-]+\.(?:ts|json|md)\b/g)) { const abs = resolve(dirOf(m2.index), m2[0]), p = rel(abs); if (p && !wrote.has(p) && !p.startsWith('docs/') && existsSync(abs)) { wrote.add(p); ev.push({ at, agent: a.id, kind: 'edit', path: p, added: 0, snippet: '' }); } }
                    ev.push({ at, agent: a.id, kind: 'status', text: statusOf(cmd) });
                }
                else if (b.name === 'Agent' || b.name === 'Task')
                {
                    const type = i.subagent_type ?? 'agent';
                    const items = fixItems(i.prompt ?? '');
                    if (items.length >= 2) ev.push({ at, agent: a.id, kind: 'fixes', call: b.id, to: 'fixer', items });
                    ev.push({ at, agent: a.id, kind: 'status', text: `Starting a helper: ${clip(tidy(i.description ?? type), 60)}` });
                }
                else if (b.name === 'SendMessage')
                    ev.push({ at, agent: a.id, kind: 'status', text: 'Sending a message' });
            }
        }
        if (r.type === 'user' && Array.isArray(content))
            for (const b of content)
            {
                if (b.type !== 'tool_result') continue;
                s.answered.add(b.tool_use_id);
                const call = s.pending.get(b.tool_use_id);
                if (!call) continue;
                const text = typeof b.content === 'string' ? b.content : (b.content ?? []).map(x => x.text ?? '').join('\n');
                if (call.name === 'Bash')
                {
                    const k = shellKind(call.input.command);
                    if (k === 'play') spans.push([Date.parse(call.at), Date.parse(at), a.id]);
                    if (k === 'build') ev.push({ at, agent: a.id, kind: 'build', ok: !/BUILD FAILED|error TS|\berror\b|✗/i.test(text), errors: (text.match(/error TS\d+/g) ?? []).length });
                    if (k === 'smoke') ev.push({ at, agent: a.id, kind: 'smoke', ok: /\bPASS\b/.test(text) && !/\bFAIL\b/.test(text) });
                    if (k === 'bake') ev.push({ at, agent: a.id, kind: 'bake' });
                    if (k === 'packs') { ev.push({ at, agent: a.id, kind: 'bake' }); const ids = packsNow(); if (ids.length) packEvents.push({ at, agent: a.id, kind: 'packs', ids }); }
                }
                if (call.name === 'Agent' || call.name === 'Task') ev.push({ at, agent: a.id, kind: 'returned', call: b.tool_use_id });
            }
    }

    /** What the studio's status line says for a shell command. */
    function statusOf(cmd)
    {
        const k = shellKind(cmd);
        if (k === 'play') return `Playing: ${clip(tidy(playScript(cmd)), 80)}`;
        if (k === 'build') return 'Building';
        if (k === 'smoke') return 'Smoke test';
        if (k === 'bake' || k === 'packs') return 'Baking the engine';
        if (k === 'publish') return 'Publishing';
        const c = String(cmd).replace(/^cd [^;&]+(;|&&)\s*/, '').trim();
        if (/packs(?: --)? search/.test(c)) return `Searching packs: ${clip(tidy((c.match(/search\s+"?([^"\n]+)/) ?? [])[1] ?? ''), 60)}`;
        if (/packs(?: --)? (info|get)/.test(c)) return 'Reading a pack';
        if (/^(grep|rg)\b/.test(c)) return `Searching the code: ${clip(tidy((c.match(/["']([^"']+)["']/) ?? [])[1] ?? ''), 50)}`;
        if (/^(cat|sed -n|head|tail|wc|ls|find)\b/.test(c)) return 'Reading';
        if (/^(sed -i|perl -pi|python3?|node -e)\b/.test(c)) return 'Editing';
        return `Running ${clip(tidy(c.split('\n')[0]), 60)}`;
    }
    function markUsed(at, agent, text)
    {
        for (const x of assets) if (!used.has(x.key) && (text.includes(`'${x.key}'`) || text.includes(`"${x.key}"`) || text.includes(`\`${x.key}\``))) { used.add(x.key); packEvents.push({ at, agent, kind: 'asset', key: x.key }); }
    }
    function markPacks(at, agent, text)
    {
        try { const ids = (JSON.parse(text).packs ?? []).map(b => b.id ?? b).filter(x => typeof x === 'string'); if (ids.length) packEvents.push({ at, agent, kind: 'packs', ids }); } catch { /* not whole */ }
    }

    /** The agent playing at a moment: the play command that was running then. */
    const who = (iso) =>
    {
        const t = Date.parse(iso);
        const s = spans.filter(x => x[0] - 2000 <= t && t <= x[1] + 2000).sort((p, q) => (p[1] - p[0]) - (q[1] - q[0]));
        return s[0]?.[2] ?? null;
    };

    return {
        /** The transcripts to read: the sessions' own files (main), with their sub-agents found beside them. */
        sessions(list)
        {
            for (const f of list) addFile(f, true, null);
            for (const [f, s] of [...files]) if (s.main)
            {
                const sub = f.replace(/\.jsonl$/, '') + '/subagents';
                if (!existsSync(sub)) continue;
                for (const n of readdirSync(sub).filter(x => x.endsWith('.jsonl')))
                    addFile(join(sub, n), false, readJson(join(sub, n.replace(/\.jsonl$/, '.meta.json')), {}));
            }
        },
        /** Read what the files gained since the last call. True when anything did. */
        update()
        {
            readAssets();
            let grew = false;
            for (const s of files.values()) for (const r of s.tail.read()) { grew = true; feed(s, r); }
            play ??= tail(join(game, 'play', 'events.jsonl'));
            for (const p of play.read())
            {
                grew = true;
                if (p.session === 'final')
                {
                    for (const sh of (p.shots ?? []).filter(x => x.file)) playEvents.push({ at: p.at, agent: 'lead', kind: 'shot', label: `final-${sh.label}`, url: picture(sh.file, game), scene: sh.scene ?? p.scene ?? null });
                    continue;
                }
                playEvents.push({ at: p.at, agent: null, kind: 'play', script: tidy(p.script ?? ''), width: p.width ?? W, height: p.height ?? H, opened: p.opened ?? null, rebuilt: !!p.rebuilt, failed: p.failed ? clip(tidy(firstLine(p.failed)), 140) : null,
                    scene: p.scene ?? null, scenes: p.scenes ?? [], drawn: p.drawn ?? [], errors: (p.errors ?? []).map(e => clip(tidy(e), 200)), session: p.session ?? null,
                    shots: (p.shots ?? []).filter(x => x.file).map(x => ({ url: picture(x.file, game), label: x.label })).filter(x => x.url) });
            }
            return grew;
        },
        /** Every prompt the person typed in the sessions read so far, oldest first: { at, session, agent, model, text }. */
        prompts()
        {
            return asks.map(p => ({ at: p.at, session: p.session, agent: 'claude-code', model: p.agent.model, text: p.text })).sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : 0));
        },
        /** The first moment after `t` that someone asked for something or the agent did something: where a stretch starts. */
        activityAfter(t)
        {
            const after = marks.filter(m => m > t).sort()[0] ?? null;
            const played = playEvents.filter(e => e.at > t).map(e => e.at).sort()[0] ?? null;
            return [after, played].filter(Boolean).sort()[0] ?? null;
        },
        /** The room from `since` on, as the site keeps it. */
        data(since)
        {
            const from = since ?? '';
            const out = [];
            let seq = 0;
            const push = (e) => { if (e.at >= from) out.push({ e, n: seq++ }); };
            for (const s of files.values())
            {
                for (const e of s.events) push(e);
                for (const { at, usage: u } of s.usage.values())
                    push({ at, agent: s.agent.id, kind: 'usage', tokens: (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.output_tokens ?? 0), context: (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) });
            }
            for (const e of packEvents) push(e);
            for (const e of playEvents) push(e.agent ? e : { ...e, agent: who(e.at) });
            out.sort((x, y) => (x.e.at < y.e.at ? -1 : x.e.at > y.e.at ? 1 : x.n - y.n));
            /* the sessions by when they first worked in the stretch: the first is the lead, any later one Lead 2, 3… */
            const ids = new Map();
            for (const { e } of out) if (e.agent?.startsWith('session-') && !ids.has(e.agent)) ids.set(e.agent, ids.size ? `lead-${ids.size + 1}` : 'lead');
            const lead = 'lead';
            const named = (id) => (id == null || id === 'lead' ? lead : ids.get(id) ?? id);
            const events = out.map(x => (x.e.agent === named(x.e.agent) ? x.e : { ...x.e, agent: named(x.e.agent) }));
            /* a manifest changed by a command, never written whole: the packs it has, at the first build */
            if (!events.some(e => e.kind === 'packs'))
            {
                const first = events.find(e => e.kind === 'bake' || e.kind === 'build');
                const now = packsNow();
                if (first && now.length) events.splice(events.indexOf(first) + 1, 0, { at: first.at, agent: first.agent, kind: 'packs', ids: now });
            }
            /* an agent at work before the stretch began joins it at its first event in it */
            const firstOf = new Map();
            for (const e of events) if (e.agent && !firstOf.has(e.agent)) firstOf.set(e.agent, e.at);
            const team = agents.map(a => ({ ...a, id: named(a.id), label: (ids.get(a.id) ?? 'lead') === 'lead' ? a.label : `Lead ${ids.get(a.id).slice(5)}` })).filter(a => firstOf.has(a.id));
            /* the game played with no session to its name (the CLI run by hand): the lead's all the same */
            if (firstOf.has(lead) && !team.some(a => a.id === lead)) team.unshift({ id: lead, role: 'lead', label: LABEL.lead, start: firstOf.get(lead), end: null, model: null, task: null, parentCall: null });
            const labelOf = new Map(team.map(a => [a.id, a.label]));
            for (let i = 0; i < events.length; i++) if (events[i].kind === 'agent' && labelOf.get(events[i].agent) !== events[i].label) events[i] = { ...events[i], label: labelOf.get(events[i].agent) };
            const seen = new Set(events.filter(e => e.kind === 'agent').map(e => e.agent));
            for (const a of team) if (!seen.has(a.id)) events.splice(events.findIndex(e => e.agent === a.id), 0, { at: firstOf.get(a.id), agent: a.id, kind: 'agent', role: a.role, label: a.label, task: a.task });
            /* where each is right now, for a live room: a long turn writes nothing until it ends, so say it is working */
            const now = new Map();
            for (const s of files.values())
            {
                if (!s.last) continue;
                const open = [...s.pending.entries()].filter(([id]) => !s.answered.has(id)).pop();
                const id = named(s.agent.id);
                if (open && s.last.type === 'assistant') now.set(id, { state: open[1].name === 'Agent' || open[1].name === 'Task' ? 'waiting' : 'tool', since: open[1].at, tool: open[1].name });
                else if (s.last.type === 'assistant' && s.last.stop === 'end_turn') now.set(id, { state: 'done', since: s.last.at });
                else now.set(id, { state: 'working', since: s.last.at, what: 'thinking' });
            }
            const reports = new Map([...files.values()].filter(s => !s.main && s.lastText).map(s => [s.agent.id, clip(tidy(s.lastText.trim()), 1500)]));
            return {
                events,
                agents: team.map(a => ({ ...a, start: firstOf.get(a.id) > (a.start ?? '') ? firstOf.get(a.id) : a.start, now: now.get(a.id) ?? null, ...(reports.has(a.id) ? { report: reports.get(a.id) } : {}) })),
                assets,
                screen: { width: W, height: H },
            };
        },
        /** Each file the stretch touched, at its length now: for the done event. */
        filesNow(events)
        {
            const out = {};
            for (const p of new Set(events.filter(e => e.kind === 'write' || e.kind === 'edit').map(e => e.path)))
            {
                for (const base of [game, root]) { try { out[p] = readFileSync(join(base, p), 'utf8').split('\n').length; break; } catch { /* not here */ } }
            }
            return out;
        },
    };
}
