/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { HookName, HookOrder, HookPayloads, Hooks } from './hooks.js';
import type { Cancel } from './types.js';
import { orderByConstraints } from './order.js';

/** One subscriber: its ordering name and constraints, its callback, and whether it has been cancelled. */
interface Sub {
    /** The name others order against (`HookOrder.as`, else `#n`). */ name: string;
    /** Run before the subscriber of this name. */ before?: string | undefined;
    /** Run after the subscriber of this name. */ after?: string | undefined;
    /** The callback. */ fn: (p: never) => void;
    /** Set by `cancel()`; a cancelled subscriber is skipped even mid-emit. */ cancelled: boolean;
}

/** The hook bus: subscribers per hook, sorted by `orderByConstraints` once and again after any change. */
export class KernelHooks implements Hooks {
    private subs = new Map<HookName, Sub[]>();
    private sorted = new Map<HookName, Sub[]>();
    private anon = 0;

    on<K extends HookName>(hook: K, fn: (payload: HookPayloads[K]) => void, order: HookOrder = {}): Cancel {
        const list = this.subs.get(hook) ?? [];
        const sub: Sub = { name: order.as ?? `#${++this.anon}`, before: order.before, after: order.after, fn: fn as (p: never) => void, cancelled: false };
        list.push(sub);
        this.subs.set(hook, list);
        this.sorted.delete(hook);
        return {
            get cancelled() { return sub.cancelled; },
            cancel: () => { sub.cancelled = true; const i = list.indexOf(sub); if (i >= 0) list.splice(i, 1); this.sorted.delete(hook); },
        };
    }

    emit<K extends HookName>(hook: K, payload: HookPayloads[K]): void {
        let s = this.sorted.get(hook);
        if (!s) { s = orderByConstraints(this.subs.get(hook) ?? []); this.sorted.set(hook, s); }
        for (const sub of s) if (!sub.cancelled) (sub.fn as (p: HookPayloads[K]) => void)(payload);
    }

    async emitAsync<K extends HookName>(hook: K, payload: HookPayloads[K]): Promise<void> {
        let s = this.sorted.get(hook);
        if (!s) { s = orderByConstraints(this.subs.get(hook) ?? []); this.sorted.set(hook, s); }
        for (const sub of s) if (!sub.cancelled) await (sub.fn as (p: HookPayloads[K]) => void)(payload);
    }

    /** Teardown must visit every subscriber even when one resource fails to release. */
    emitSettled<K extends HookName>(hook: K, payload: HookPayloads[K]): void {
        const errors: unknown[] = [];
        let s = this.sorted.get(hook);
        if (!s) { s = orderByConstraints(this.subs.get(hook) ?? []); this.sorted.set(hook, s); }
        for (const sub of s) if (!sub.cancelled) {
            try { (sub.fn as (p: HookPayloads[K]) => void)(payload); } catch (error) { errors.push(error); }
        }
        if (errors.length) throw new AggregateError(errors, `cleanup: ${hook}`);
    }

    /** How many subscribers a hook has: for tests and a debug overlay. */
    count(hook: HookName): number { return this.subs.get(hook)?.length ?? 0; }
}
