// Publishing a game folder to phaser.io as the next version of its game, as a hosted build publishes
// (phaser.io lib/gdd/build/Publish.ts):
//
//   1. the build, the gate: nothing is published from a failing build;
//   2. two shots on purpose: the title screen once it is ready, and play two seconds in (build.py's final shots);
//   3. the site gives the version's number and a signed upload for each file: the source ZIP and each file beside
//      game.js (private), the two shots (public);
//   4. the files go straight to storage; then game.js and the notes go to the site, which publishes the version.
//      The build room's stretch ends with it: its last update (not live, the notes as its report) goes first, and the
//      site closes the stretch as the version's build record (room.mjs).

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { zip } from './archive.mjs';
import { bake } from './engine.mjs';
import { closeRoom, finishRoom } from './room.mjs';
import { siteClient } from './site.mjs';
import { bold, cyan, dim, ok, say, stop, warn } from './ui.mjs';

/* what the bakery writes that the game doesn't load: game.js goes to the site, the rest stays here */
const NOT_SERVED = new Set(['game.js', 'index.html', 'build.json', '.phaser-ae-output.json']);
/* what the source ZIP leaves out of the game's folder, as a hosted build's does (Sandbox.ts packSource) */
const NOT_SOURCE = new Set(['node_modules', 'dist', 'shots', 'play', 'docs']);

const walk = (dir, base = dir, skip = () => false) => readdirSync(dir).flatMap(n =>
{
    const p = join(dir, n);
    const rel = relative(base, p).split('\\').join('/');
    if (skip(n, rel)) return [];
    return statSync(p).isDirectory() ? walk(p, base, skip) : [rel];
});

/** The game's source as a ZIP: the game folder's own files under a folder named for the game, and the project's commands. */
export function sourceZip(dir, top)
{
    const game = join(dir, 'game');
    const files = walk(game, game, (n, rel) => n.startsWith('.') || (!rel.includes('/') && NOT_SOURCE.has(n)) || n === 'node_modules');
    const entries = files.map(f => [`${top}/${f}`, readFileSync(join(game, f))]);
    for (const f of ['package.json', 'CLAUDE.md']) if (existsSync(join(dir, f))) entries.push([`${top}/.project/${f}`, readFileSync(join(dir, f))]);
    return { bytes: zip(entries), files: entries.length };
}

const TYPES = { js: 'text/javascript', mjs: 'text/javascript', wasm: 'application/wasm', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', glb: 'model/gltf-binary', mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', css: 'text/css', txt: 'text/plain', svg: 'image/svg+xml' };
const typeOf = path => TYPES[path.split('.').pop().toLowerCase()] ?? 'application/octet-stream';

/** The two shots on purpose, in a play session of their own. Never fails the publish: a game without them falls back to none. */
export function finalShots(dir, screen)
{
    const [w, h] = String(screen || '720x1280').split('x').map(Number);
    const play = script => bake(dir, ['play', 'game', script, '--session', 'final']).out;
    const sceneOf = out => (out.match(/· scene (\S+) ·/g) ?? []).map(s => s.split(' ')[2]).pop() ?? '';
    const shotsIn = out => [...out.matchAll(/^shot (\S+\.png)/gm)].map(m => m[1]);
    const shots = { title: null, play: null };
    try
    {
        let out = play('settle; shot title');
        shots.title = shotsIn(out).pop() ?? null;
        let now = sceneOf(out);
        if (!now) return shots;
        for (const step of ['key Space; wait 0.6', 'key Enter; wait 0.6', `tap ${Math.round(w / 2)} ${Math.round(h / 2)}; wait 0.6`])
        {
            if (now === 'play') break;
            now = sceneOf(play(step)) || now;
        }
        if (now !== 'play')
        {
            const controls = play('cheat');
            const jump = /^\s+level\b/m.test(controls) ? 'cheat level 1' : /^\s+screen\b/m.test(controls) ? 'cheat screen play' : 'scene play';
            play(`${jump}; wait 0.3`);
        }
        out = play('wait 2; shot play');
        shots.play = shotsIn(out).pop() ?? null;
    }
    finally { bake(dir, ['play', 'game', 'stop', '--session', 'final']); }
    return shots;
}

const mb = n => `${(n / 1048576).toFixed(1)} MB`;

/* the slowest connection an upload waits for, 50 KB/s: a 100 MB source has 35 minutes, and nothing has under 5 */
const SLOWEST = 50_000;
export const uploadTimeout = bytes => Math.max(300_000, Math.ceil(bytes / SLOWEST) * 1000);
/* what an agent took "an upload to storage failed" for (Mufa Mia, 2026-11-08): there is no limit to make room under */
const NO_LIMIT = 'phaser.io has no storage limit, so deleting old versions won\'t help.';

/**
 * One file straight to storage. A dropped connection or a 5xx is tried twice more; running out of time or a refusal
 * stops the publish, saying which file, how big, and why.
 */
