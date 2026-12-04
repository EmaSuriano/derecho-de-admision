// phaser.io's /api/ae routes, with the person's agent token, and api.phaser.io (the engine release and the packs),
// with a six-hour token phaser.io mints for it. Every failure becomes a sentence; the site's own errors already are.
// A command with no token signs in first (signin.mjs), and one whose token was revoked signs in again.

import { clientHeader } from './client.mjs';
import { forgetToken, loadConfig, saveConfig, siteFor } from './config.mjs';
import { signIn } from './signin.mjs';
import { stop, warn } from './ui.mjs';

/** phaser.io for this site and token. `get`/`post` return parsed JSON; `{ raw: true }` returns the Response. */
export function siteClient({ site, project } = {})
{
    const base = siteFor({ site, project });
    /* PHASER_AE_TOKEN wins, for CI */
    let token = process.env.PHASER_AE_TOKEN || loadConfig().tokens?.[base] || null;
    async function call(method, path, body, opts = {}, again = true)
    {
        const { raw = false, timeout = 180_000, quiet404 = false } = opts;
        token ??= await signIn(base);
        const headers = { Authorization: `Bearer ${token}`, 'X-Phaser-AE': 'cli', 'X-Phaser-AE-Client': clientHeader({ run: project?.run }) };
        if (body !== undefined) headers['Content-Type'] = 'application/json';
        let r;
        try
        {
            r = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(timeout) });
        }
        catch (e)
        {
            stop(e.name === 'TimeoutError' ? `${base} took too long to answer. Try again in a moment.` : `Couldn't reach ${base}. Check your connection, or that the site is up.`);
        }
        if (r.status === 401)
        {
            if (!again || process.env.PHASER_AE_TOKEN) stop(`Your sign-in to ${base} has expired or was revoked. Run: phaser-ae login${base === 'https://phaser.io' ? '' : ` --site ${base}`}`);
            warn(`Your sign-in to ${base} has expired or was revoked.`);
            forgetToken(base);
            token = await signIn(base);
            return call(method, path, body, opts, false);
        }
        if (r.status === 404 && quiet404) return null;
        if (!r.ok)
        {
            let said = null;
            try { said = (await r.json()).error; } catch { /* not JSON */ }
            stop(said || `${base} answered ${r.status} to ${path}.`);
        }
        return raw ? r : r.json();
    }
    return {
        site: base,
        /** the game folder's build run, when there is one */
        run: project?.run ?? null,
        get: (path, opts) => call('GET', path, undefined, opts),
        post: (path, body, opts) => call('POST', path, body ?? {}, opts),
    };
}

/**
 * A token for api.phaser.io, minted by the site and kept until ten minutes before it expires. Returns
 * { url, token, run, tier }: the API's address, the bearer for it, the game it's for (`run`, the client's folder's
 * unless named), which the downloads' records carry, and the account's tier (`pro`, or `basic`: the free packs only;
 * null from a site that doesn't say). Add `reason` ('add', 'install', 'update') for a download's.
 */
export async function apiAccess(client, run = client.run)
{
    const cfg = loadConfig();
    const kept = cfg.api?.[client.site];
    if (kept?.token && kept.expires * 1000 - Date.now() > 10 * 60_000) return { url: kept.url, token: kept.token, site: client.site, run, tier: kept.tier ?? null, client };
    const got = await client.post('/api/ae/token');
    saveConfig({ ...loadConfig(), api: { ...(loadConfig().api ?? {}), [client.site]: got } });
    return { url: got.url, token: got.token, site: client.site, run, tier: got.tier ?? null, client };
}

/** Forget the kept api.phaser.io token for a site, so the next download asks the site for a new one. */
function forgetApiToken(site)
{
    const cfg = loadConfig();
    if (site && cfg.api?.[site]) { delete cfg.api[site]; saveConfig(cfg); }
}

/** One GET to api.phaser.io: the Response, or null on a 404. Retries a dropped connection or a 5xx twice. */
export async function apiGet(access, path, params = {})
{
    const url = new URL(access.url.replace(/\/+$/, '') + path);
    for (const [k, v] of Object.entries(params)) if (v != null) url.searchParams.set(k, String(v));
    for (let attempt = 1; ; attempt++)
    {
        let r;
        try { r = await fetch(url, { headers: { Authorization: `Bearer ${access.token}`, 'X-Phaser-AE-Client': clientHeader(access) }, signal: AbortSignal.timeout(120_000) }); }
        catch
        {
            if (attempt < 3) { await new Promise(t => setTimeout(t, 1000 * attempt)); continue; }
            stop(`Couldn't reach ${url.host}. Check your connection and try again.`);
        }
        if (r.status === 404) return null;
        if (r.status >= 500 && attempt < 3) { await new Promise(t => setTimeout(t, 1000 * attempt)); continue; }
        if (r.status === 402)
        {
            /* a Pro pack, and the token is a basic account's. A token keeps the tier it was minted with, so once, in
               case they've just gone Pro, a fresh one; then the API's own sentence */
            let said = null;
            try { said = (await r.json()).error; } catch { /* not JSON */ }
            if (access.client && !access.reminted)
            {
                forgetApiToken(access.site);
                const fresh = await apiAccess(access.client, access.run);
                Object.assign(access, { token: fresh.token, tier: fresh.tier, reminted: true });
                attempt = 0;
                continue;
            }
            stop(said || `${url.host} refused ${url.pathname}: it's for Phaser AE Pro (https://phaser.io/pricing).`);
        }
        if (r.status === 401 || r.status === 403)
        {
            /* a kept token the API no longer takes: drop it, so the next command mints a fresh one */
            forgetApiToken(access.site);
            stop(`${url.host} refused the download token. Run the command again; if it keeps happening, run: phaser-ae login`);
        }
        if (!r.ok) stop(`${url.host} answered ${r.status} for ${url.pathname}.`);
        return r;
    }
}
