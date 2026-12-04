// Is this machine ready to build? Node, npm, the sign-in, and in a game folder its engine and Chromium. Each problem
// comes with its fix; `--fix` downloads Chromium when it's missing.

import { spawnSync } from 'node:child_process';
import { existsSync, statfsSync } from 'node:fs';
import { join } from 'node:path';
import { findProject, loadConfig, siteFor } from './config.mjs';
import { chromiumReady, engineOf, installChromium, npm } from './engine.mjs';
import { CLI_VERSION } from './folder.mjs';
import { green, red, say, yellow } from './ui.mjs';

export async function doctor(opts)
{
    let bad = 0;
    const line = (good, text, fix) => { say(`${good === true ? green('✓') : good === false ? red('✗') : yellow('!')} ${text}${good !== true && fix ? `\n    ${fix}` : ''}`); if (good === false) bad++; };
    say(`phaser-ae ${CLI_VERSION}, Node ${process.versions.node}, ${process.platform} ${process.arch}`);
    const major = Number(process.versions.node.split('.')[0]);
    line(major >= 20, `Node ${process.versions.node}`, 'Phaser AE needs Node 20 or later: https://nodejs.org');
    const n = npm(['--version'], process.cwd());
    line(n.status === 0, n.status === 0 ? `npm ${n.stdout.trim()}` : 'npm is missing', 'npm comes with Node: reinstall Node from https://nodejs.org');
    const site = siteFor({ site: opts.site });
    line(!!(process.env.PHASER_AE_TOKEN || loadConfig().tokens?.[site]), `signed in to ${site}`, 'Run: phaser-ae login');
    try
    {
        const fs = statfsSync(process.cwd());
        const free = (fs.bavail * fs.bsize) / 1073741824;
        line(free > 1 ? true : null, `${free.toFixed(1)} GB free here`, 'A game folder needs about 100 MB, and Chromium 150 MB once.');
    }
    catch { /* not every filesystem says */ }
    const project = findProject();
    if (!project) { say('(Run phaser-ae doctor inside a game folder to check its engine and browser too.)'); return bad; }
    const engine = engineOf(project.dir);
    line(!!engine && existsSync(join(project.dir, 'phaser', 'node_modules')), engine ? `engine ${engine.id}` : 'no engine in this folder', 'Run: phaser-ae update');
    if (engine)
    {
        const ready = chromiumReady(project.dir);
        if (!ready && opts.fix) installChromium(project.dir);
        else line(ready, ready ? 'Chromium for headless play' : 'Chromium is missing: smoke and play need it', 'Run: phaser-ae doctor --fix');
        const t = spawnSync(process.execPath, [join(project.dir, 'phaser', 'bin', 'bake.mjs'), 'check', 'game'], { cwd: project.dir, encoding: 'utf8' });
        line(t.status === 0 ? true : null, t.status === 0 ? 'the game passes the engine\'s import rules' : 'the game breaks an import rule: npm run -s check says which', null);
    }
    return bad;
}
