// The Phaser AE skill, written into every coding agent on the machine that reads Agent Skills (a folder holding a
// SKILL.md): Claude Code, Codex (in the ChatGPT app, its CLI and its IDE extension, with agents/openai.yaml for how the
// app shows it), OpenCode, Antigravity, Gemini CLI, Cursor, GitHub Copilot, Windsurf, Qoder and Amp (AGENT_LIST). It is
// what lets a person open their agent anywhere and just ask for a Phaser AE game: it says how to get Node.js, how to
// start a game in its own folder, and to follow the folder's brief (CLAUDE.md for Claude Code, AGENTS.md for the rest)
// from there; everything after that lives in the brief the site serves. It is for Phaser AE alone: the open-source
// Phaser library shares the name, so its description says so, and it asks which one a person means when a plain
// "Phaser game" could be either.
//
// `setup` writes it; `build`, `blank` and `login` write it too for each agent on the machine whose copy is missing or
// from an older CLI. A SKILL.md without our mark is the person's own, and is left alone.

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { siteFor } from './config.mjs';
import { signIn } from './signin.mjs';
import { bold, dim, ok, say, warn } from './ui.mjs';

const CLI_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VERSION = JSON.parse(readFileSync(join(CLI_ROOT, 'package.json'), 'utf8')).version;
const MARK = 'Written by phaser-ae';

const HOME = () => homedir();
const env = k => (process.env[k] || '').trim();
const isWin = process.platform === 'win32', isMac = process.platform === 'darwin';

/** Whether any of these commands is on PATH: how a command-line agent is found (a settings folder can be a leftover). */
function onPath(...names)
{
    const dirs = (process.env.PATH || '').split(delimiter).filter(Boolean);
    const exts = isWin ? ['', '.exe', '.cmd', '.bat'] : [''];
    return dirs.some(d => names.some(n => exts.some(e => { try { return existsSync(join(d, n + e)); } catch { return false; } })));
}

/** Whether a desktop app is installed: its .app on macOS, its .exe on Windows (the app, never a folder an uninstall leaves). */
function appHere(mac, win)
{
    if (isMac) return existsSync(`/Applications/${mac}.app`) || existsSync(join(HOME(), 'Applications', `${mac}.app`));
    if (isWin)
    {
        const local = env('LOCALAPPDATA') || join(HOME(), 'AppData', 'Local'), files = env('PROGRAMFILES') || 'C:\\Program Files';
        return existsSync(join(local, 'Programs', win, `${win}.exe`)) || existsSync(join(files, win, `${win}.exe`));
    }
    return false;
}

/** XDG's config folder, ~/.config unless set, on every system: where OpenCode, Amp, Goose and Devin keep theirs. */
const CONFIG = () => env('XDG_CONFIG_HOME') || join(HOME(), '.config');
const inHome = (...p) => () => join(HOME(), ...p);
const inConfig = (...p) => () => join(CONFIG(), ...p);
/** A folder an environment variable may move: the variable's, else the default under home. */
const homeOf = (name, ...p) => () => env(name) || join(HOME(), ...p);
/** Is any of these here: a path (as a function), or a check of its own. */
const any = (...checks) => () => checks.some(c => { try { return c.length === 0 && typeof c() === 'string' ? existsSync(c()) : !!c(); } catch { return false; } });
const row = (id, name, skills, here, brief = 'AGENTS.md') => ({ id, name, skills, here, brief });

/**
 * The agents the skill is written for, one row each: where it reads a person's own skills, and how to tell it is on
 * this machine. The rows follow vercel-labs/skills' agent registry (src/agents.ts, as of its 2026-10-09 main): its
 * global skills folders, and its detection (the agent's settings folder), leaving out the agents it only installs into
 * a project (Eve, PromptScript, Replit) and its generic "universal" target. Four are found more strictly, the way the
 * Phaser Game Agent CLI's targets.mjs learned to, because the folder alone gives a false positive: Antigravity and
 * Windsurf by their app (their folders outlive an uninstall, and other Codeium products make Windsurf's), Gemini CLI by
 * its command (Antigravity makes ~/.gemini too), Qoder by its app on macOS and Windows. Claude Code, Codex, OpenCode,
 * Cursor, GitHub Copilot and Amp are also found by their app or command when their folder isn't there yet. Codex's
 * folder is from OpenAI's docs. Agents that share a folder (Codex, Cline, Warp, Zed and others read ~/.agents/skills)
 * get one copy. The brief a game folder has for them: CLAUDE.md for Claude Code, AGENTS.md for the rest.
 */
