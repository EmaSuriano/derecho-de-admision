/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { AfterOptions, Scheduler, TimerHandle } from './scheduler.js';
import type { Seconds } from './types.js';

/** One timer's state; its `TimerHandle` reads and writes it. */
interface Timer {
    /** Scheduler time it next fires at. */ due: Seconds;
    /** The wait as given; a repeat re-arms with it unless `every` is set. */ delay: Seconds;
    /** The period of an `every` timer; null for `after`. */ every: Seconds | null;
    /** Firings still to come after the next; `Infinity` for ever. */ repeats: number;
    /** The callback; null once cancelled, so `reset()` cannot revive it. */ fn: (() => void) | null;
    /** The scene it belongs to ('' for none). */ scope: string;
    /** Cancelled, by its handle or by its scene's exit. */ cancelled: boolean;
    /** Fired for the last time, or cancelled. */ done: boolean;
    /** Frozen by its handle: its wait does not run down. */ paused: boolean;
    /** In the scheduler's list; a finished one-shot is swept out, and `reset()` puts it back. */ live: boolean;
}

/** The timers: a list sorted by due time on the scheduler's own clock, which advances one fixed step per `tick`. */
export class KernelScheduler implements Scheduler {
    private timers: Timer[] = [];
    private now: Seconds = 0;
    /** The scene new timers belong to; the game sets it on every scene change. '' is no scene. */
    scope = '';
    /** Scenes whose timers are held (suspended beneath a pushed scene): their timers' due times move with the clock. */
    readonly suspended = new Set<string>();

    after(seconds: Seconds, fn: () => void, opts: AfterOptions = {}): TimerHandle {
        const r = opts.repeat;
        return this.add(seconds, null, fn, r === true ? Infinity : typeof r === 'number' ? Math.max(0, r) : 0);
    }
    every(seconds: Seconds, fn: () => void): TimerHandle { return this.add(seconds, seconds, fn, Infinity); }

    private add(seconds: Seconds, every: Seconds | null, fn: () => void, repeats: number): TimerHandle {
        if (!(seconds >= 0) || !Number.isFinite(seconds)) throw new Error(`scheduler: bad interval ${seconds}`);
        const t: Timer = { due: this.now + seconds, delay: seconds, every, repeats, fn, scope: this.scope, cancelled: false, done: false, paused: false, live: true };
        this.timers.push(t);
        const sched = this;
        const handle: TimerHandle = {
            get cancelled() { return t.cancelled; },
            // Cancelling drops the callback, so a cancelled timer can never be revived by reset().
            cancel() { t.cancelled = true; t.done = true; t.fn = null; },
            get paused() { return t.paused; }, set paused(v: boolean) { t.paused = v; },
            get delay() { return t.delay; },
            get remaining() { return t.done ? 0 : Math.max(0, t.due - sched.now); },
            get progress() { return t.delay > 0 ? Math.min(1, Math.max(0, 1 - (t.due - sched.now) / t.delay)) : 1; },
            get done() { return t.done; },
            get repeatsRemaining() { return t.done ? 0 : t.repeats; },
            reset(s = t.delay) {
                if (!t.fn) return handle;                       // cancelled — stays that way
                if (!(s >= 0) || !Number.isFinite(s)) throw new Error(`scheduler: bad interval ${s}`);
                t.delay = s; t.due = sched.now + s;
                if (t.done) { t.done = false; if (t.every === null) t.repeats = 0; }
                // A finished one-shot has been swept out of the list; put it back rather than leaving a
                // handle that says it is armed and never fires.
                if (!t.live) { t.live = true; sched.timers.push(t); }
                return handle;
            },
        };
        return handle;
    }

    /** Advance by one fixed step of clock time; fire what is due, in due order. */
    tick(step: Seconds): void {
        this.now += step;
        this.timers.sort((a, b) => a.due - b.due);
        // Take the list before firing anything. A callback may `reset()` a finished timer or start a new one,
        // and both PUSH — onto the fresh list, where this pass will not walk into them and fire them twice.
        const list = this.timers;
        this.timers = [];
        const live: Timer[] = [];
        const keep = (t: Timer): void => { live.push(t); };
        for (const t of list) {
            if (t.cancelled) { t.live = false; continue; }
            if (t.paused) { t.due += step; keep(t); continue; }                             // frozen: the wait does not run down
            if (this.suspended.has(t.scope)) { t.due += step; keep(t); continue; }          // held: it fires the same interval after resume
            if (t.due <= this.now + 1e-9) {
                const fn = t.fn;
                // Book-keep BEFORE firing: the callback may cancel this timer, reset() it, or start another,
                // and all of those must win over what happens here.
                if (t.repeats > 0) { if (t.repeats !== Infinity) t.repeats--; t.due += Math.max(t.every ?? t.delay, step); keep(t); }
                else { t.done = true; t.live = false; }                                     // fn is KEPT: reset() may revive it
                fn?.();
            } else keep(t);
        }
        this.timers = live.concat(this.timers);   // …and whatever the callbacks added goes on the end
    }

    /** Cancel every timer made under `scope`: called when that scene exits. */
    cancelScope(scope: string): void { for (const t of this.timers) if (t.scope === scope) { t.cancelled = true; t.done = true; t.fn = null; } }
}
