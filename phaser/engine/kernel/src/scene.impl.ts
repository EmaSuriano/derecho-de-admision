/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { SceneDef, Scenes } from './scene.js';

/**
 * The stack. `go` replaces the whole stack; `push` overlays (a pause menu); `pop` returns. The game wires the `on…`
 * callbacks, which is where scene ownership (objects, timers, steps, disposers) is enforced.
 */
export class KernelScenes implements Scenes {
    private defs = new Map<string, SceneDef>();
    /** The scene names, bottom to top. */
    stack: string[] = [];
    private transparent = new Set<string>();
    private pushes: { name: string; suspended: string[]; hidden: string[] }[] = [];
    private suspendedSet = new Set<string>();
    /** A scene beneath a push was suspended or resumed, hidden or shown. */
    onSuspend: ((scene: string, suspended: boolean, hidden: boolean) => void) | null = null;
    /** A scene became current, before its own `enter`. */
    onEnter: ((scene: string, from: string | null) => void) | null = null;
    /** A scene is leaving, after its own `exit`. */
    onExit: ((scene: string, to: string | null) => void) | null = null;
    /** After `pop`: the scene beneath is the top again, so what is spawned or scheduled from here belongs to it. */
    onResume: ((scene: string) => void) | null = null;

    register(def: SceneDef): void {
        // The last definition wins: a scene registered from another scene's `enter` is registered again each time
        // that scene runs. A scene on the stack keeps running; its next `exit` and `enter` are the new definition's.
        this.defs.set(def.name, def);
    }
    has(name: string): boolean { return this.defs.has(name); }
    /** How many scenes are registered: a game with none is ready without one. */
    get registered(): number { return this.defs.size; }
    get current(): string { return this.stack[this.stack.length - 1] ?? ''; }
    /** The scenes drawn now, bottom to top: from the top down to the first opaque one. */
    get visibleStack(): ReadonlyArray<string> {
        // from the top down, until an opaque scene
        const out: string[] = [];
        for (let i = this.stack.length - 1; i >= 0; i--) { out.unshift(this.stack[i]!); if (!this.transparent.has(this.stack[i]!)) break; }
        return out;
    }

    go(name: string): void {
        const def = this.need(name);
        const from = this.current || null;
        for (const scene of [...this.stack].reverse()) this.leave(scene, name);
        for (const s of this.suspendedSet) this.onSuspend?.(s, false, false);
        this.resetSuspension();
        this.transparent.clear();
        this.stack = [name];
        this.enter(def, from);
    }
    push(name: string, opts: { transparent?: boolean; suspend?: boolean } = {}): void {
        const def = this.need(name);
        if (this.stack.includes(name)) throw new Error(`scenes: "${name}" is already active`);
        const transparent = opts.transparent ?? true, suspend = opts.suspend ?? true;
        if (transparent) this.transparent.add(name); else this.transparent.delete(name);
        const rec = { name, suspended: [] as string[], hidden: [] as string[] };
        for (const below of this.stack) {
            const s = suspend && !this.suspendedSet.has(below), h = !transparent;
            if (s) { this.suspendedSet.add(below); rec.suspended.push(below); }
            if (h) rec.hidden.push(below);
            if (s || h) this.onSuspend?.(below, this.suspendedSet.has(below), h);
        }
        this.pushes.push(rec);
        this.stack.push(name);
        this.enter(def, this.stack[this.stack.length - 2] ?? null);
    }
    pop(): void {
        if (this.stack.length < 2) return;
        const top = this.stack.pop()!;
        this.leave(top, this.current);
        const rec = this.pushes.pop();
        if (rec) for (const below of new Set([...rec.suspended, ...rec.hidden])) {
            if (rec.suspended.includes(below)) this.suspendedSet.delete(below);
            this.onSuspend?.(below, this.suspendedSet.has(below), this.pushes.some(p => p.hidden.includes(below)));
        }
        this.onResume?.(this.current);
    }
    /** Exit every active scene, top first, during destruction. */
    clear(): void {
        const errors: unknown[] = [];
        const scenes = [...this.stack];
        for (const scene of scenes.reverse()) {
            try { this.leave(scene, null); } catch (error) { errors.push(error); }
            try { this.onSuspend?.(scene, false, false); } catch (error) { errors.push(error); }
        }
        this.stack = []; this.transparent.clear(); this.resetSuspension();
        if (errors.length) throw new AggregateError(errors, 'scenes: cleanup failed');
    }
    isSuspended(name: string): boolean { return this.suspendedSet.has(name); }
    /** `go` replaces the whole stack: nothing is suspended any more. */
    private resetSuspension(): void { this.pushes = []; this.suspendedSet.clear(); }
    private need(name: string): SceneDef {
        const d = this.defs.get(name);
        if (!d) throw new Error(`scenes: unknown scene "${name}" (registered: ${[...this.defs.keys()].join(', ')})`);
        return d;
    }
    private enter(def: SceneDef, from: string | null): void { this.onEnter?.(def.name, from); def.enter?.(); }
    private leave(name: string, to: string | null): void {
        const errors: unknown[] = [];
        try { this.defs.get(name)?.exit?.(); } catch (error) { errors.push(error); }
        try { this.onExit?.(name, to); } catch (error) { errors.push(error); }
        if (errors.length) throw new AggregateError(errors, `scenes: exit ${name} failed`);
    }
}
