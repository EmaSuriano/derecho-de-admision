// Printing: plain lines, a little color on a terminal, and one way to stop with a sentence for the person.

const color = process.stdout.isTTY && !('NO_COLOR' in process.env) && process.env.TERM !== 'dumb';
const paint = code => s => (color ? `\x1b[${code}m${s}\x1b[0m` : String(s));
export const bold = paint('1');
export const dim = paint('2');
export const green = paint('32');
export const red = paint('31');
export const yellow = paint('33');
export const cyan = paint('36');

/** A sentence for the person running the command: the dispatcher prints it and exits 1. Never a stack trace. */
export class Stop extends Error {}
export const stop = message => { throw new Stop(message); };

export const say = (...lines) => console.log(...lines);
export const ok = line => console.log(`${green('✓')} ${line}`);
export const warn = line => console.log(`${yellow('!')} ${line}`);

/** Seconds since `t0`, for "done in 12s". */
export const since = t0 => `${Math.round((Date.now() - t0) / 1000)}s`;

/** `--name value` from argv, or undefined. */
export function flag(argv, name)
{
    const i = argv.indexOf(`--${name}`);
    return i >= 0 && i + 1 < argv.length ? argv[i + 1] : undefined;
}

/** The words of argv with every `--flag value` and `--switch` taken out. `switches` names the flags that take no value. */
export function words(argv, switches = [])
{
    const out = [];
    for (let i = 0; i < argv.length; i++)
    {
        const a = argv[i];
        if (!a.startsWith('--')) { out.push(a); continue; }
        if (!switches.includes(a.slice(2)) && !a.includes('=')) i++;
    }
    return out;
}

/** Join the steps of `play` into one script, so `play "tap 1 2" "shot"` runs both (the engine runs only its first argument). */
export function playScript(parts)
{
    const steps = parts.map(s => s.trim()).filter(Boolean);
    return steps.length <= 1 ? (steps[0] ?? '') : steps.map(s => s.replace(/;\s*$/, '')).join('; ');
}