export const AGENT_LIST = [
    row('claude', 'Claude Code', () => join(homeOf('CLAUDE_CONFIG_DIR', '.claude')(), 'skills'), any(homeOf('CLAUDE_CONFIG_DIR', '.claude'), () => onPath('claude')), 'CLAUDE.md'),
    row('codex', 'Codex', inHome('.agents', 'skills'), any(homeOf('CODEX_HOME', '.codex'), () => existsSync('/etc/codex'), () => onPath('codex'), () => appHere('Codex', 'Codex'))),
    row('opencode', 'OpenCode', inConfig('opencode', 'skills'), any(inConfig('opencode'), () => onPath('opencode'))),
    row('antigravity', 'Antigravity', inHome('.gemini', 'antigravity', 'skills'), () => appHere('Antigravity', 'Antigravity') || (!isMac && !isWin && existsSync(inHome('.gemini', 'antigravity')()))),
    row('antigravity-cli', 'Antigravity CLI', inHome('.gemini', 'antigravity-cli', 'skills'), any(inHome('.gemini', 'antigravity-cli'))),
    row('gemini', 'Gemini CLI', inHome('.gemini', 'skills'), () => onPath('gemini')),
    row('cursor', 'Cursor', inHome('.cursor', 'skills'), any(inHome('.cursor'), () => appHere('Cursor', 'cursor'), () => onPath('cursor', 'cursor-agent'))),
    row('copilot', 'GitHub Copilot', inHome('.copilot', 'skills'), any(inHome('.copilot'), () => onPath('copilot', 'code', 'code-insiders'), () => appHere('Visual Studio Code', 'Microsoft VS Code'))),
    row('windsurf', 'Windsurf', inHome('.codeium', 'windsurf', 'skills'), () => appHere('Windsurf', 'Windsurf') || existsSync('/usr/share/windsurf')),
    row('qoder', 'Qoder', inHome('.qoder', 'skills'), () => appHere('Qoder', 'Qoder') || (!isMac && !isWin && existsSync(inHome('.qoder')()))),
    row('qoder-cn', 'Qoder CN', inHome('.qoder-cn', 'skills'), any(inHome('.qoder-cn'))),
    row('amp', 'Amp', inConfig('agents', 'skills'), any(inConfig('amp'), () => onPath('amp'))),
    row('cline', 'Cline', inHome('.agents', 'skills'), any(inHome('.cline'))),
    row('warp', 'Warp', inHome('.agents', 'skills'), any(inHome('.warp'))),
    row('zed', 'Zed', inHome('.agents', 'skills'), any(inConfig('zed'), () => !!env('APPDATA') && existsSync(join(env('APPDATA'), 'Zed')), () => !!env('FLATPAK_XDG_CONFIG_HOME') && existsSync(join(env('FLATPAK_XDG_CONFIG_HOME'), 'zed')))),
    row('dexto', 'Dexto', inHome('.agents', 'skills'), any(inHome('.dexto'))),
    row('fx', 'fx', inHome('.agents', 'skills'), any(inHome('.fx'))),
    row('kimi-code-cli', 'Kimi Code CLI', inHome('.agents', 'skills'), any(inHome('.kimi-code'), inHome('.kimi'))),
    row('loaf', 'Loaf', inHome('.agents', 'skills'), any(inHome('.loaf'))),
    row('pi', 'Pi', inHome('.agents', 'skills'), any(inHome('.pi', 'agent'))),
    row('sarvam-code', 'Sarvam Code', inHome('.agents', 'skills'), any(homeOf('SARVAM_HOME', '.sarvam'))),
    row('aider-desk', 'AiderDesk', inHome('.aider-desk', 'skills'), any(inHome('.aider-desk'))),
    row('astrbot', 'AstrBot', inHome('.astrbot', 'data', 'skills'), any(inHome('.astrbot'))),
    row('autohand-code', 'Autohand Code CLI', () => join(homeOf('AUTOHAND_HOME', '.autohand')(), 'skills'), any(homeOf('AUTOHAND_HOME', '.autohand'))),
    row('augment', 'Augment', inHome('.augment', 'skills'), any(inHome('.augment'))),
    row('bob', 'IBM Bob', inHome('.bob', 'skills'), any(inHome('.bob'))),
    row('openclaw', 'OpenClaw', () => join(HOME(), ['.openclaw', '.clawdbot', '.moltbot'].find(d => existsSync(join(HOME(), d))) ?? '.openclaw', 'skills'), any(inHome('.openclaw'), inHome('.clawdbot'), inHome('.moltbot'))),
    row('codearts-agent', 'CodeArts Agent', inHome('.codeartsdoer', 'skills'), any(inHome('.codeartsdoer'))),
    row('codebuddy', 'CodeBuddy', inHome('.codebuddy', 'skills'), any(inHome('.codebuddy'))),
    row('codemaker', 'Codemaker', inHome('.codemaker', 'skills'), any(inHome('.codemaker'))),
    row('codestudio', 'Code Studio', inHome('.codestudio', 'skills'), any(inHome('.codestudio'))),
    row('command-code', 'Command Code', inHome('.commandcode', 'skills'), any(inHome('.commandcode'))),
    row('continue', 'Continue', inHome('.continue', 'skills'), any(inHome('.continue'))),
    row('cortex', 'Cortex Code', inHome('.snowflake', 'cortex', 'skills'), any(inHome('.snowflake', 'cortex'))),
    row('crush', 'Crush', inHome('.config', 'crush', 'skills'), any(inHome('.config', 'crush'))),
    row('deepagents', 'Deep Agents', inHome('.deepagents', 'agent', 'skills'), any(inHome('.deepagents'))),
    row('devin', 'Devin for Terminal', inConfig('devin', 'skills'), any(inConfig('devin'))),
    row('droid', 'Droid', inHome('.factory', 'skills'), any(inHome('.factory'))),
    row('firebender', 'Firebender', inHome('.firebender', 'skills'), any(inHome('.firebender'))),
    row('forgecode', 'ForgeCode', inHome('.forge', 'skills'), any(inHome('.forge'))),
    row('goose', 'Goose', inConfig('goose', 'skills'), any(inConfig('goose'))),
    row('grok', 'Grok Build', () => join(homeOf('GROK_HOME', '.grok')(), 'skills'), any(homeOf('GROK_HOME', '.grok'))),
    row('hermes-agent', 'Hermes Agent', () => join(homeOf('HERMES_HOME', '.hermes')(), 'skills'), any(homeOf('HERMES_HOME', '.hermes'))),
    row('inference-sh', 'inference.sh', inHome('.inferencesh', 'skills'), any(inHome('.inferencesh'))),
    row('jazz', 'Jazz', inHome('.jazz', 'skills'), any(inHome('.jazz'))),
    row('junie', 'Junie', inHome('.junie', 'skills'), any(inHome('.junie'))),
    row('iflow-cli', 'iFlow CLI', inHome('.iflow', 'skills'), any(inHome('.iflow'))),
    row('kilo', 'Kilo Code', inHome('.kilo', 'skills'), any(inHome('.kilo'), inHome('.kilocode'))),
    row('kimchi', 'Kimchi', inHome('.config', 'kimchi', 'harness', 'skills'), any(inHome('.config', 'kimchi'))),
    row('kiro-cli', 'Kiro CLI', inHome('.kiro', 'skills'), any(inHome('.kiro'))),
    row('kode', 'Kode', inHome('.kode', 'skills'), any(inHome('.kode'))),
    row('lingma', 'Lingma', inHome('.lingma', 'skills'), any(inHome('.lingma'))),
    row('mcpjam', 'MCPJam', inHome('.mcpjam', 'skills'), any(inHome('.mcpjam'))),
    row('minimax-code', 'MiniMax Code', inHome('.minimax', 'skills'), any(inHome('.minimax'), () => existsSync('/Applications/MiniMax Code.app'))),
    row('mistral-vibe', 'Mistral Vibe', () => join(homeOf('VIBE_HOME', '.vibe')(), 'skills'), any(homeOf('VIBE_HOME', '.vibe'))),
    row('moxby', 'Moxby', inHome('.moxby', 'skills'), any(inHome('.moxby'))),
    row('mux', 'Mux', inHome('.mux', 'skills'), any(inHome('.mux'))),
    row('openhands', 'OpenHands', inHome('.openhands', 'skills'), any(inHome('.openhands'))),
    row('ona', 'Ona', inHome('.ona', 'skills'), any(inHome('.ona'))),
    row('posit-assistant', 'Posit Assistant', inHome('.posit', 'assistant', 'skills'), any(inHome('.posit', 'assistant'), inHome('.positai'))),
    row('qwen-code', 'Qwen Code', inHome('.qwen', 'skills'), any(inHome('.qwen'))),
    row('reasonix', 'Reasonix', inHome('.reasonix', 'skills'), any(inHome('.reasonix'))),
    row('rovodev', 'Rovo Dev', inHome('.rovodev', 'skills'), any(inHome('.rovodev'))),
    row('roo', 'Roo Code', inHome('.roo', 'skills'), any(inHome('.roo'))),
    row('tabnine-cli', 'Tabnine CLI', inHome('.tabnine', 'agent', 'skills'), any(inHome('.tabnine'))),
    row('terramind', 'Terramind', inHome('.terramind', 'skills'), any(inHome('.terramind'))),
    row('tinycloud', 'Tinycloud', inHome('.tinycloud', 'skills'), any(inHome('.tinycloud'))),
    row('trae', 'Trae', inHome('.trae', 'skills'), any(inHome('.trae'))),
    row('trae-cn', 'Trae CN', inHome('.trae-cn', 'skills'), any(inHome('.trae-cn'))),
    row('zcode', 'ZCode', inHome('.zcode', 'skills'), any(inHome('.zcode'), () => existsSync('/Applications/ZCode.app'))),
    row('zencoder', 'Zencoder', inHome('.zencoder', 'skills'), any(inHome('.zencoder'))),
    row('zenflow', 'Zenflow', inHome('.zencoder', 'skills'), any(inHome('.zencoder'))),
    row('neovate', 'Neovate', inHome('.neovate', 'skills'), any(inHome('.neovate'))),
    row('pochi', 'Pochi', inHome('.pochi', 'skills'), any(inHome('.pochi'))),
    row('adal', 'AdaL', inHome('.adal', 'skills'), any(inHome('.adal'))),
];
export const AGENTS = Object.fromEntries(AGENT_LIST.map(a => [a.id, a]));

