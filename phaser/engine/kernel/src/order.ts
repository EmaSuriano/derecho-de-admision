/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
/*
 * One ordering rule for hooks, simulate and the frame graph: registration order, adjusted by before/after by name. A
 * small stable topological sort. The order is resolved lazily, so a cycle throws the next time the list is walked
 * (the next emit or frame), not when the offending entry is added.
 */
/** Anything that can be ordered by name. */
export interface Ordered {
    /** The name others constrain against. */
    name: string;
    /** Run before the item (or every item) with this name; an unknown name is ignored. */
    before?: string | ReadonlyArray<string> | undefined;
    /** Run after the item (or every item) with this name; an unknown name is ignored. */
    after?: string | ReadonlyArray<string> | undefined;
}

const list = (v: string | ReadonlyArray<string> | undefined): ReadonlyArray<string> => v === undefined ? [] : typeof v === 'string' ? [v] : v;
/** Stable topological sort: input order breaks ties. Two items with one name: constraints naming it bind the later one. Throws `order: cycle through "<name>"` on a cycle. */
export function orderByConstraints<T extends Ordered>(items: ReadonlyArray<T>): T[] {
    const byName = new Map<string, T>();
    for (const it of items) byName.set(it.name, it);
    // edges: a -> b means a runs before b
    const deps = new Map<T, Set<T>>();   // item -> set of items that must run before it
    for (const it of items) deps.set(it, new Set());
    for (const it of items) {
        for (const n of list(it.after)) { const a = byName.get(n); if (a) deps.get(it)!.add(a); }
        for (const n of list(it.before)) { const b = byName.get(n); if (b) deps.get(b)!.add(it); }
    }
    const out: T[] = [];
    const done = new Set<T>();
    const visiting = new Set<T>();
    const visit = (it: T): void => {
        if (done.has(it)) return;
        if (visiting.has(it)) throw new Error(`order: cycle through "${it.name}"`);
        visiting.add(it);
        for (const d of deps.get(it)!) visit(d);
        visiting.delete(it);
        done.add(it);
        out.push(it);
    };
    for (const it of items) visit(it);   // stable: subscription order breaks ties
    return out;
}
