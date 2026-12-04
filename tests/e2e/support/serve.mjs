// Serves the built game (dist/) for the e2e tests, building it first when dist/ is missing.
// Run from the repo root by playwright.config.ts (webServer). Env: E2E_PORT (default 4173), E2E_DIST (default ./dist).
import { execFileSync } from 'node:child_process';
import { existsSync, readFile } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const dist = resolve(process.env.E2E_DIST ?? join(repo, 'dist'));
const port = Number(process.env.E2E_PORT ?? 4173);

if (!existsSync(join(dist, 'index.html'))) {
  console.log(`[e2e] ${dist} has no build; running "npm run build"`);
  execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', '-s', 'build'], { cwd: repo, stdio: 'inherit', shell: process.platform === 'win32' });
}

const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.wasm': 'application/wasm', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/favicon.ico') { res.statusCode = 204; return res.end(); }
  const file = normalize(join(dist, path === '/' ? 'index.html' : path));
  if (!file.startsWith(dist)) { res.statusCode = 403; return res.end(); }
  readFile(file, (err, data) => {
    if (err) { res.statusCode = 404; return res.end('not found'); }
    res.setHeader('content-type', types[extname(file)] ?? 'application/octet-stream');
    res.setHeader('cache-control', 'no-store');
    res.end(data);
  });
}).listen(port, '127.0.0.1', () => console.log(`[e2e] serving ${dist} on http://127.0.0.1:${port}/`));
