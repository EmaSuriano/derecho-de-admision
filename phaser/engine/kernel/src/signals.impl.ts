/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { Overflow, Signals, TopicDecl } from './signals.js';

/** One declared topic: its rule, the records emitted for the next step, and those delivered for this one. */
interface Topic {
    /** Records held per step before `overflow` applies. */ capacity: number;
    /** The rule at capacity. */ overflow: Overflow;
    /** Emitted since the last delivery. */ pending: unknown[];
    /** Delivered at the start of this step: what `read` returns. */ current: unknown[];
    /** Records lost at capacity, all time. */ dropped: number;
}

/**
 * Emit appends to `pending`. At the start of every fixed STEP the kernel calls
 * `deliver()`: pending becomes current — readable by that step and by the
 * passes that follow — and pending clears. A frame with no step leaves current
 * untouched, so nothing is ever dropped between steps. Deterministic.
 */
export class KernelSignals implements Signals<Record<string, unknown>> {
    private topics = new Map<string, Topic>();
    constructor(private readonly dev: boolean) {}

    /** Kernel use: declare a topic, at compose. A topic declared twice throws. */
    declare(topic: string, decl: TopicDecl): void {
        if (this.topics.has(topic)) throw new Error(`signals: topic "${topic}" declared twice`);
        this.topics.set(topic, { capacity: decl.capacity, overflow: decl.overflow, pending: [], current: [], dropped: 0 });
    }
    /** Is the topic declared? */
    has(topic: string): boolean { return this.topics.has(topic); }

    emit(topic: string, record: unknown): void {
        const t = this.topics.get(topic);
        if (!t) { if (this.dev) throw new Error(`signals: undeclared topic "${topic}"`); return; }
        if (t.pending.length >= t.capacity) {
            t.dropped++;
            switch (t.overflow) {
                case 'drop-oldest': t.pending.shift(); break;
                case 'coalesce': t.pending[t.pending.length - 1] = record; return;
                case 'count-and-clamp': return;
            }
        }
        t.pending.push(record);
    }

    read(topic: string): ReadonlyArray<never> {
        const t = this.topics.get(topic);
        if (!t) { if (this.dev) throw new Error(`signals: undeclared topic "${topic}"`); return []; }
        return t.current as never[];
    }

    pressure(topic: string): { count: number; capacity: number; dropped: number } {
        const t = this.topics.get(topic);
        return t ? { count: t.current.length, capacity: t.capacity, dropped: t.dropped } : { count: 0, capacity: 0, dropped: 0 };
    }

    /** Kernel use, at the start of each fixed step: every topic's pending records become current, and pending empties. */
    deliver(): void {
        for (const t of this.topics.values()) {
            const c = t.current; t.current = t.pending; t.pending = c; t.pending.length = 0;
        }
    }
}