export const skillFile = (agent = 'claude') => join(AGENTS[agent].skills(), 'phaser-ae', 'SKILL.md');

/** The agents on this machine. */
export const agentsHere = () => AGENT_LIST.filter(a => { try { return a.here(); } catch { return false; } }).map(a => a.id);

/** How the skill runs the CLI: through npx, unless this CLI was installed for good (npm install -g, or npm link). */
export function cliCommand(root = CLI_ROOT)
{
    return /[\\/]_npx[\\/]/.test(root) ? 'npx -y @phaser-ae/cli' : 'phaser-ae';
}

/** A game folder's own copy of the CLI (phaser/cli) never writes the skill: it can't say how to run the CLI elsewhere. */
const folderCopy = root => existsSync(join(root, '..', '.engine-release.json'));

export function skillText(cli = cliCommand(), agent = 'claude')
{
    const brief = AGENTS[agent].brief;
    return `---
name: phaser-ae
description: Make, build and publish Phaser AE games with the person's phaser.io account, on this computer. Use when they ask for a Phaser AE game, want to build or change a game or design they have on phaser.io, or work in a Phaser AE game folder (one with .phaser/build.json). Not for the open-source Phaser library (the phaser npm package, Phaser 3 or 4) unless they ask for Phaser AE.
---

# Phaser AE

**Phaser AE isn't the open-source Phaser library** (the \`phaser\` npm package, Phaser 3 or 4). If they ask for a
"Phaser game" and it isn't clear which they mean, ask once: Phaser AE, built with their phaser.io account and
published there, or the open-source Phaser library. If this folder already holds a project of its own (a
package.json that uses \`phaser\`, say), leave this skill be unless they ask for Phaser AE.

The person makes games with Phaser AE. They can design a game on phaser.io with a crew of bots, and you build it on
this computer with the Phaser AE CLI (\`${cli}\`), then publish it to phaser.io. They may never have used a
terminal: run every command yourself, and tell them only what they have to do (approve the sign-in, allow an install).

## Node.js

The CLI needs Node.js 20 or later: check with \`node --version\`. If it's missing or older, install the LTS:

- **Windows:** \`winget install --id OpenJS.NodeJS.LTS -e --silent --accept-source-agreements --accept-package-agreements\`.
  Tell them first that Windows will ask whether to allow it, and to say Yes. This app won't see the new Node until
  it restarts, so until then start each PowerShell command with
  \`$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User');\`
  and suggest they restart the app when it suits them.
- **macOS:** \`brew install node\` if Homebrew is installed. If not, download the LTS installer (the .pkg) from
  https://nodejs.org and open it; they click through it.
- **Anything else:** https://nodejs.org.
${agent === 'claude' ? '' : `
## Permissions

The CLI needs the network (phaser.io, npm, api.phaser.io) and writes outside the game's folder: its sign-in in
\`~/.config/phaser-ae\`, and npm's cache. When a command fails because the network or a write is blocked, ask them to
allow it (approve the command, or give you full access for this work), then run it again.
`}
## A new game

