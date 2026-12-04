// What the CLI tells phaser.io and api.phaser.io about itself, in an `X-Phaser-AE-Client` header, for the site's record
// of every pack and engine download (phaser.io apps/api Downloads.ts): its version, the computer (platform,
// architecture, Node), the coding agent it seems to run in, whether it's CI, and, in a game's folder, which game and why
// it's downloading. Nothing that names the person: the token does that.

import { readFileSync } from 'node:fs';

const VERSION = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;

/** The coding agent whose shell this is, as far as the environment tells: `terminal` for a person at one. */
export function agentName(env = process.env)
{
    if (env.CLAUDE_CODE_DESKTOP_APP_VERSION) return 'claude-desktop';
    if (env.CLAUDECODE) return 'claude-code';
    if (env.CODEX_SANDBOX || env.CODEX_SANDBOX_NETWORK_DISABLED || env.CODEX_THREAD_ID) return 'codex';
    if (env.GEMINI_CLI) return 'gemini-cli';
    if (env.CURSOR_AGENT || env.CURSOR_TRACE_ID) return 'cursor';
    if (env.OPENCODE) return 'opencode';
    if (env.TERM_PROGRAM === 'vscode') return 'vscode';
    return process.stdout.isTTY ? 'terminal' : 'other';
}

/** The header's value: `cli=0.7.4; os=darwin; arch=arm64; node=22.11.0; agent=claude-code; ci=0[; run=…][; reason=…]`. */
export function clientHeader({ run, reason } = {})
{
    const parts = [`cli=${VERSION}`, `os=${process.platform}`, `arch=${process.arch}`, `node=${process.versions.node}`, `agent=${agentName()}`, `ci=${process.env.CI && process.env.CI !== 'false' ? 1 : 0}`];
    if (run) parts.push(`run=${run}`);
    if (reason) parts.push(`reason=${reason}`);
    return parts.join('; ');
}
