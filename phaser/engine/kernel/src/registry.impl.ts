/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { Registry } from './pack.js';

/** How many `deform` definitions fit: the indices the deform column has room for above the built-in kinds. */
const MAX_DEFORMS = 256 - 16;
/** How deep `sameDefinition` looks before it calls two definitions different: a cycle is never the same. */
const MAX_DEPTH = 32;

/**
 * Is `b` the same definition as `a`, so defining it again changes nothing? Plain data is compared by value: numbers
 * (`NaN` matches `NaN`), strings, booleans, arrays element by element, typed arrays byte by byte, and plain objects
 * key by key in the order the keys were written (the order a parameter list is laid out in). Anything else (a
 * function, a class instance, a Map) is the same only as itself.
 *
 * It is what makes a `define` that runs every time a scene enters cheap: the second, identical definition is
 * recognised and nothing is rebuilt, recompiled or repainted. A definition written again with a fresh closure in it
 * is a different one, and replaces the first.
 */
export function sameDefinition(a: unknown, b: unknown): boolean { return same(a, b, 0); }

function same(a: unknown, b: unknown, depth: number): boolean {
    if (Object.is(a, b)) return true;
    if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null || depth >= MAX_DEPTH) return false;
    if (ArrayBuffer.isView(a) || ArrayBuffer.isView(b)) {
        if (!ArrayBuffer.isView(a) || !ArrayBuffer.isView(b) || a.constructor !== b.constructor || a.byteLength !== b.byteLength) return false;
        const x = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), y = new Uint8Array(b.buffer, b.byteOffset, b.byteLength);
        for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
        return true;
    }
    if (Array.isArray(a) || Array.isArray(b)) {
        if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
        for (let i = 0; i < a.length; i++) if (!same(a[i], b[i], depth + 1)) return false;
        return true;
    }
    const proto = Object.getPrototypeOf(a) as unknown;
    if ((proto !== Object.prototype && proto !== null) || Object.getPrototypeOf(b) !== proto) return false;
    const ka = Object.keys(a), kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    for (let i = 0; i < ka.length; i++) {
        const key = ka[i]!;
        if (key !== kb[i] || !same((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], depth + 1)) return false;
    }
    return true;
}

/**
 * The definitions registry (`Kernel.registry`). A name is unique per kind, and what defining it again does depends
 * on who is asking:
 *
 * - **Two packs, while they compose**, registering one name is a conflict, and it throws naming both: neither can
 *   be the one the game meant.
 * - **Otherwise the last definition wins.** Game code defining an effect in a scene's `enter` runs again when the
 *   scene does, and a pack's `define` called from it must not fail the second time. The new definition takes the
 *   old one's place in `list` (a `deform` keeps its index), and a definition `sameDefinition` matches the stored one
 *   changes nothing at all: the stored object stays, so a runtime pack that cached work for it keeps that work.
 *
 * A runtime pack that caches per definition should key that cache by the definition object (or its content), not
 * by its name, so a replaced definition is picked up.
 */
export class KernelRegistry implements Registry {
    private defs = new Map<string, Map<string, { name: string }>>();
    /** The pack that registered each definition while it composed, by kind then name. */
    private owners = new Map<string, Map<string, string>>();
    /** Kernel use: the pack whose `attach` is running, or null outside composition. */
    composing: string | null = null;

    add<T extends { name: string }>(kind: string, def: T): void {
        let m = this.defs.get(kind); if (!m) { m = new Map(); this.defs.set(kind, m); }
        let o = this.owners.get(kind); if (!o) { o = new Map(); this.owners.set(kind, o); }
        const had = m.get(def.name);
        if (had === undefined) {
            if (kind === 'deform' && m.size >= MAX_DEFORMS) throw new Error(`registry: too many deform definitions (${MAX_DEFORMS})`);
        } else {
            if (sameDefinition(had, def)) return;
            const owner = o.get(def.name);
            if (this.composing && owner && owner !== this.composing) throw new Error(`registry: ${kind} "${def.name}" is registered by both ${owner} and ${this.composing}; two packs cannot own one name (compose one of them, or rename one)`);
        }
        m.set(def.name, def);
        if (this.composing) o.set(def.name, this.composing); else o.delete(def.name);
    }
    get<T extends { name: string } = { name: string }>(kind: string, name: string): T | undefined { return this.defs.get(kind)?.get(name) as T | undefined; }
    list<T extends { name: string } = { name: string }>(kind: string): ReadonlyArray<T> { return [...(this.defs.get(kind)?.values() ?? [])] as T[]; }
}
