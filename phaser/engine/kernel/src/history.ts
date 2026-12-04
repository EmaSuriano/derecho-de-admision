/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
/**
 * Undo, redo, seek and replay for deterministic rules. The state after a run of moves is a function of the seed and
 * the moves, so a history records only those: undo plays the run again one move shorter (from the nearest checkpoint,
 * when the rules are slow to replay), a save is a seed and a list of moves, and a replay is the same thing played back.
 *
 * One history per rule set, made with `createHistory(spec)` from `@phaser-ae/kernel`. It holds no clock, randomness
 * or game of its own, so a pack's pure rules, a test and a worker can all use it.
 */

/** A move the rules refused. Nothing is recorded, and the rules must leave the state exactly as it was. */
export interface Refusal {
    /** Always false. */
    readonly ok: false;
    /** Why, in words a player could be shown. */
    readonly reason: string;
}

/** What a history reports for a move: accepted with whatever the rules returned, or refused. */
export type Applied<R> = { readonly ok: true; readonly result: R } | Refusal;

/** How to build a run of play from nothing and push it forward one move. */
export interface HistorySpec<S, M, R = unknown> {
    /**
     * A fresh state from a seed. It must be pure in the seed: the same seed gives the same state every time, or undo
     * lands somewhere the player has never been. Use `createRng(seed)` for any chance inside it.
     */
    create(seed: number): S;
    /**
     * Apply one move to `state`, in place. Return anything to accept it: the value comes back from `apply` and `redo`
     * (a presenter animates from it). Return a {@link Refusal}, `{ ok: false, reason }`, to refuse it, and leave the
     * state unchanged. An exception is a refusal too, with its message as the reason.
     */
    apply(state: S, move: M): R | Refusal;
    /** The seed to start from. Default 0. Take it from `game.rng` (`game.rng.int(0, 0xffffffff)`) so a game replays. */
    seed?: number;
    /**
     * Keep a copy of the state every this many moves, so undo and seek replay from the nearest copy instead of from the
     * start. Default 0: never, which suits rules that replay in microseconds. Copies are made with `clone`.
     */
    checkpointEvery?: number;
    /** Copy a state, for checkpoints. Default `structuredClone`, which cannot copy functions or class methods. */
    clone?(state: S): S;
    /**
     * The most moves to record. Past it a move is refused (`history: limit reached`) rather than an old one dropped,
     * because dropping one would leave undo unable to rebuild the state. Default unlimited.
     */
    limit?: number;
    /**
     * Fold a move into the one before it, so they undo as one: return the combined move, or undefined to record them
     * apart. Asked only after the new move was accepted, and only when it would be recorded straight after `previous`.
     * The classic use is time: two `{ kind: 'advance', seconds }` moves in a row become one, provided the rules step a
     * fixed timestep so that advancing a then b lands where advancing a + b does.
     */
    merge?(previous: M, next: M): M | undefined;
    /**
     * A short fingerprint of a state, such as a hash of its JSON. When given, a save carries the fingerprint of the
     * state it ends in, and `restore` refuses a save whose replay ends anywhere else: a check that the rules really are
     * deterministic and the save was not edited.
     */
    fingerprint?(state: S): string;
    /** Called after anything changes the state or the moves: an apply, undo, redo, seek, reset or restore. */
    onChange?(history: History<S, M, R>): void;
}

/** A history as a save: plain JSON, safe to store, share or put in a bug report. */
export interface HistorySave<M> {
    /** Always 'phaser-ae-history'. */
    readonly format: 'phaser-ae-history';
    /** Always 1. */
    readonly version: 1;
    /** The seed the run started from. */
    readonly seed: number;
    /** Every recorded move, oldest first, including any a redo would reach. */
    readonly moves: ReadonlyArray<M>;
    /** How many of `moves` were applied: where the playhead was. */
    readonly index: number;
    /** The state's fingerprint at `index`, when the spec has `fingerprint`. */
    readonly fingerprint?: string;
}

/** A run of play that can be wound back and forth, saved and restored. */
export interface History<S, M, R = unknown> {
    /** The state as it now stands, after `index` moves. The live object: read it, and change it only through `apply`. */
    readonly state: S;
    /** The seed this run started from. */
    readonly seed: number;
    /** The moves recorded, oldest first. Includes any ahead of `index` that a redo would reach. */
    readonly moves: ReadonlyArray<M>;
    /** How many moves of `moves` have been applied: the playhead. */
    readonly index: number;
    /** Is there anything to undo? */
    readonly canUndo: boolean;
    /** Is there anything to redo? */
    readonly canRedo: boolean;
    /**
     * Apply a move and record it. Anything undone and not yet redone is discarded first, because play has branched. A
     * refused move changes nothing and is not recorded.
     */
    apply(move: M): Applied<R>;
    /** Wind back one move. False when there was nothing to undo. */
    undo(): boolean;
    /** Wind forward one undone move and report what the rules returned. Refused when there is nothing to redo. */
    redo(): Applied<R>;
    /** Wind to exactly `index` moves played, forwards or backwards. Clamped to the recorded range. */
    seek(index: number): void;
    /** Start again on a fresh state, from a new seed or the same one, with no moves. */
    reset(seed?: number): void;
    /** The run as a save. See {@link HistorySave}. */
    snapshot(): HistorySave<M>;
    /**
     * Replace this run with a save, or its JSON text. The save is replayed into a fresh state first and checked; if it
     * is not a history, a move is refused, or the fingerprint differs, this run is left exactly as it was.
     */
    restore(save: HistorySave<M> | string): Applied<void>;
}

/** Make a history over deterministic rules. See {@link HistorySpec}. */
export type CreateHistory = <S, M, R = unknown>(spec: HistorySpec<S, M, R>) => History<S, M, R>;
