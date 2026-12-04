// Where the CLI keeps things: the sign-in per site (~/.config/phaser-ae/config.json, private to the user), and the
// game folder's own record (.phaser/build.json), found from any folder inside it.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { stop } from './ui.mjs';

export const CONFIG_DIR = process.env.PHASER_AE_HOME || join(homedir(), '.config', 'phaser-ae');
const CONFIG = join(CONFIG_DIR, 'config.json');
export const DEFAULT_SITE = 'https://phaser.io';

export function loadConfig()
{
    try { return JSON.parse(readFileSync(CONFIG, 'utf8')); }
    catch { return {}; }
}

export function saveConfig(cfg)
{
    mkdirSync(CONFIG_DIR, { recursive: true });
    writeFileSync(CONFIG, JSON.stringify(cfg, null, 2) + '\n', { mode: 0o600 });
}

const trim = url => String(url).replace(/\/+$/, '');

/** The site this command talks to: --site, then PHASER_SITE_URL, then the game folder's, then the last one signed in to. */
export function siteFor({ site, project } = {})
{
    return trim(site || process.env.PHASER_SITE_URL || project?.site || loadConfig().site || DEFAULT_SITE);
}

/** The agent token for a site, or a Stop that says how to sign in. PHASER_AE_TOKEN wins, for CI. */
export function tokenFor(site)
{
    const token = process.env.PHASER_AE_TOKEN || loadConfig().tokens?.[site];
    if (!token) stop(`You're not signed in to ${site}. Run: phaser-ae login${site === DEFAULT_SITE ? '' : ` --site ${site}`}`);
    return token;
}

export function rememberToken(site, token)
{
    const cfg = loadConfig();
    saveConfig({ ...cfg, site, tokens: { ...(cfg.tokens ?? {}), [site]: token } });
}

export function forgetToken(site)
{
    const cfg = loadConfig();
    const tokens = { ...(cfg.tokens ?? {}) };
    delete tokens[site];
    const api = { ...(cfg.api ?? {}) };
    delete api[site];
    saveConfig({ ...cfg, tokens, api });
}

/** The game folder holding `from`: the nearest folder up with .phaser/build.json, as { dir, ...record }; or null. */
export function findProject(from = process.cwd())
{
    for (let d = resolve(from); ; d = dirname(d))
    {
        const f = join(d, '.phaser', 'build.json');
        if (existsSync(f)) return { ...JSON.parse(readFileSync(f, 'utf8')), dir: d };
        if (dirname(d) === d) return null;
    }
}

/** The game folder, or a Stop saying the command has to run inside one. */
export function needProject()
{
    return findProject() ?? stop('This command works inside a game folder (one with .phaser/build.json). Make one with: phaser-ae build <game>, or phaser-ae blank <name>');
}

export function saveProject(dir, record)
{
    const { dir: _drop, ...rest } = record;
    mkdirSync(join(dir, '.phaser'), { recursive: true });
    writeFileSync(join(dir, '.phaser', 'build.json'), JSON.stringify(rest, null, 2) + '\n');
}
