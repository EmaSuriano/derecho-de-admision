// What the person asks their agent about the game on phaser.io, answered from the site (phaser.io lib/ae/About.ts):
// the game at a glance, its tools, its crew, the design document, and the account's credits. Each prints what it found
// with the site's links, the game already in them, for the agent to pass on; the design document is saved into
// design/ for the agent to read.
//
//   phaser-ae status                    the game at a glance, with its links
//   phaser-ae tools [<tool>] [--open]   every tool, linked to this game; one tool, opened in the browser
//   phaser-ae credits [--buy]           the account's credits; the page to buy more, opened
//   phaser-ae gdd                       design/design.md: the design document as it is on phaser.io now
//   phaser-ae idea "<idea>" [--title "<name>"]   the game's idea (and name) onto its design
//   phaser-ae playtest                  the latest version's playtest page, opened in the browser
//
// Outside a game folder they take --design <name> (credits needs neither). A question about one tool (its logo, its
// sprites, a sound) goes to the tool's bot: phaser-ae tool <tool> "<question>" (crew.mjs).

import { mkdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { findProject, saveProject } from './config.mjs';
import { openBrowser } from './signin.mjs';
import { siteClient } from './site.mjs';
import { bold, cyan, dim, ok, say, stop, warn } from './ui.mjs';

/** The design asked about: --design, or the game folder's. */
function target(opts)
{
    const project = findProject();
    const design = opts.design || project?.design;
    if (!design) stop(project ? 'This game has no design on phaser.io: it was made before local games had one. Make a new folder with phaser-ae blank to get one.' : 'Run this in a game\'s folder, or name the design: --design <name>. phaser-ae games lists yours.');
    return { project: opts.design ? null : project, design, client: siteClient({ site: opts.site, project: opts.design ? null : project }) };
}

const about = (t, part, opts) => t.client.get(`/api/ae/designs/${encodeURIComponent(t.design)}/${part}`, opts);

/** A file into the folder's design/, and its path from here; nothing outside a folder. */
function keep(project, name, bytes)
{
    if (!project) return null;
    const file = join(project.dir, 'design', name);
    mkdirSync(join(project.dir, 'design'), { recursive: true });
    writeFileSync(file, bytes);
    return relative(process.cwd(), file) || file;
}

function open(url)
{
    openBrowser(url);
    if (!process.env.PHASER_AE_NO_BROWSER) say(dim('Opened in the browser.'));
}

export async function status(opts)
{
    const t = target(opts);
    const s = await about(t, 'summary');
    const line = (label, text) => say(`  ${label.padEnd(12)}${text}`);
    say(`${bold(s.title)} on phaser.io`);
    line('Design:', cyan(s.desk));
    line('Crew room:', cyan(s.crewRoom));
    if (s.watch) line('Build room:', cyan(s.watch));
    if (s.latest)
    {
        line(`Version ${s.latest.version}:`, cyan(s.latest.play));
        line('Playtest:', cyan(s.latest.review));
    }
    else line('Version:', dim('not published yet'));
    const working = s.crew.filter(m => m.working);
    line('Crew:', `${s.crew.map(m => m.name).join(', ') || 'nobody yet'}${working.length ? ` (${working.map(m => m.name).join(', ')} at work)` : ''}`);
    line('Tools:', s.tools.length ? `${s.tools.join(', ')} ${dim('(ask one: phaser-ae tool <tool> "<question>")')}` : dim('none used yet'));
    line('Pages:', s.pages.map(p => p.title).join(', '));
}

export async function tools(opts, kind)
{
    const t = target(opts);
    const { tools: list } = await about(t, 'tools');
    if (kind)
    {
        const one = list.find(x => x.kind === kind.toLowerCase() || x.title.toLowerCase() === kind.toLowerCase());
        if (!one) stop(`No tool "${kind}". The tools: ${list.map(x => x.kind).join(', ')}`);
        say(`${bold(one.title)}: ${one.blurb}`);
        say(`  ${cyan(one.url)}`);
        if (opts.open) open(one.url);
        return;
    }
    say(bold(`The tools on phaser.io${t.project ? ` for ${t.project.title}` : ''}`));
    for (const x of list)
    {
        say(`  ${bold(x.title)}${x.bot ? dim(` · ${x.bot}`) : ''}${x.made ? '' : dim(' · not used yet')}`);
        say(`    ${x.blurb}`);
        say(`    ${dim(x.kind)}  ${cyan(x.url)}`);
    }
    say(dim('A tool not used yet gets its page when its link is first opened. Open one: phaser-ae tools <tool> --open'));
    say(dim('Ask a tool\'s bot about its work, or for something new: phaser-ae tool <tool> "<question>"'));
}

export async function credits(opts)
{
    const client = siteClient({ site: opts.site, project: findProject() });
    const c = await client.get('/api/ae/credits');
    say(`${bold(c.balance.toLocaleString('en-US'))} credits left.`);
    if (c.expiring) say(dim(`  ${c.expiring.amount.toLocaleString('en-US')} of them run out on ${c.expiring.expiresAt.slice(0, 10)}.`));
    if (c.packs.length)
    {
        say('Credit packs:');
        for (const p of c.packs) say(`  ${p.name}: ${p.credits.toLocaleString('en-US')} credits${p.bonus ? ` + ${p.bonus.toLocaleString('en-US')} bonus` : ''}, ${p.price}`);
    }
    say(`Buy more: ${cyan(c.buy)}`);
    if (opts.buy) open(c.buy);
}

export async function gdd(opts)
{
    const t = target(opts);
    const d = await about(t, 'gdd');
    const at = keep(t.project, 'design.md', d.markdown);
    const pages = [...new Map([...d.markdown.matchAll(/^## (.+)$/gm)].map(m => [m[1].trim().toLowerCase(), m[1].trim()])).values()];
    if (!at) return say(d.markdown);
    ok(`The design of ${bold(d.title)} as it is on phaser.io now: ${cyan(at)} (${d.markdown.split(/\s+/).length.toLocaleString('en-US')} words).`);
    if (pages.length) say(`  Pages: ${pages.join(', ')}`);
}

export async function idea(project, text, opts)
{
    if (!project.design) stop('This game has no design on phaser.io to describe. Make a new folder with phaser-ae blank to get one.');
    const said = String(text ?? '').trim();
    if (!said && !opts.title) stop('Say the idea, the name, or both: phaser-ae idea "<the idea>" --title "<the game\'s name>"');
    const client = siteClient({ site: opts.site, project });
    const r = await client.post(`/api/ae/builds/${project.run}/idea`, { ...(said ? { idea: said } : {}), ...(opts.title ? { title: opts.title } : {}) });
    saveProject(project.dir, { ...project, title: r.title, slug: r.slug });
    if (said) writeFileSync(join(project.dir, 'design', 'idea.md'), `# ${r.title}\n\n${said}\n`);
    if (opts.title) ok(`The game is called ${bold(r.title)} on phaser.io now.`);
    if (said) ok('Its idea is on the design\'s Overview page, where the crew reads it, and in design/idea.md.');
    say(`  Design:    ${cyan(r.desk)}`);
    say(`  Crew room: ${cyan(r.crewRoom)}`);
}

export async function playtest(project, opts)
{
    if (!project.design) stop('This game has no playtest page on phaser.io: it was made before local games had a design.');
    const t = { project, design: project.design, client: siteClient({ site: opts.site, project }) };
    const s = await about(t, 'summary');
    if (!s.latest) stop('Nothing is published yet, so there is nothing to playtest. Publish first: npm run -s publish -- "<what it is>"');
    say(`Playtest ${bold(s.title)} v${s.latest.version}: ${cyan(s.latest.review)}`);
    say(dim('Play it, pause it wherever something should change, mark it up and send the changes.'));
    if (!opts.noBrowser) open(s.latest.review);
    say('');
    if (process.env.CLAUDECODE) say(`Next, for you as the agent: run ${bold('npm run -s changes -- --wait')} as a background command, so you hear when the changes are sent.`);
    else say(`To wait for the changes: ${bold('npm run -s changes -- --wait')}`);
}

/** Who is on the crew and what each is doing now: `crew` with no request. */
export async function crewList(project, opts)
{
    const t = { project, design: project.design, client: siteClient({ site: opts.site, project }) };
    const [{ crew }, s] = await Promise.all([about(t, 'crew'), about(t, 'summary')]);
    if (!crew.length) return warn('The game has no crew on phaser.io yet.');
    say(bold(`The crew of ${s.title}`));
    for (const m of crew) say(`  ${bold(m.name)} ${dim(`(${m.role})`)}: ${m.working ? m.doing ?? 'at work' : dim('free')}`);
    say(`The crew room: ${cyan(s.crewRoom)}`);
    say(dim('Ask them for something: npm run -s crew -- "<request>"'));
}
