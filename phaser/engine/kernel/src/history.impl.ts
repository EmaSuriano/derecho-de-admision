/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { Applied, CreateHistory, History, HistorySave, HistorySpec, Refusal } from './history.js';

const isRefusal = (x: unknown): x is Refusal =>
    typeof x === 'object' && x !== null && (x as { ok?: unknown }).ok === false && typeof (x as { reason?: unknown }).reason === 'string';

const refuse = (reason: string): Refusal => ({ ok: false, reason });

/** Make a history over deterministic rules. See {@link HistorySpec}. */
export const createHistory: CreateHistory = <S, M, R = unknown>(spec: HistorySpec<S, M, R>): History<S, M, R> => {
    if (typeof spec.create !== 'function' || typeof spec.apply !== 'function') throw new Error('history: needs create(seed) and apply(state, move)');
    const every = Math.max(0, Math.floor(spec.checkpointEvery ?? 0));
    const limit = spec.limit === undefined ? Infinity : Math.max(0, Math.floor(spec.limit));
    const clone = spec.clone ?? ((s: S) => structuredClone(s));

    let seed = (spec.seed ?? 0) >>> 0;
    let moves: M[] = [];
    let index = 0;
    let state = spec.create(seed);
    /** Copies of the state after `n` moves, every `every` moves. Only ever for moves at or before the last recorded one. */
    let checkpoints = new Map<number, S>();

    /** Set when the last `run` threw rather than refused: the rules may have left the state half-changed. */
    let threw = false;
    /** Run the rules on one move; a throw is a refusal. */
    const run = (target: S, move: M): Applied<R> => {
        threw = false;
        try {
            const out = spec.apply(target, move);
            return isRefusal(out) ? out : { ok: true, result: out as R };
        } catch (e) {
            threw = true;
            return refuse(e instanceof Error ? e.message : String(e));
        }
    };

    const remember = (at: number, target: S): void => {
        if (every > 0 && at > 0 && at % every === 0 && !checkpoints.has(at)) checkpoints.set(at, clone(target));
    };

    /** A recorded move refused on replay means the rules are not deterministic: that is a bug, not a player's mistake. */
    const replay = (target: S, from: number, to: number, list: ReadonlyArray<M>): S => {
        for (let i = from; i < to; i++) {
            const r = run(target, list[i]!);
            if (!r.ok) throw new Error(`history: move ${i} was refused on replay (${r.reason}), so the rules are not deterministic in their seed and moves`);
            remember(i + 1, target);
        }
        return target;
    };

    /** The state after `to` moves, from the nearest checkpoint at or before it. */
    const rebuild = (to: number): void => {
        let from = 0;
        for (const at of checkpoints.keys()) if (at <= to && at > from) from = at;
        state = replay(from > 0 ? clone(checkpoints.get(from)!) : spec.create(seed), from, to, moves);
        index = to;
    };

    const changed = (): void => { spec.onChange?.(history); };

    const history: History<S, M, R> = {
        get state() { return state; },
        get seed() { return seed; },
        get moves() { return moves; },
        get index() { return index; },
        get canUndo() { return index > 0; },
        get canRedo() { return index < moves.length; },
        apply(move) {
            // Without a merge the limit is known before the rules run, so a refused move never touches the state.
            if (spec.merge === undefined && index >= limit) return refuse('history: limit reached');
            const r = run(state, move);
            if (!r.ok) { if (threw) rebuild(index); return r; }
            const folded = index > 0 && spec.merge ? spec.merge(moves[index - 1]!, move) : undefined;
            if (folded === undefined && index >= limit) { rebuild(index); return refuse('history: limit reached'); }
            // Play has branched: whatever was undone is gone, and so is any copy made past this point.
            if (index < moves.length) {
                moves.length = index;
                for (const at of [...checkpoints.keys()]) if (at > index) checkpoints.delete(at);
            }
            if (folded !== undefined) {
                moves[index - 1] = folded;
                checkpoints.delete(index);
                remember(index, state);
            } else {
                moves.push(move);
                index = moves.length;
                remember(index, state);
            }
            changed();
            return r;
        },
        undo() {
            if (index <= 0) return false;
            rebuild(index - 1);
            changed();
            return true;
        },
        redo() {
            if (index >= moves.length) return refuse('history: nothing to redo');
            const r = run(state, moves[index]!);
            if (!r.ok) throw new Error(`history: move ${index} was refused on redo (${r.reason}), so the rules are not deterministic in their seed and moves`);
            index++;
            remember(index, state);
            changed();
            return r;
        },
        seek(to) {
            const want = Math.max(0, Math.min(moves.length, Math.round(to)));
            if (want === index) return;
            // Forwards is just more moves; backwards replays from the nearest copy.
            if (want > index) { state = replay(state, index, want, moves); index = want; } else rebuild(want);
            changed();
        },
        reset(next) {
            seed = (next ?? seed) >>> 0;
            moves = [];
            index = 0;
            checkpoints = new Map();
            state = spec.create(seed);
            changed();
        },
        snapshot() {
            const save: HistorySave<M> = { format: 'phaser-ae-history', version: 1, seed, moves: structuredClone(moves), index };
            return spec.fingerprint ? { ...save, fingerprint: spec.fingerprint(state) } : save;
        },
        restore(input) {
            let save: Partial<HistorySave<M>>;
            try { save = typeof input === 'string' ? JSON.parse(input) : input; } catch { return refuse('history: not a history (the text is not JSON)'); }
            if (!save || save.format !== 'phaser-ae-history' || save.version !== 1 || typeof save.seed !== 'number' || !Array.isArray(save.moves)
                || !Number.isInteger(save.index) || save.index! < 0 || save.index! > save.moves.length) {
                return refuse('history: not a history (expected { format: "phaser-ae-history", version: 1, seed, moves, index })');
            }
            if (save.moves.length > limit) return refuse('history: limit reached');
            // Play the save into a fresh state before touching this run, so a bad save leaves it exactly as it was.
            const nextSeed = save.seed >>> 0, list = structuredClone(save.moves) as M[], at = save.index!;
            const trial = spec.create(nextSeed);
            for (let i = 0; i < list.length; i++) {
                if (i === at && spec.fingerprint && save.fingerprint !== undefined && spec.fingerprint(trial) !== save.fingerprint) {
                    return refuse(`history: the save does not replay to the state it was saved in, at move ${at}`);
                }
                const r = run(trial, list[i]!);
                if (!r.ok) return refuse(`history: move ${i} of the save was refused (${r.reason})`);
            }
            if (at === list.length && spec.fingerprint && save.fingerprint !== undefined && spec.fingerprint(trial) !== save.fingerprint) {
                return refuse(`history: the save does not replay to the state it was saved in, at move ${at}`);
            }
            seed = nextSeed;
            moves = list;
            checkpoints = new Map();
            // Checkpoints come back as replays pass them; the trial state is the playhead's when the save ends there.
            if (at === list.length) { state = trial; index = at; } else rebuild(at);
            changed();
            return { ok: true, result: undefined };
        },
    };
    return history;
};
