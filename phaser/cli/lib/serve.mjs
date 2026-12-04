// The built game on localhost, for a browser: the Claude desktop app's browser pane (the folder's .claude/launch.json
// starts this), Claude in Chrome, or any other agent's browser. It builds first, then builds again when the game's
// code changes, so a reload shows the latest. A failed build keeps the last good game and prints why.

import http from 'node:http';
import { createReadStream, existsSync, statSync, watch } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { bake } from './engine.mjs';
import { cyan, dim, ok, say, stop, warn } from './ui.mjs';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.css': 'text/css', '.svg': 'image/svg+xml' };
/* the game's own folders that aren't code: a change in them doesn't need a build */
const QUIET = /(^|[\\/])(node_modules|dist|shots|play|docs)([\\/]|$)/;

export async function serve(project, { port: portArg, watch: watching = true } = {})
{
    const dir = project.dir;
    const dist = join(dir, 'dist');
    const port = Number(process.env.PORT || portArg || 4173);
    const build = () =>
    {
        const t0 = Date.now();
        const r = bake(dir, ['build', 'game', 'dist']);
        if (r.status === 0) ok(`built (${((Date.now() - t0) / 1000).toFixed(1)}s): reload the page`);
        else warn(`the build fails, so the last good game is still served:\n${r.out.trim().split('\n').slice(-8).join('\n')}`);
        return r.status === 0;
    };
    if (!build() && !existsSync(join(dist, 'game.js'))) stop('The game doesn\'t build yet, so there is nothing to serve. Run npm run -s build to see why.');

    const root = resolve(dist);
    const server = http.createServer((req, res) =>
    {
        const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        let file = normalize(join(root, path === '/' ? 'index.html' : path));
        if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403); res.end(); return; }
        if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
        if (!existsSync(file)) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not found'); return; }
        res.writeHead(200, { 'Content-Type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
        createReadStream(file).pipe(res);
    });
    server.on('error', e => stop(e.code === 'EADDRINUSE' ? `Port ${port} is in use. Run: phaser-ae serve --port <another>` : `The game server couldn't start (${e.code}).`));
    server.listen(port, '127.0.0.1', () => say(`${project.title}: ${cyan(`http://localhost:${port}/`)}${watching ? dim('  (builds again when the code changes; Ctrl+C stops it)') : ''}`));

    if (!watching) return;
    let timer = null;
    const again = () => { clearTimeout(timer); timer = setTimeout(build, 400); };
    const look = (folder) =>
    {
        try { watch(folder, { recursive: true }, (_, name) => { if (name && !QUIET.test(String(name))) again(); }); }
        catch { warn(`Can't watch ${folder} on this system: run npm run -s build after a change, then reload.`); }
    };
    look(join(dir, 'game'));
}
