/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
/**
 * Signals are step-batched data, not calls. Emitting appends a record and runs nothing. At the start of every fixed
 * step the kernel delivers what the previous step emitted, and each topic is read as an array (`signals.read(topic)`)
 * by that step's code and by the frame's passes, until the next step delivers again. Deterministic and replayable.
 *
 * A topic is declared by exactly one pack and namespaced by it (`collision.hit`). The kernel declares only the
 * universal ones below. Packs extend the typing through their `Pack<..., Topics>` type parameter, never by module
 * augmentation.
 */
import type { Handle } from './roster.js';

/** The topics the kernel itself declares (1024 records a step each, `count-and-clamp` beyond). */
export interface KernelTopics {
    /** An object was spawned; readable in the step after the one it was spawned in. */
    spawn: { handle: Handle };
    /** An object was killed; readable in the next step, the handle still reading its last values. */
    kill: { handle: Handle };
    /** An anim played its last frame: every loop of a looping one, and once for a one-shot (`hold`). */
    'anim.complete': { handle: Handle; anim: string };
    /** An anim reached a frame with a named marker. */
    'anim.marker': { handle: Handle; anim: string; marker: string };
}

/** What happens at capacity: drop the oldest record, replace the newest, or drop the new one. Every choice counts in `pressure().dropped`. */
export type Overflow = 'drop-oldest' | 'coalesce' | 'count-and-clamp';

/** A topic's per-step capacity and overflow rule. */
export interface TopicDecl {
    /** Records held per step before `overflow` applies. */
    capacity: number;
    /** The rule at capacity. */
    overflow: Overflow;
}

/** The signal bus. Emitting to or reading an undeclared topic throws in dev; in production the emit is dropped and the read is empty. */
export interface Signals<T extends object = KernelTopics> {
    /** Append a record for the next step. Nothing executes. */
    emit<K extends keyof T & string>(topic: K, record: T[K]): void;
    /** The records delivered at the start of this step (what the previous step emitted). Read it whole each step: the next delivery replaces it. */
    read<K extends keyof T & string>(topic: K): ReadonlyArray<T[K]>;
    /** A topic's current count, capacity and the records dropped at capacity so far, for a debug overlay. */
    pressure(topic: keyof T & string): { count: number; capacity: number; dropped: number };
}
