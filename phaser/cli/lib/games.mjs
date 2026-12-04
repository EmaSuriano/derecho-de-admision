// The person's designs and games on phaser.io, and opening the site at the crew.

import { openBrowser } from './login.mjs';
import { siteClient } from './site.mjs';
import { bold, cyan, dim, say, stop } from './ui.mjs';

export async function games(opts)
{
    const client = siteClient({ site: opts.site });
    const d = await client.get('/api/ae/games');
    if (opts.json) return say(JSON.stringify(d, null, 2));
    if (!d.designs.length && !d.games.length) return say(`Nothing yet. Start one with the crew: ${bold('phaser-ae new')}`);
    if (d.designs.length)
    {
        say(bold('Designs') + dim('  (build one with: phaser-ae build <name>)'));
        for (const g of d.designs)
        {
            const last = g.game ? `v${g.game.version} ${cyan(g.game.play)}` : dim('not built yet');
            say(`  ${bold(g.slug)}  ${g.title || dim('(untitled)')}${g.local ? dim(' · building on your machine') : ''}\n    ${last}`);
        }
    }
    if (d.games.length)
    {
        say(bold('\nGames started blank'));
        for (const g of d.games) say(`  ${bold(g.title)}  ${g.version ? `v${g.version} ${cyan(g.play)}${g.review ? `\n    playtest ${cyan(g.review)}` : ''}` : dim('not published yet')}`);
    }
}

/** Open phaser.io: the crew for a new game, or one design's desk. */
export async function openSite(opts, design)
{
    const client = siteClient({ site: opts.site });
    let url = `${client.site}/agent/new?from=cli`;
    if (design)
    {
        const d = await client.get(`/api/ae/games`);
        const g = d.designs.find(x => x.slug === design || x.id === design);
        if (!g) stop(`No design "${design}". phaser-ae games lists yours.`);
        url = g.desk;
    }
    say(`Opening ${cyan(url)}`);
    if (!design) say(dim('Tell the crew your idea. When they finish, the Chief gives you a line to paste into your coding agent.'));
    openBrowser(url);
}
