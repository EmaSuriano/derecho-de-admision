/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
/*
 * The worker pool and its job protocol. A pack names its jobs in pack.json `workers` (`{ "solve": "src/solve.ts" }`),
 * and each job module default-exports `run(input)`, returning the result or a promise of it. The bakery bundles only
 * the composed packs' jobs, each wrapped so the worker answers `{ id, value }` or `{ id, error }`, and passes their
 * URLs to `createGame` as `workers.entries`, keyed `<packId>/<job>`. Game code never touches a Worker: a pack hides
 * its threads behind an async API of its own.
 */

/** One job to run on a worker thread. */
export interface JobSpec<In, Out> {
    /** `<packId>/<jobName>` — resolved to the pack's bundled worker module. */
    readonly kind: string;
    /** The job's input, structured-cloned to the worker. */
    readonly input: In;
    /** Buffers to move rather than copy; they are unusable on this side afterwards. */
    readonly transfer?: ReadonlyArray<Transferable>;
    /** Cancels queued or running work; the promise rejects. Cancelling a running job terminates its worker. */
    readonly signal?: AbortSignal;
    /** Type carrier only, never set: the result type `Out`. */
    readonly __out?: Out;
}

/**
 * The pool. Threads are made lazily, one job kind per thread, up to `size`; an idle thread of another kind is retired
 * to make room. Results settle in submission order at frame boundaries, so a later job never overtakes an earlier one.
 */
export interface WorkerPool {
    /**
     * Run a job. Resolves with the worker's result at a frame boundary, so results merge deterministically; the game must
     * be running for it to settle. Rejects for an unknown kind, a full queue, an abort, a worker error, or a destroyed pool.
     */
    run<In, Out>(job: JobSpec<In, Out>): Promise<Out>;
    /** Does the pool have an entry for this job kind (is its pack composed with that job)? */
    has(kind: string): boolean;
    /** Threads alive now. */
    readonly size: number;
    /** Jobs waiting for a thread. */
    readonly queued: number;
}

/** The transport a pool thread needs: a module `Worker` in a browser, or a stand-in a test supplies through `create`. */
export interface WorkerLike {
    /** Response messages from the module worker. */
    onmessage: ((event: MessageEvent<unknown>) => void) | null;
    /** Fatal worker errors; the pool fails the running job and retires the thread. */
    onerror: ((event: ErrorEvent) => void) | null;
    /** Send a structured-cloned job and transfer ownership of listed buffers. */
    postMessage(message: unknown, transfer: Transferable[]): void;
    /** Immediately stop this thread. */
    terminate(): void;
}
/** The pool's configuration, from the bake; game code calls the composed pack's async API instead. */
export interface WorkerPoolOptions {
    /** Composed job kinds mapped to their bundled module URLs. */
    entries?: Readonly<Record<string, string | URL>>;
    /** Most threads at once. Default 2. */
    size?: number;
    /** Most jobs waiting for a thread, beyond those running. Default 64; one more is rejected. */
    maxQueued?: number;
    /** Make a thread for a module URL. Default: `new Worker(url, { type: 'module' })`. */
    create?: (url: string | URL) => WorkerLike;
}