1. **One folder per game.** If this session's folder is empty, make the game here: give \`.\` as the folder. If it
   isn't, the CLI makes a folder named after the game inside it.
2. **Start it on phaser.io straight away**, before anything is decided: the game gets its page there, with its crew,
   so they can watch and talk to the crew from the start.
   - **Nothing decided yet:** \`${cli} blank .\` (or \`${cli} blank\` for a new folder). It's "Untitled game" until
     they name it. Then ask what they'd like to make.
   - **An idea:** \`${cli} blank "<name>" [.] --idea "<the idea, in their words>"\`. Add \`--landscape\` for a
     wide screen, or \`--core 3d\` for a 3D game.
   - **A design they made on phaser.io:** \`${cli} games\` lists them, then \`${cli} build <design> [.]\`.
   - **Design it with the crew first:** \`${cli} new\` opens phaser.io. When the crew is done, the Chief gives them a
     line to paste back here.
3. **Signing in.** The first command that needs phaser.io opens their browser at phaser.io to approve Phaser AE. If
   it says it's still waiting, tell them to approve it there (signing up first if they're new), then run it again.
4. **Then:** give them the links the command prints (the game's design, its crew room, and "Watch it", the build
   room), and read the game folder's ${brief} and do what it says: it also says how to answer questions about the
   game on phaser.io (its tools and each tool's bot, its crew, the design document, credits). ${agent === 'claude'
        ? 'If the game\'s folder isn\'t this session\'s and you can start a session in it (the Claude app\'s Code tab can), offer to continue there: the game\'s preview and permissions load in that folder.'
        : `If the game's folder isn't the one you were opened in, tell them to open that folder next time, so its ${brief} loads by itself.`}

## A game they already have

Work in its folder (the one with \`.phaser/build.json\`), whose ${brief} says the rest. \`${cli} games\` lists their
games and designs, with links to play them. \`${cli} credits\` says how many credits they have (\`--buy\` opens the
page to buy more), from anywhere.

<!-- ${MARK} ${VERSION}. "phaser-ae setup" writes it again; "phaser-ae setup --remove" takes it out. -->
`;
}