export async function put(upload, bytes, what, { tries = 3, fetchFn = fetch, wait = ms => new Promise(r => setTimeout(r, ms)) } = {})
{
    const limit = uploadTimeout(bytes.length);
    const failed = `Uploading ${what} (${mb(bytes.length)})`;
    for (let n = 1; ; n++)
    {
        let r;
        try { r = await fetchFn(upload.url, { method: 'PUT', headers: upload.headers, body: bytes, signal: AbortSignal.timeout(limit) }); }
        catch (e)
        {
            if (e?.name === 'TimeoutError') stop(`${failed} took over ${Math.round(limit / 60_000)} minutes, so nothing was published: the connection is too slow for it. ${NO_LIMIT} Publish again on a faster connection.`);
            if (n < tries) { await wait(n * 5000); continue; }
            stop(`${failed} failed ${tries} times (${e?.cause?.code ?? e?.message ?? 'no answer'}), so nothing was published. Check your connection and publish again. ${NO_LIMIT}`);
        }
        if (r.ok) return;
        if (r.status >= 500 && n < tries) { await wait(n * 5000); continue; }
        const code = (await r.text().catch(() => '')).match(/<Code>([^<]+)<\/Code>/)?.[1];
        stop(`Storage refused ${what} (${r.status}${code ? ` ${code}` : ''}), so nothing was published. ${NO_LIMIT} Publish again; if it keeps happening, tell us at https://phaser.io/contact`);
    }
}

export async function publish(project, notes, opts)
{
    const dir = project.dir;
    const client = siteClient({ site: opts.site, project });
    const t0 = Date.now();

    say(dim('Building (the gate)…'));
    const built = bake(dir, ['build', 'game', 'dist']);
    if (built.status !== 0) stop(`The build fails, so nothing was published. Fix it, then publish again:\n${built.out.trim().split('\n').slice(-12).join('\n')}`);
    const gameJs = readFileSync(join(dir, 'dist', 'game.js'));
    if (!gameJs.length) stop('The build made an empty game.js, so nothing was published.');
    ok(`Built: game.js ${(gameJs.length / 1048576).toFixed(1)} MB.`);

    let shots = { title: null, play: null };
    if (!opts.noShots)
    {
        say(dim('Taking the title and play shots…'));
        shots = finalShots(dir, project.screen);
        if (!shots.title && !shots.play) warn('No shots: the game is published without a cover picture.');
    }

    const side = walk(join(dir, 'dist')).filter(p => !NOT_SERVED.has(p));
    const source = sourceZip(dir, project.slug || 'game');
    const start = await client.post(`/api/ae/builds/${project.run}/publish/start`, {
        files: side.map(path => ({ path, type: typeOf(path) })),
        source: { bytes: source.bytes.length },
        shots: { title: !!shots.title, play: !!shots.play },
    });
    const sideBytes = side.reduce((n, p) => n + statSync(join(dir, 'dist', p)).size, 0);
    say(dim(`Uploading v${start.version}: the source (${source.files} files, ${mb(source.bytes.length)}), ${side.length} file${side.length === 1 ? '' : 's'} beside game.js (${mb(sideBytes)})${shots.title || shots.play ? ', the shots' : ''}…`));
    await put(start.source, source.bytes, 'the game\'s source');
    for (const f of start.files) await put(f, readFileSync(join(dir, 'dist', f.path)), f.path);
    for (const which of ['title', 'play']) if (shots[which] && start.shots[which]) await put(start.shots[which], readFileSync(shots[which]), `the ${which} shot`);

    /* the build room's last update for this stretch: its end, with the notes as the report (room.mjs) */
    await finishRoom(project, String(notes ?? '').trim(), { site: opts.site });
    let done;
    try
    {
        done = await client.post(`/api/ae/builds/${project.run}/publish`, {
            version: start.version,
            gameJs: gameJs.toString('utf8'),
            notes: String(notes ?? '').trim().slice(0, 20_000),
            shots: { title: !!(shots.title && start.shots.title), play: !!(shots.play && start.shots.play) },
        }, { timeout: 300_000 });
    }
    catch (e) { closeRoom(project, false); throw e; }
    closeRoom(project, true);
    say('');
    ok(`${bold(project.title)} v${done.version} is published (${Math.round((Date.now() - t0) / 1000)}s).`);
    if (done.review)
    {
        say(`  Playtest it: ${cyan(done.review)}`);
        say(dim('               play it, pause it, mark it up and send changes; npm run -s changes brings them down'));
    }
    say(`  Play it:     ${cyan(done.play)}`);
    if (done.watch) say(`  Watch it:    ${cyan(done.watch)}\n${dim('               how this version was built, in the build room')}`);
    if (done.changes?.length) for (const c of done.changes) say(`  ${c.done ? '✓' : '✗'} Change ${c.n}: ${c.title}`);
    /* Claude Code ran this: the playtest loop, for the agent (the brief says it too) */
    if (done.review && process.env.CLAUDECODE) say(`\nNext, for you as the agent: ask them "Your game is ready! Do you want to playtest it?" On yes, run ${bold('npm run -s playtest')}, then ${bold('npm run -s changes -- --wait')} as a background command.`);
    /* a file uploaded to the game waits for Phaser staff: the version is up, the game unpublished until they've looked */
    if (done.held) warn(done.held);
    return done;
}
