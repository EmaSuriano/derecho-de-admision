/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { JobSpec, WorkerPool, WorkerPoolOptions, WorkerLike } from './workers.js';

type Pending = { id: number; job: JobSpec<unknown, unknown>; resolve(value: unknown): void; reject(error: Error): void; cleanup(): void; result?: { value?: unknown; error?: Error }; slot?: Slot };
type Slot = { kind: string; worker: WorkerLike; active?: Pending };

/** The pool. Workers answer whenever they finish; `flush()`, called at each frame boundary, settles results in submission order. */
export class KernelWorkerPool implements WorkerPool {
    private slots: Slot[] = [];
    private pending: Pending[] = [];
    private sequence = 0;
    private disposed = false;
    constructor(private options: WorkerPoolOptions = {}) {
        if (!Number.isInteger(options.size ?? 2) || (options.size ?? 2) < 1) throw new Error('workers: size must be a positive integer');
        if (!Number.isInteger(options.maxQueued ?? 64) || (options.maxQueued ?? 64) < 0) throw new Error('workers: maxQueued must be nonnegative');
    }
    get size(): number { return this.slots.length; }
    get queued(): number { return this.pending.filter(p => !p.slot && !p.result).length; }
    has(kind: string): boolean { return !!this.options.entries?.[kind]; }
    run<In, Out>(job: JobSpec<In, Out>): Promise<Out> {
        if (this.disposed) return Promise.reject(new Error('workers: pool is destroyed'));
        if (!this.has(job.kind)) return Promise.reject(new Error(`workers: no composed entry for "${job.kind}"`));
        if (job.signal?.aborted) return Promise.reject(new Error('workers: job aborted'));
        if (this.pending.length >= (this.options.maxQueued ?? 64) + (this.options.size ?? 2)) return Promise.reject(new Error('workers: queue is full'));
        return new Promise<Out>((resolve, reject) => {
            const p: Pending = { id: ++this.sequence, job, resolve: value => resolve(value as Out), reject, cleanup: () => {} };
            const abort = () => {
                if (p.result) return;
                p.result = { error: new Error('workers: job aborted') };
                if (p.slot) this.retire(p.slot);
                this.pump();
            };
            job.signal?.addEventListener('abort', abort, { once: true });
            p.cleanup = () => job.signal?.removeEventListener('abort', abort);
            this.pending.push(p); this.pump();
        });
    }
    private retire(slot: Slot): void {
        this.slots = this.slots.filter(s => s !== slot);
        delete slot.active;
        slot.worker.onmessage = null; slot.worker.onerror = null;
        slot.worker.terminate();
    }
    private pump(): void {
        if (this.disposed) return;
        for (const p of this.pending) {
            if (p.slot || p.result) continue;
            let slot = this.slots.find(s => !s.active && s.kind === p.job.kind);
            if (!slot && this.slots.length >= (this.options.size ?? 2)) {
                const idle = this.slots.find(s => !s.active); if (idle) this.retire(idle); else break;
            }
            if (!slot) {
                try {
                    const url = this.options.entries![p.job.kind]!;
                    const worker = this.options.create ? this.options.create(url) : new Worker(url, { type: 'module' });
                    slot = { kind: p.job.kind, worker }; const s = slot;
                    worker.onmessage = event => {
                        if (this.disposed || !this.slots.includes(s)) return;
                        const active = s.active;
                        const data = event.data as { id: number; value?: unknown; error?: string };
                        if (!active || !data || typeof data !== 'object' || data.id !== active.id) return;
                        active.result = data.error === undefined ? { value: data.value } : { error: new Error(data.error) };
                        delete s.active; this.pump();
                    };
                    worker.onerror = event => {
                        if (this.disposed || !this.slots.includes(s)) return;
                        if (s.active) s.active.result = { error: new Error(`workers: ${event.message || 'worker failed'}`) };
                        this.retire(s); this.pump();
                    };
                    this.slots.push(slot);
                } catch (error) { p.result = { error: error instanceof Error ? error : new Error(String(error)) }; continue; }
            }
            p.slot = slot; slot.active = p;
            try { slot.worker.postMessage({ id: p.id, kind: p.job.kind, input: p.job.input }, [...(p.job.transfer ?? [])]); }
            catch (error) { p.result = { error: error instanceof Error ? error : new Error(String(error)) }; delete slot.active; }
        }
    }
    /** Kernel use, at the start of each frame: settle every finished job at the head of the queue, in submission order, and start waiting jobs. */
    flush(): void {
        while (this.pending[0]?.result) {
            const p = this.pending.shift()!; p.cleanup();
            if (p.result!.error) p.reject(p.result!.error); else p.resolve(p.result!.value);
        }
        this.pump();
    }
    /** Terminate every thread and reject every pending job. The game calls it on destroy; the pool refuses jobs after. */
    destroy(): void {
        if (this.disposed) return; this.disposed = true;
        for (const slot of [...this.slots]) this.retire(slot);
        for (const p of this.pending) { p.cleanup(); p.reject(new Error('workers: pool destroyed')); }
        this.pending = [];
    }
}