/** How the ChatGPT app shows the skill to Codex users (agents/openai.yaml beside SKILL.md). */
export const openaiYaml = () => `# ${MARK} ${VERSION}
interface:
  display_name: "Phaser AE"
  short_description: "Make, build and publish Phaser AE games with your phaser.io account"
  default_prompt: "Make me a Phaser AE game where "
`;

/**
 * Write one agent's skill when it's missing or from another CLI version: 'written', 'same', 'theirs' (a SKILL.md of
 * the person's own is there), or null when there's nowhere to put it (the agent isn't on this machine, unless
 * `anywhere`; or this is a game folder's copy of the CLI). Codex's folder gets agents/openai.yaml beside it.
 */
export function installSkill({ anywhere = false, agent = 'claude' } = {})
{
    if (folderCopy(CLI_ROOT)) return null;
    if (!anywhere && !AGENTS[agent].here()) return null;
    const file = skillFile(agent);
    const text = skillText(cliCommand(), agent);
    let had = null;
    try { had = readFileSync(file, 'utf8'); } catch { /* none yet */ }
    if (had === text) return 'same';
    if (had !== null && !had.includes(MARK)) return 'theirs';
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
    if (file === skillFile('codex'))
    {
        mkdirSync(join(dirname(file), 'agents'), { recursive: true });
        writeFileSync(join(dirname(file), 'agents', 'openai.yaml'), openaiYaml());
    }
    return 'written';
}

