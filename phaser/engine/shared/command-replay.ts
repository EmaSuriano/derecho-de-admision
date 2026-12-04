import { createHistory, createRng } from '@phaser-ae/kernel';

/** An accepted command or a human-readable atomic rejection. */

export type Result = {
    ok: true;
} | {
    ok: false;
    reason: string;
};

/** Explicit time input, quantized to whole milliseconds and consumed by the owning fixed-step simulation. */

export type Advance = {
    kind: 'advance';
    seconds: number;
};

/** Detached replay save. Mutable simulation state is never trusted on load. */

export type ReplaySave<D, A> = {
    version: 1;
    definition: D;
    actions: A[];
    cursor: number;
};

/** A pure replay controller, with a fully validated redo branch. */

export type Timeline<D, S, A> = {
    readonly definition: D;
    readonly state: S;
    readonly canUndo: boolean;
    readonly canRedo: boolean;
    apply(action: A): Result;
    undo(): boolean;
    redo(): boolean;
    reset(): void;
    snapshot(): ReplaySave<D, A>;
    restore(save: ReplaySave<D, A>): Result;
};

/** The most actions a timeline records; an action past it is refused. */

const ACTION_LIMIT = 4096;

/** The longest single advance, and the longest an advance can grow to by merging with the one before it. */

const ADVANCE_MAX_SECONDS = 60;

/** The shortest advance. */

const ADVANCE_MIN_SECONDS = .001;

/** Round seconds to whole milliseconds. */

const wholeMilliseconds = (seconds: number): number => Math.round(seconds * 1000) / 1000;

/** Is this an advance the simulation can take: finite and between one millisecond and a minute? */

const validAdvance = (advance: Advance): boolean => Number.isFinite(advance.seconds)
    && advance.seconds >= ADVANCE_MIN_SECONDS
    && advance.seconds <= ADVANCE_MAX_SECONDS;

/**
 * Construct a bounded command owner for a deterministic supplied rule runtime. Factory validates the definition.
 *
 * A thin layer over the kernel's `createHistory`: the history owns the moves, the playhead, undo, redo and the
 * refusing limit; this adds the definition (a save carries it, and restoring a save replaces it), the validation of
 * `advance` actions, and the merging of consecutive advances into one undo step.
 */

export function createTimeline<D, S, A extends {
    kind: string;
}>(definition: D, factory: (d: D) => {
    state: () => S;
    execute: (a: A) => Result;
}): Timeline<D, S, A> {
    let d = structuredClone(definition);
    const history = createHistory<ReturnType<typeof factory>, A>({
        create: () => factory(d),
        apply(runtime, action) {
            const result = runtime.execute(action);
            return result.ok ? undefined : result;
        },
        limit: ACTION_LIMIT,
        merge(previous, next) {
            if (previous.kind !== 'advance' || next.kind !== 'advance') {
                return undefined;
            }
            const before = previous as A & Advance;
            const after = next as A & Advance;
            if (before.seconds + after.seconds > ADVANCE_MAX_SECONDS) {
                return undefined;
            }
            return { ...before, seconds: wholeMilliseconds(before.seconds + after.seconds) };
        },
    });
    return {
        get definition() {
            return structuredClone(d);
        },
        get state() {
            return structuredClone(history.state.state());
        },
        get canUndo() {
            return history.canUndo;
        },
        get canRedo() {
            return history.canRedo;
        },
        apply(input) {
            try {
                const a = structuredClone(input);
                if (!a || typeof a !== 'object') {
                    return { ok: false, reason: 'Invalid action' };
                }
                if (a.kind === 'advance') {
                    const t = a as A & Advance;
                    if (!validAdvance(t)) {
                        return { ok: false, reason: 'Advance must be .001–60 seconds' };
                    }
                    t.seconds = wholeMilliseconds(t.seconds);
                }
                const applied = history.apply(a);
                return applied.ok ? { ok: true } : applied;
            }
            catch (e) {
                return { ok: false, reason: e instanceof Error ? e.message : 'Invalid action' };
            }
        },
        undo() {
            return history.undo();
        },
        redo() {
            return history.redo().ok;
        },
        reset() {
            history.reset();
        },
        snapshot() {
            const save = history.snapshot();
            return { version: 1, definition: structuredClone(d), actions: [...save.moves], cursor: save.index };
        },
        restore(save) {
            const previous = d;
            try {
                if (!save || save.version !== 1 || !Array.isArray(save.actions) || save.actions.length > ACTION_LIMIT || !Number.isSafeInteger(save.cursor) || save.cursor < 0 || save.cursor > save.actions.length) {
                    throw Error('Invalid save');
                }
                for (const a of save.actions) {
                    if (a?.kind === 'advance' && !validAdvance(a as A & Advance)) {
                        throw Error('Invalid advance');
                    }
                }
                // The history replays the whole save, the redo branch too, into a fresh state under the saved
                // definition; a bad save leaves the run as it was, and so does the definition.
                d = structuredClone(save.definition);
                const restored = history.restore({ format: 'phaser-ae-history', version: 1, seed: 0, moves: save.actions, index: save.cursor });
                if (!restored.ok) {
                    d = previous;
                    return restored;
                }
                return { ok: true };
            }
            catch (e) {
                d = previous;
                return { ok: false, reason: e instanceof Error ? e.message : 'Invalid save' };
            }
        }
    };
}

/** Check a bounded safe integer, including untrusted action/save values. */

export const integer = (n: unknown, lo: number, hi: number): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= lo && n <= hi;

/** Check a safe, serializable named identifier. */

export const identifier = (s: unknown): s is string => typeof s === 'string' && /^[a-z][a-z0-9-]{0,30}$/.test(s) && s !== 'constructor' && s !== 'prototype';

/** Deterministic unsigned seeded random source for bounded public generators: the kernel's `createRng(seed).next`. */

export function random(seed: number): () => number {
    const rng = createRng(seed);
    return () => rng.next();
}
