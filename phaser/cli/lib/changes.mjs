// The designer's change requests, from the review page on phaser.io down into the game folder. A review is sent as a
// numbered package (phaser.io lib/gdd/build/Review.ts); each change has the designer's words, where in the game it
// was, the game's own state at that moment, and two pictures: the game with the designer's marks, and the game alone.
//
//   design/changes/<package>/changes.md    every change in full, numbered as sent
//   design/changes/<package>/<n>-marked.png, <n>-game.png
//
// The agent says which it made when it publishes ("Change 2: done — …"), and the review page shows each one done or not.
//
// `--wait [minutes]` waits for a package to be sent (30 minutes unless told), asking every 10 s: an agent runs it in
// the background after opening the playtest page, and hears when the changes arrive.

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { siteClient } from './site.mjs';
import { bold, cyan, dim, ok, say } from './ui.mjs';

/** How often a wait asks the site, and how long it waits unless told (minutes). */
const EVERY = 10_000;
const WAIT = 30;

export async function changes(project, opts)
{
    const client = siteClient({ site: opts.site, project });
    let d = await client.get(`/api/ae/builds/${project.run}/changes${opts.wait ? '?wait=1' : ''}`);
    if (!d.packages.length && opts.wait)
    {
        /* each ask tells the site the agent is waiting, so the Chief says it has the changes (phaser.io lib/ae/Changes.ts) */
        const minutes = opts.wait === true ? WAIT : opts.wait;
        say(`Waiting for changes from the playtest page (up to ${minutes} minutes)…`);
        if (d.review) say(dim(`  ${d.review}`));
        const until = Date.now() + minutes * 60_000;
        while (!d.packages.length && Date.now() < until)
        {
            await new Promise(t => setTimeout(t, opts.every ?? EVERY));
            d = await client.get(`/api/ae/builds/${project.run}/changes?wait=1`);
        }
        if (!d.packages.length) return say(`No changes came in ${minutes} minutes. Run ${bold('npm run -s changes -- --wait')} again to keep waiting.`);
    }
    if (!d.packages.length)
    {
        say('No changes are waiting from the review page.');
        if (d.review) say(dim(`Play the game and mark it up there: ${d.review}`));
        return;
    }
    for (const p of d.packages)
    {
        const dir = join(project.dir, 'design', 'changes', p.id);
        const fresh = !existsSync(join(dir, 'changes.md'));
        mkdirSync(dir, { recursive: true });
        for (const c of p.changes) for (const pic of c.pictures)
        {
            const file = join(dir, `${c.n}-${pic.kind}.png`);
            if (existsSync(file)) continue;
            try
            {
                const r = await fetch(pic.url, { signal: AbortSignal.timeout(60_000) });
                if (r.ok) writeFileSync(file, Buffer.from(await r.arrayBuffer()));
            }
            catch { /* the words still say what to change */ }
        }
        const pictures = p.changes.map(c => `- Change ${c.n}: ${c.pictures.map(pic => `\`${c.n}-${pic.kind}.png\` (${pic.kind === 'marked' ? 'the game with the designer\'s marks' : 'the game alone'})`).join(', ') || 'no pictures'}`).join('\n');
        writeFileSync(join(dir, 'changes.md'), `${p.text.trim()}\n\n## The pictures, in this folder\n\n${pictures}\n\n## When you publish\n\nSay what you did with each change, one line each, so the review page can show it:\n\n\`\`\`\nChange 1: done — what you changed\nChange 2: not done — why\n\`\`\`\n`);
        const rel = relative(process.cwd(), dir) || '.';
        ok(`${bold(`${p.changes.length} change${p.changes.length === 1 ? '' : 's'}`)} from ${p.at.slice(0, 10)} ${fresh ? 'written to' : 'already in'} ${cyan(rel)}`);
        for (const c of p.changes) say(`  ${c.n}. ${c.title}`);
    }
    say('');
    const at = `${relative(process.cwd(), join(project.dir, 'design', 'changes', d.packages[0].id)) || '.'}/changes.md`;
    if (process.env.CLAUDECODE) say(`Next, for you as the agent: make the changes in ${bold(at)}, check each with play, then publish with a line for each change.`);
    else say(`Ask your agent: ${bold(`Make the changes in ${at}, then publish.`)}`);
}