/** The agents to write for, one per skills folder: those on this machine (with Claude Code too, for setup). */
function targets(withClaude)
{
    const ids = [...new Set([...(withClaude ? ['claude'] : []), ...agentsHere()])];
    const byFolder = new Map();
    for (const id of ids)
    {
        const at = skillFile(id);
        if (!byFolder.has(at)) byFolder.set(at, []);
        byFolder.get(at).push(id);
    }
    return [...byFolder.values()].map(group => ({ agent: group[0], names: group.map(id => AGENTS[id].name).join(', ') }));
}

/** `build`, `blank` and `login`: the skill for each agent on the machine, quietly, saying so only when it's new. */
export function offerSkill()
{
    for (const { agent, names } of targets(false))
    {
        try
        {
            const had = existsSync(skillFile(agent));
            if (installSkill({ agent }) === 'written' && !had) ok(`${names} ${names.includes(',') ? 'have' : 'has'} the Phaser AE skill now: in a new session, in an empty folder, ask for a Phaser AE game.`);
        }
        catch { /* never worth failing a command for */ }
    }
}

/** `phaser-ae setup`: sign in, and the skill for Claude Code and every other agent on the machine. `--remove` takes it out. */
export async function setup({ site, remove = false } = {})
{
    if (remove)
    {
        let gone = 0;
        for (const file of new Set(AGENT_LIST.map(a => skillFile(a.id))))
        {
            if (!existsSync(file)) continue;
            if (!readFileSync(file, 'utf8').includes(MARK)) { warn(`${file} isn't the one phaser-ae wrote, so it was left alone.`); continue; }
            rmSync(dirname(file), { recursive: true, force: true });
            ok(`The Phaser AE skill is gone from ${AGENT_LIST.filter(a => skillFile(a.id) === file).map(a => a.name).join(', ')}.`);
            gone++;
        }
        if (!gone) say('The Phaser AE skill isn\'t installed.');
        return;
    }
    const major = Number(process.versions.node.split('.')[0]);
    if (major < 20) warn(`This is Node ${process.versions.node}; Phaser AE needs 20 or later: https://nodejs.org`);
    await signIn(siteFor({ site }));
    for (const { agent, names } of targets(true))
    {
        const got = installSkill({ anywhere: agent === 'claude', agent });
        const file = skillFile(agent);
        if (got === null) { warn('This copy of the CLI belongs to a game folder, so it can\'t install the skill. Run: npx -y @phaser-ae/cli setup'); break; }
        if (got === 'theirs') warn(`${file} is a skill of your own, so it was left alone.`);
        else ok(`${got === 'written' ? 'Installed' : 'Already had'} the Phaser AE skill for ${names}: ${dim(file)}`);
    }
    say('');
    say(`Ready. Open your agent in an empty folder for your game (in the Claude app, the Code tab), and ask:`);
    say(`  ${bold('Make me a Phaser AE game where …')}`);
}
