// Signing in: the browser opens phaser.io's connect page, the person approves, and the site hands an agent token back
// to a one-shot server on 127.0.0.1. The same page and tokens as the Phaser Game Agent CLI.
//
// The server runs in a detached process (`phaser-ae login --serve`), not in the command that asked for it: a coding
// agent's commands time out after a couple of minutes, and a person new to phaser.io may take longer than that to
// sign up and approve. So a command waits a while, then stops with a sentence saying to approve and run it again; the
// sign-in lands whenever they approve, and the next command finds the token. Any command that talks to phaser.io
// signs in this way when it has no token (site.mjs), so nobody has to run `login` first.

import http from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONFIG_DIR, loadConfig, rememberToken } from './config.mjs';
import { cyan, dim, ok, say, stop } from './ui.mjs';

const BIN = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'phaser-ae.mjs');

/** How long the detached server waits for the person to approve. */
const LIFE = 10 * 60_000;

/** Open a URL in the person's browser. No shell, so `&` and `%` in the URL survive on every platform.
    PHASER_AE_NO_BROWSER=1 only prints it (a headless agent, CI). */
export function openBrowser(url)
{
    if (process.env.PHASER_AE_NO_BROWSER) return;
    const [cmd, args] = process.platform === 'darwin' ? ['open', [url]]
        : process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', url]]
            : ['xdg-open', [url]];
    try { spawn(cmd, args, { stdio: 'ignore', detached: true }).unref(); }
    catch { /* the URL is printed too */ }
}

/** The file a sign-in in progress keeps for a site: its server's pid, port, state and the connect page's link. */
const pendingFile = site => join(CONFIG_DIR, `signin-${createHash('sha1').update(site).digest('hex').slice(0, 10)}.json`);

const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

/** The sign-in in progress for a site, while its server is still running; or null. */
export function pendingSignIn(site)
{
    try
    {
        const p = JSON.parse(readFileSync(pendingFile(site), 'utf8'));
        if (p.site === site && Date.now() - p.started < LIFE && alive(p.pid)) return p;
    }
    catch { /* none */ }
    return null;
}

const storedToken = site => loadConfig().tokens?.[site] || null;

/** Poll until `fn` gives something, or `ms` passes. */
async function until(fn, ms, every = 500)
{
    const end = Date.now() + ms;
    for (;;)
    {
        const v = fn();
        if (v || Date.now() >= end) return v || null;
        await new Promise(r => setTimeout(r, every));
    }
}

/**
 * A token for the site: starts a sign-in (or joins the one already waiting), opens the browser, and waits up to
 * `wait` ms for the person to approve. Five minutes at a terminal; under two in an agent's shell, whose commands time
 * out. Stops with a sentence when they haven't approved yet: the sign-in keeps waiting, and running the command again
 * picks it up. `force` signs in again even with a token kept (`phaser-ae login`).
 */
export async function signIn(site, { force = false, wait } = {})
{
    if (!force && storedToken(site)) return storedToken(site);
    wait ??= process.stdout.isTTY ? 300_000 : 100_000;
    const before = force ? storedToken(site) : null;
    let p = pendingSignIn(site);
    if (!p)
    {
        const state = randomBytes(12).toString('hex');
        spawn(process.execPath, [BIN, 'login', '--serve', '--state', state, '--site', site], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
        p = await until(() => { const q = pendingSignIn(site); return q?.state === state ? q : null; }, 10_000, 100);
        if (!p) stop('The sign-in couldn\'t start. Run: phaser-ae login');
        if (process.env.PHASER_AE_NO_BROWSER) say(`Sign in to ${site} to use Phaser AE: open this link and approve Phaser AE there.\n  ${cyan(p.url)}`);
        else say(`Sign in to ${site} to use Phaser AE: your browser is opening phaser.io, where you approve Phaser AE.\n  ${dim('If it doesn\'t open, go to:')} ${cyan(p.url)}`);
        openBrowser(p.url);
    }
    else say(`Waiting for you to approve Phaser AE in your browser.\n  ${dim('If that tab is gone, go to:')} ${cyan(p.url)}`);
    const token = await until(() => { const t = storedToken(site); return t && t !== before ? t : null; }, wait);
    if (!token) stop('Phaser AE is waiting for you to approve it on phaser.io, in the browser tab that opened (sign in there first if it asks). Once you have, run the command again.');
    ok('Signed in to Phaser AE.');
    return token;
}

const page = (title, body) => '<!doctype html><html><head><meta charset="utf-8"><title>Phaser AE</title></head>'
    + '<body style="font:16px/1.5 system-ui,sans-serif;max-width:30rem;margin:4rem auto;padding:0 1rem;text-align:center">'
    + `<h2>${title}</h2><p>${body}</p></body></html>`;

/** The detached half of a sign-in (`phaser-ae login --serve`): the one-shot server the connect page sends the token to. */
export function serveSignIn(site, state)
{
    if (!state) stop('login --serve needs --state.');
    const file = pendingFile(site);
    const done = () => { try { if (JSON.parse(readFileSync(file, 'utf8')).state === state) rmSync(file, { force: true }); } catch { /* gone */ } };
    const server = http.createServer((req, res) =>
    {
        const u = new URL(req.url, 'http://127.0.0.1');
        if (u.pathname !== '/cb') { res.writeHead(404); res.end(); return; }
        const t = u.searchParams.get('token') || '';
        const good = u.searchParams.get('state') === state && !!t;
        if (good) rememberToken(site, t);
        res.writeHead(good ? 200 : 400, { 'Content-Type': 'text/html; charset=utf-8', Connection: 'close' });
        res.end(good ? page('Phaser AE is connected', 'You can close this tab.') : page('Sign-in failed', 'Close this tab and ask your agent to sign in to Phaser AE again.'));
        if (!good) return;
        done();
        server.close();
        setTimeout(() => process.exit(0), 200).unref();
    });
    server.listen(0, '127.0.0.1', () =>
    {
        const url = `${site}/account/agent/connect?cli=1&app=ae&state=${state}&redirect=${encodeURIComponent(`http://127.0.0.1:${server.address().port}/cb`)}`;
        mkdirSync(CONFIG_DIR, { recursive: true });
        writeFileSync(file, JSON.stringify({ site, state, pid: process.pid, port: server.address().port, url, started: Date.now() }) + '\n', { mode: 0o600 });
    });
    setTimeout(() => { done(); server.close(); process.exit(0); }, LIFE).unref();
}
