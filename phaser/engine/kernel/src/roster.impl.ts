/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { Aggregate } from './render.js';
import { BLEND_MODES, DEFORM_CUSTOM_BASE, DEFORM_KINDS, type BlendMode, type ColumnView, type DeformKind, type DeformState, type Handle, type Roster, type SpawnSpec } from './roster.js';
import type { PackId, ColumnArray, ColumnType, Columns, Id, LayerName, Transform } from './types.js';
import { packColor, unpackColor } from './color.js';
import { wrapDelta, wrapPos, type Wrap } from './wrap.js';

const F_ALIVE = 1, F_VISIBLE = 2, F_FROZEN = 4, F_HIDDEN = 8;
/** Its size is its picture's: set at spawn when no size was given, cleared by any write of width or height. */
const F_AUTOSIZE = 16;

/** One pack's columns: what it declared and the arrays behind them. */
interface PackColumns {
    /** The handle key they appear under (`h.physics`). */ key: string;
    /** The pack that declared them. */ pack: PackId;
    /** Column name → storage type. */ decl: Columns;
    /** Column name → its typed array, indexed by slot. Replaced when the roster grows. */ arrays: Record<string, ColumnArray>;
    /** Values for a column a spawn does not set (else 0). */ defaults: Record<string, number>;
    /** Functions on the sub-handle, called with the handle first. */ methods: Record<string, (h: KernelHandle, ...args: never[]) => unknown>;
}

const blendIndex = (b: BlendMode): number => { const i = BLEND_MODES.indexOf(b); if (i < 0) throw new Error(`roster: unknown blend "${String(b)}" (${BLEND_MODES.join(', ')})`); return i; };
const deformIndex = (r: KernelRoster, d: DeformKind): number => { const i = DEFORM_KINDS.indexOf(d); if (i >= 0) return i; const c = r.resolveDeform(d); if (c === undefined) throw new Error(`roster: unknown deform "${String(d)}" (built in: ${DEFORM_KINDS.join(', ')}${r.customDeforms().length ? '; composed: ' + r.customDeforms().join(', ') : ''} — a custom kind needs its deform-${String(d)} pack composed)`); return c; };
const deformName = (r: KernelRoster, i: number): DeformKind => i < DEFORM_KINDS.length ? DEFORM_KINDS[i]! : r.customDeforms()[i - DEFORM_CUSTOM_BASE] ?? 'none';

/**
 * The roster's storage: structure-of-arrays, one typed array per column indexed by slot, grown by doubling. The
 * `p…` columns hold the previous step's transform, rolled by one copy per column per step. Pack columns live beside
 * the kernel's own. Slots are free-listed and reused; ids and handles never are. Worlds read the columns directly
 * (`@phaser-ae/kernel/internal`); everything else goes through handles and queries.
 */
export class KernelRoster implements Roster {
    /** The pictures, as the game's assets know them: what `texture`, `setTexture` and picture-sized sprites read. Set by the game. */
    art: { size(frame: number): { w: number; h: number } | null; first(key: string): number; keyOf(frame: number): string | null } | null = null;
    /** What `handle.play(name)` calls. Set by the game, which owns animations. */
    onPlay: ((h: Handle, name: string) => void) | null = null;
    // The kernel's columns, one typed array each, indexed by slot. Each is REPLACED when the roster grows: read the
    // array afresh rather than keeping it. The handle's properties of the same names document their meaning.
    /** Centre x. */ x!: Float32Array;
    /** Centre y. */ y!: Float32Array;
    /** z (3D). */ z!: Float32Array;
    /** Rotation; the yaw in 3D. */ rot!: Float32Array;
    /** Scale x. */ sx!: Float32Array;
    /** Scale y. */ sy!: Float32Array;
    // the rest of the 3D pose: yaw is `rot`, so a 2D object needs none of these, and 2D worlds leave them at 0/0/1
    /** Pitch (3D). */ pitch!: Float32Array;
    /** Roll (3D). */ roll!: Float32Array;
    /** Scale z (3D). */ sz!: Float32Array;
    /** Width before scale. */ width!: Float32Array;
    /** Height before scale. */ height!: Float32Array;
    // the previous step's transform, for interpolation: `rollPrev` copies the columns above into these
    /** Previous x. */ px!: Float32Array;
    /** Previous y. */ py!: Float32Array;
    /** Previous z. */ pz!: Float32Array;
    /** Previous rotation. */ prot!: Float32Array;
    /** Previous scale x. */ psx!: Float32Array;
    /** Previous scale y. */ psy!: Float32Array;
    /** Previous pitch. */ ppitch!: Float32Array;
    /** Previous roll. */ proll!: Float32Array;
    /** Previous scale z. */ psz!: Float32Array;
    /** Draw depth: layer × LAYER_SPAN + the world's rule. Float64, so a small z survives at high layer indices. */ depth!: Float64Array;
    /** Global frame index. */ frame!: Uint32Array;
    /** Packed rgba8 tint. */ tint!: Uint32Array;
    /** Alive, visible, frozen, hidden and picture-sized bits. */ flags!: Uint8Array;
    /** Global layer index. */ layer!: Uint16Array;
    /** The owning scene's index (0: spawned before any scene). */ scene!: Uint16Array;
    /** Opacity. */ alpha!: Float32Array;
    /** Blend mode index into BLEND_MODES. */ blend!: Uint8Array;
    /** Texture repeats across the width. */ repeatX!: Float32Array;
    /** Texture repeats across the height. */ repeatY!: Float32Array;
    /** UV scroll x. */ scrollX!: Float32Array;
    /** UV scroll y. */ scrollY!: Float32Array;
    /** Deform kind index. */ deformKind!: Uint8Array;
    /** Deform amount. */ deformAmount!: Float32Array;
    /** Deform speed. */ deformSpeed!: Float32Array;
    /** Deform phase. */ deformPhase!: Float32Array;
    /** Drawer id; 0 for the backend's sprite pass. */ drawBy!: Uint8Array;
    /** Monotonic birth order, independent of recycled storage slots. */
    spawnOrder!: Float64Array;
    private nextSpawnOrder = 0;
    /** Custom deform kinds: name → index from DEFORM_CUSTOM_BASE. The game wires these to the registry. */
    resolveDeform: (name: string) => number | undefined = () => undefined;
    /** The registered custom deform names, in index order from DEFORM_CUSTOM_BASE. */
    customDeforms: () => ReadonlyArray<string> = () => [];
    /** The scene new spawns belong to. The kernel sets it on scene enter. */
    currentScene = 0;

    private capacity = 0;
    private free: number[] = [];
    private top = 0;                       // slots [0, top) have ever been used
    private handles: (KernelHandle | null)[] = [];   // by slot
    private byIdMap = new Map<string, KernelHandle>();
    private idCounters = new Map<string, number>();
    private byPrefix = new Map<string, Set<KernelHandle>>();
    private tagIndex = new Map<string, Set<KernelHandle>>();
    private packCols = new Map<string, PackColumns>();   // by key
    private layerNames: LayerName[] = [];
    private pendingSpawn: KernelHandle[] = [];
    private pendingKill: KernelHandle[] = [];
    private hash = new Map<number, KernelHandle[]>();
    private hashDirty = true;
    /** Per-slot stamp for `near`, so an object in several of a query's cells is yielded once. */
    private nearSeen!: Uint32Array;
    /** The current `near` query's generation; bumped per call, so no clearing is needed. */
    private nearGen = 0;
    private cell = 64;
    /** Live objects, suspended scenes' included. */
    count = 0;
    /** Set by a wrapping world. Queries then see across the seam. */
    wrap: Wrap | null = null;

    constructor(readonly dev: boolean, initial = 256) { this.grow(initial); }

    /** World use, after every fixed step in a wrapping world: bring x/y into range and shift prev by the same amount, so interpolation never sweeps. */
    wrapAll(): void {
        const W = this.wrap; if (!W) return;
        for (let s = 0; s < this.top; s++) {
            if (!(this.flags[s]! & F_ALIVE)) continue;
            const nx = wrapPos(this.x[s]!, W.w), ny = wrapPos(this.y[s]!, W.h);
            if (nx !== this.x[s]) { this.px[s]! += nx - this.x[s]!; this.x[s] = nx; }
            if (ny !== this.y[s]) { this.py[s]! += ny - this.y[s]!; this.y[s] = ny; }
        }
    }
    /** The query centres to try: the point itself, plus its images across any seam the query box crosses. */
    private images(x: number, y: number, hw: number, hh: number): [number, number][] {
        const W = this.wrap; if (!W) return [[x, y]];
        const xs = [x]; const ys = [y];
        if (x - hw < 0) xs.push(x + W.w); if (x + hw > W.w) xs.push(x - W.w);
        if (y - hh < 0) ys.push(y + W.h); if (y + hh > W.h) ys.push(y - W.h);
        const out: [number, number][] = []; for (const ix of xs) for (const iy of ys) out.push([ix, iy]); return out;
    }

    // ---- columns -----------------------------------------------------------
    /** Kernel use, at compose: allocate a pack's columns under `key`. A key declared twice throws. */
    declareColumns(pack: PackId, key: string, decl: Columns, defaults: Record<string, number> = {}, methods: Record<string, (h: KernelHandle, ...args: never[]) => unknown> = {}): void {
        if (this.packCols.has(key)) throw new Error(`roster: pack key "${key}" declared twice`);
        const arrays: Record<string, ColumnArray> = {};
        for (const [name, type] of Object.entries(decl)) arrays[name] = alloc(type, this.capacity);
        this.packCols.set(key, { key, pack, decl, arrays, defaults, methods });
    }
    columns<C extends Columns>(packOrKey: PackId): ColumnView<C> {
        const bc = [...this.packCols.values()].find(b => b.pack === packOrKey || b.key === packOrKey);
        if (!bc) throw new Error(`roster: no columns for "${packOrKey}"`);
        const slots = new Uint32Array(this.count);
        let n = 0;
        for (let s = 0; s < this.top; s++) if ((this.flags[s]! & (F_ALIVE | F_FROZEN)) === F_ALIVE) slots[n++] = s;
        return { count: n, slots: slots.subarray(0, n), cols: bc.arrays as ColumnView<C>['cols'] };
    }
    /** Kernel use: the global layer names, every world's in composed order. */
    declareLayers(names: ReadonlyArray<LayerName>): void { this.layerNames = [...names]; }
    /** A layer's global index. An unknown name throws in dev and is layer 0 otherwise. */
    layerIndex(name: LayerName): number {
        const i = this.layerNames.indexOf(name);
        if (i < 0) { if (this.dev) throw new Error(`roster: unknown layer "${name}" — the world declares ${JSON.stringify(this.layerNames)}`); return 0; }
        return i;
    }
    /** A global layer index's name; '' for none. */
    layerName(i: number): LayerName { return this.layerNames[i] ?? ''; }
    /** Every global layer name, in index order. */
    get layers(): ReadonlyArray<LayerName> { return this.layerNames; }

    private grow(to: number): void {
        const re = <T extends ColumnArray>(old: T | undefined, make: (n: number) => T): T => { const a = make(to); if (old) a.set(old as never); return a; };
        const f = (o?: Float32Array) => re(o, n => new Float32Array(n));
        this.x = f(this.x); this.y = f(this.y); this.z = f(this.z); this.rot = f(this.rot); this.sx = f(this.sx); this.sy = f(this.sy);
        this.pitch = f(this.pitch); this.roll = f(this.roll); this.sz = f(this.sz);
        this.width = f(this.width); this.height = f(this.height);
        this.px = f(this.px); this.py = f(this.py); this.pz = f(this.pz); this.prot = f(this.prot); this.psx = f(this.psx); this.psy = f(this.psy);
        this.ppitch = f(this.ppitch); this.proll = f(this.proll); this.psz = f(this.psz);
        this.depth = re(this.depth, n => new Float64Array(n));   // Float64: depth folds layer*1e6 + z, and Float32 loses sub-integer z at high layer indices (a z 0.05 vanishes on layer 2)
        this.frame = re(this.frame, n => new Uint32Array(n)); this.tint = re(this.tint, n => new Uint32Array(n));
        this.alpha = f(this.alpha); this.blend = re(this.blend, n => new Uint8Array(n)); this.repeatX = f(this.repeatX); this.repeatY = f(this.repeatY); this.scrollX = f(this.scrollX); this.scrollY = f(this.scrollY);
        this.deformKind = re(this.deformKind, n => new Uint8Array(n)); this.deformAmount = f(this.deformAmount); this.deformSpeed = f(this.deformSpeed); this.deformPhase = f(this.deformPhase);
        this.drawBy = re(this.drawBy, n => new Uint8Array(n));
        this.spawnOrder = re(this.spawnOrder, n => new Float64Array(n));
        this.nearSeen = re(this.nearSeen, n => new Uint32Array(n));
        this.flags = re(this.flags, n => new Uint8Array(n)); this.layer = re(this.layer, n => new Uint16Array(n)); this.scene = re(this.scene, n => new Uint16Array(n));
        for (const bc of this.packCols.values()) for (const [name, type] of Object.entries(bc.decl)) bc.arrays[name] = re(bc.arrays[name], n => alloc(type, n));
        this.capacity = to;
        this.handles.length = to;
    }

    // ---- spawn / kill --------------------------------------------------------
    /** slot → aggregate. Read by Gather2d. */
    readonly aggregates = new Map<number, Aggregate>();
    aggregate(h: Handle, a: Aggregate | null): void { const slot = (h as KernelHandle).slotOrNeg1(); if (slot < 0) return; if (a) this.aggregates.set(slot, a); else this.aggregates.delete(slot); }
    spawn(spec: SpawnSpec): Handle {
        let slot: number;
        if (this.free.length) slot = this.free.pop()!;
        else { if (this.top >= this.capacity) this.grow(this.capacity * 2); slot = this.top++; }
        const n = (this.idCounters.get(spec.id) ?? 0) + 1;
        this.idCounters.set(spec.id, n);
        const id = `${spec.id}-${n}` as Id;
        const h = new KernelHandle(this, id, (spec['owner'] as PackId | undefined) ?? 'game', slot);
        h.prefix = spec.id;
        if (spec.data) h.data = { ...spec.data };
        this.handles[slot] = h;
        this.spawnOrder[slot] = ++this.nextSpawnOrder;
        this.byIdMap.set(id, h);
        let pre = this.byPrefix.get(spec.id); if (!pre) { pre = new Set(); this.byPrefix.set(spec.id, pre); } pre.add(h);
        this.count++;
        this.flags[slot] = F_ALIVE | (spec.visible === false ? 0 : F_VISIBLE);
        this.x[slot] = spec.x ?? 0; this.y[slot] = spec.y ?? 0; this.z[slot] = spec.z ?? 0;
        this.rot[slot] = spec.rot ?? spec.yaw ?? 0; this.sx[slot] = spec.sx ?? 1; this.sy[slot] = spec.sy ?? 1;
        this.pitch[slot] = spec.pitch ?? 0; this.roll[slot] = spec.roll ?? 0; this.sz[slot] = spec.sz ?? 1;
        this.width[slot] = spec.width ?? 32; this.height[slot] = spec.height ?? 32;
        this.frame[slot] = spec.frame ?? 0; this.tint[slot] = packColor(spec.tint ?? spec.color ?? '#ffffff');
        this.alpha[slot] = spec.alpha ?? 1; this.blend[slot] = blendIndex(spec.blend ?? 'normal');
        const rep = spec.uvRepeat; this.repeatX[slot] = typeof rep === 'number' ? rep : rep?.x ?? 1; this.repeatY[slot] = typeof rep === 'number' ? rep : rep?.y ?? 1; this.scrollX[slot] = spec.uvScroll?.x ?? 0; this.scrollY[slot] = spec.uvScroll?.y ?? 0;
        this.deformKind[slot] = deformIndex(this, spec.deform?.kind ?? 'none'); this.deformAmount[slot] = spec.deform?.amount ?? 8; this.drawBy[slot] = 0; this.deformSpeed[slot] = spec.deform?.speed ?? 1; this.deformPhase[slot] = spec.deform?.phase ?? 0;
        this.layer[slot] = spec.layer ? this.layerIndex(spec.layer) : 0;
        this.scene[slot] = this.currentScene;
        this.depth[slot] = 0;
        this.rollOne(slot);
        for (const t of spec.tags ?? []) this.addTag(h, t);
        for (const bc of this.packCols.values()) {
            const data = spec[bc.key] as Record<string, number> | undefined;
            for (const name of Object.keys(bc.decl)) {
                const v = data?.[name] ?? bc.defaults[name] ?? 0;
                const type = bc.decl[name];
                bc.arrays[name]![slot] = typeof v === 'string' ? (type === 'rgba8' ? packColor(v) : (bc.defaults[name] ?? 0)) : typeof v === 'number' ? v : (bc.defaults[name] ?? 0);
            }
            if (data !== undefined) h.packKeys.add(bc.key);
        }
        this.hashDirty = true;
        this.pendingSpawn.push(h);
        return h;
    }

    kill(h: Handle): void {
        const k = h as KernelHandle;
        if (!k.isLive) { if (this.dev) throw new Error(`roster: kill on dead handle ${k.id}`); return; }
        this.aggregates.delete(k.slotOrNeg1());
        k.snapshotAndDetach();
        const slot = k.slotOrNeg1();
        this.flags[k.lastSlot] = 0;
        this.handles[k.lastSlot] = null;
        this.free.push(k.lastSlot);
        this.byIdMap.delete(k.id);
        this.byPrefix.get(k.prefix)?.delete(k);
        for (const t of k.tags) this.tagIndex.get(t)?.delete(k);
        this.count--;
        this.hashDirty = true;
        this.pendingKill.push(k);
        void slot;
    }
    /** Kernel use, at the end of each step: the objects spawned since the last call, for the `spawn` signal and hook. */
    drainSpawned(): KernelHandle[] { const p = this.pendingSpawn; this.pendingSpawn = []; return p; }
    /** Kernel use, at the end of each step: the objects killed since the last call, for the `kill` signal and hook. */
    drainKilled(): KernelHandle[] { const p = this.pendingKill; this.pendingKill = []; return p; }
    /** Kill every live object, on destroy. */
    killAll(): void { for (let s = 0; s < this.top; s++) { const h = this.handles[s]; if (h) this.kill(h); } }

    // ---- queries -------------------------------------------------------------
    /** Kernel use: freeze (out of every query) and/or hide a scene's objects while it is beneath a push; both clear when it resumes. */
    setSceneState(scene: number, frozen: boolean, hidden: boolean): void {
        for (let s = 0; s < this.top; s++) {
            if (!(this.flags[s]! & F_ALIVE) || this.scene[s] !== scene) continue;
            if (frozen) this.flags[s]! |= F_FROZEN; else this.flags[s]! &= ~F_FROZEN;
            if (hidden) this.flags[s]! |= F_HIDDEN; else this.flags[s]! &= ~F_HIDDEN;
        }
        this.hashDirty = true;
    }
    /** Is the object in this slot frozen (its scene suspended)? */
    isFrozen(slot: number): boolean { return (this.flags[slot]! & F_FROZEN) !== 0; }
    /** Kernel use: kill everything a scene spawned, when it exits. Scene 0 (spawned before any scene) persists. */
    killScene(scene: number): void { if (scene === 0) return; for (let s = 0; s < this.top; s++) { const h = this.handles[s]; if (h && this.scene[s] === scene) this.kill(h); } }
    bySlot(slot: number): Handle | undefined { return this.handles[slot] ?? undefined; }
    /** An exact id, or a bare prefix (`'player'`) when exactly one live object carries it. Two is an error in dev: say which. */
    byId(id: string): Handle | undefined {
        const exact = this.byIdMap.get(id); if (exact) return exact;
        const pre = this.byPrefix.get(id); if (!pre || pre.size === 0) return undefined;
        if (pre.size > 1 && this.dev) throw new Error(`roster.byId('${id}'): ${pre.size} live objects share that prefix — use the full id (${[...pre].slice(0, 3).map(h => h.id).join(', ')}…) or a tag`);
        for (const h of pre) return h;
        return undefined;
    }
    *tagged(tag: string): Iterable<Handle> { const set = this.tagIndex.get(tag); if (!set) return; for (const h of set) { const s = h.slotOrNeg1(); if (s >= 0 && !(this.flags[s]! & F_FROZEN)) yield h; } }
    *all(): Iterable<Handle> { for (const h of this.byIdMap.values()) { const s = h.slotOrNeg1(); if (s >= 0 && !(this.flags[s]! & F_FROZEN)) yield h; } }
    *near(x: number, y: number, r: number): Iterable<Handle> {
        this.rebuildHash();
        const c = this.cell, r2 = r * r;
        // AN OBJECT IS IN EVERY CELL IT COVERS, so a big neighbour sits in several of the cells a query
        // touches and would be yielded once per cell. A stamped generation dedupes it without allocating a
        // Set per query — and it matters: a rule that fired four times for one wall scored four times.
        const gen = ++this.nearGen;
        const stamp = this.nearSeen;
        for (const [qx, qy] of this.images(x, y, r, r)) {
        const x0 = Math.floor((qx - r) / c), x1 = Math.floor((qx + r) / c), y0 = Math.floor((qy - r) / c), y1 = Math.floor((qy + r) / c);
        for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
            const bucket = this.hash.get(cellKey(cx, cy));
            if (!bucket) continue;
            for (const h of bucket) {
                const s = h.slotOrNeg1(); if (s < 0 || (this.flags[s]! & F_FROZEN)) continue;
                if (stamp[s] === gen) continue;
                const dx = this.x[s]! - qx, dy = this.y[s]! - qy;
                // a box's reach is its half-DIAGONAL: the corner is the furthest point from its centre
                const reach = Math.hypot(this.width[s]! * this.sx[s]!, this.height[s]! * this.sy[s]!) * 0.5;
                const rr = r + reach;
                if (dx * dx + dy * dy <= rr * rr || dx * dx + dy * dy <= r2) { stamp[s] = gen; yield h; }
            }
        }
        }
    }
    *inRect(x: number, y: number, w: number, h: number): Iterable<Handle> {
        this.rebuildHash();
        const c = this.cell;
        const seen = new Set<KernelHandle>();
        for (const [qx, qy] of this.images(x + w / 2, y + h / 2, w / 2, h / 2)) {
        const rx = qx - w / 2, ry = qy - h / 2;
        const x0 = Math.floor(rx / c), x1 = Math.floor((rx + w) / c), y0 = Math.floor(ry / c), y1 = Math.floor((ry + h) / c);
        for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
            const bucket = this.hash.get(cellKey(cx, cy));
            if (!bucket) continue;
            for (const hh of bucket) {
                if (seen.has(hh)) continue;
                const s = hh.slotOrNeg1(); if (s < 0 || (this.flags[s]! & F_FROZEN)) continue;
                const hw = this.width[s]! * Math.abs(this.sx[s]!) * 0.5, hh2 = this.height[s]! * Math.abs(this.sy[s]!) * 0.5;
                if (this.x[s]! + hw >= rx && this.x[s]! - hw <= rx + w && this.y[s]! + hh2 >= ry && this.y[s]! - hh2 <= ry + h) { seen.add(hh); yield hh; }
            }
        }
        }
    }
    at(x: number, y: number, accept?: (h: Handle) => boolean): Handle | undefined {
        let best: KernelHandle | undefined, bestDepth = -Infinity, bestOrder = -Infinity;
        for (const h of this.inRect(x, y, 0, 0) as Iterable<KernelHandle>) {
            const s = h.slotOrNeg1();
            if (!(this.flags[s]! & F_VISIBLE)) continue;
            if (accept && !accept(h)) continue;
            if (this.depth[s]! > bestDepth || (this.depth[s] === bestDepth && this.spawnOrder[s]! > bestOrder)) { bestDepth = this.depth[s]!; bestOrder = this.spawnOrder[s]!; best = h; }
        }
        return best;
    }

    private rebuildHash(): void {
        if (!this.hashDirty) return;
        this.hash.clear();
        const c = this.cell;
        for (let s = 0; s < this.top; s++) {
            if (!(this.flags[s]! & F_ALIVE)) continue;
            const h = this.handles[s]!;
            const hw = this.width[s]! * Math.abs(this.sx[s]!) * 0.5, hh = this.height[s]! * Math.abs(this.sy[s]!) * 0.5;
            const x0 = Math.floor((this.x[s]! - hw) / c), x1 = Math.floor((this.x[s]! + hw) / c);
            const y0 = Math.floor((this.y[s]! - hh) / c), y1 = Math.floor((this.y[s]! + hh) / c);
            for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
                const k = cellKey(cx, cy);
                let b = this.hash.get(k); if (!b) { b = []; this.hash.set(k, b); }
                b.push(h);
            }
        }
        this.hashDirty = false;
    }
    /**
     * Writes do NOT invalidate the hash: the broadphase is rebuilt once per fixed step (`rollPrev` marks it) and on
     * spawn or kill, and the 64-unit cells absorb a step's worth of motion. Rebuilding on every write would make a
     * collision step cost objects × writes.
     */
    touched(): void { /* intentionally nothing */ }

    // ---- tags ----------------------------------------------------------------
    /** Tag an object and index it (the `tag` verb's path). */
    addTag(h: KernelHandle, tag: string): void {
        h.tagSet.add(tag);
        let set = this.tagIndex.get(tag); if (!set) { set = new Set(); this.tagIndex.set(tag, set); }
        set.add(h);
    }
    /** Untag an object and drop it from that tag's index. */
    removeTag(h: KernelHandle, tag: string): void { h.tagSet.delete(tag); this.tagIndex.get(tag)?.delete(h); }

    // ---- per-step ------------------------------------------------------------
    /** One memcpy per column: prev ← curr. Called by the kernel at each fixed step, before simulate. */
    rollPrev(): void {
        const n = this.top;
        this.px.set(this.x.subarray(0, n)); this.py.set(this.y.subarray(0, n)); this.pz.set(this.z.subarray(0, n));
        this.prot.set(this.rot.subarray(0, n)); this.psx.set(this.sx.subarray(0, n)); this.psy.set(this.sy.subarray(0, n));
        this.ppitch.set(this.pitch.subarray(0, n)); this.proll.set(this.roll.subarray(0, n)); this.psz.set(this.sz.subarray(0, n));
        this.hashDirty = true;
    }
    /** Make one slot's previous transform its current one: a spawn, or `h.snap()`. */
    rollOne(s: number): void {
        this.px[s] = this.x[s]!; this.py[s] = this.y[s]!; this.pz[s] = this.z[s]!;
        this.prot[s] = this.rot[s]!; this.psx[s] = this.sx[s]!; this.psy[s] = this.sy[s]!;
        this.ppitch[s] = this.pitch[s]!; this.proll[s] = this.roll[s]!; this.psz[s] = this.sz[s]!;
    }
    /** Slots in use, for worlds and backends that gather. */
    get used(): number { return this.top; }
    /** Is the slot occupied by a live object? */
    isAlive(slot: number): boolean { return (this.flags[slot]! & F_ALIVE) !== 0; }
    /** Is the slot's object drawn: alive, `visible`, and not hidden beneath an opaque pushed scene? */
    isVisible(slot: number): boolean { return (this.flags[slot]! & (F_ALIVE | F_VISIBLE | F_HIDDEN)) === (F_ALIVE | F_VISIBLE); }
    /** Set the slot's `visible` flag. */
    setVisible(slot: number, v: boolean): void { if (v) this.flags[slot]! |= F_VISIBLE; else this.flags[slot]! &= ~F_VISIBLE; }
    /** A pack's column record by its key, or undefined. */
    packColumnsFor(key: string): PackColumns | undefined { return this.packCols.get(key); }
    /** The handle in a slot, or null when the slot is free. */
    handleAt(slot: number): KernelHandle | null { return this.handles[slot] ?? null; }
}

const EMPTY: Iterable<Handle> = [];
function cellKey(cx: number, cy: number): number { return (cx & 0xffff) * 65536 + (cy & 0xffff); }
function alloc(type: ColumnType, n: number): ColumnArray {
    switch (type) {
        case 'f32': return new Float32Array(n);
        case 'i32': return new Int32Array(n);
        case 'u8': return new Uint8Array(n);
        case 'u32': case 'rgba8': case 'id': return new Uint32Array(n);
    }
}

/**
 * One canonical handle per id: getters and setters into the tables at the id's slot. After kill, reads return the
 * last values (a snapshot taken at the kill) and writes are errors in dev and ignored otherwise. Each pack's columns
 * appear under its key as a sub-handle, made on first read (`h.physics.vx`).
 */
export class KernelHandle implements Handle {
    private slot: number;
    /** The slot it held: its current one while alive, the one it was killed in after. */
    lastSlot: number;
    /** The spawn id it was suffixed from (`enemy-crab` for `enemy-crab-7`). */
    prefix = '';
    data: Record<string, unknown> = {};
    /** Its tags; read them through `tags`. */
    tagSet = new Set<string>();
    /** The pack column keys its spawn spec carried data for. */
    packKeys = new Set<string>();
    private snapshot: Transform & { width: number; height: number; frame: number; tint: number; visible: boolean; layer: number; depth: number } | null = null;
    private subs = new Map<string, object>();
    [packKey: string]: unknown;

    constructor(private readonly r: KernelRoster, readonly id: Id, readonly owner: PackId, slot: number) {
        this.slot = slot; this.lastSlot = slot;
        // namespaced pack data, lazily: enemy.physics.vx
        for (const key of r['packCols'].keys()) {
            Object.defineProperty(this, key, { enumerable: true, configurable: true, get: () => this.sub(key) });
        }
    }

    get tags(): ReadonlySet<string> { return this.tagSet; }
    /** The `tag` verb's path. */
    __addTag(t: string): void { if (this.slot >= 0) this.r.addTag(this, t); }
    /** The `teleport` verb's path: set x/y and the previous x/y together, so nothing interpolates. */
    __teleport(x: number, y: number): void { const s = this.slot; if (s < 0) { this.dead('teleport'); return; } this.r.x[s] = this.r.px[s] = this.check('x', x); this.r.y[s] = this.r.py[s] = this.check('y', y); }
    /** The `untag` verb's path. */
    __removeTag(t: string): void { this.r.removeTag(this, t); }
    get alive(): boolean { return this.slot >= 0; }
    /** True while the scene that spawned this object is suspended beneath another. */
    get frozen(): boolean { return this.slot >= 0 && this.r.isFrozen(this.slot); }
    /** The same as `alive`, for kernel code. */
    get isLive(): boolean { return this.slot >= 0; }
    /** Its slot while alive, -1 once killed. */
    slotOrNeg1(): number { return this.slot; }

    private dead(what: string): void {
        if (this.r.dev) throw new Error(`handle ${this.id}: ${what} after kill`);
    }
    private check(name: string, v: number): number {
        if (this.r.dev && !Number.isFinite(v)) throw new Error(`handle ${this.id}: ${name} = ${v} (Law 6: garbage fails loud)`);
        return v;
    }

    get x(): number { return this.slot >= 0 ? this.r.x[this.slot]! : this.snapshot!.x; }
    set x(v: number) { if (this.slot < 0) { this.dead('write x'); return; } this.r.x[this.slot] = this.check('x', v); this.r.touched(); }
    get y(): number { return this.slot >= 0 ? this.r.y[this.slot]! : this.snapshot!.y; }
    set y(v: number) { if (this.slot < 0) { this.dead('write y'); return; } this.r.y[this.slot] = this.check('y', v); this.r.touched(); }
    get z(): number { return this.slot >= 0 ? this.r.z[this.slot]! : this.snapshot!.z; }
    set z(v: number) { if (this.slot < 0) { this.dead('write z'); return; } this.r.z[this.slot] = this.check('z', v); }
    get rot(): number { return this.slot >= 0 ? this.r.rot[this.slot]! : this.snapshot!.rot; }
    set rot(v: number) { if (this.slot < 0) { this.dead('write rot'); return; } this.r.rot[this.slot] = this.check('rot', v); }
    get yaw(): number { return this.rot; }
    set yaw(v: number) { this.rot = v; }
    get sx(): number { return this.slot >= 0 ? this.r.sx[this.slot]! : this.snapshot!.sx; }
    set sx(v: number) { if (this.slot < 0) { this.dead('write sx'); return; } this.r.sx[this.slot] = this.check('sx', v); this.r.touched(); }
    get sy(): number { return this.slot >= 0 ? this.r.sy[this.slot]! : this.snapshot!.sy; }
    set sy(v: number) { if (this.slot < 0) { this.dead('write sy'); return; } this.r.sy[this.slot] = this.check('sy', v); this.r.touched(); }
    get pitch(): number { return this.slot >= 0 ? this.r.pitch[this.slot]! : this.snapshot!.pitch; }
    set pitch(v: number) { if (this.slot < 0) { this.dead('write pitch'); return; } this.r.pitch[this.slot] = this.check('pitch', v); }
    get roll(): number { return this.slot >= 0 ? this.r.roll[this.slot]! : this.snapshot!.roll; }
    set roll(v: number) { if (this.slot < 0) { this.dead('write roll'); return; } this.r.roll[this.slot] = this.check('roll', v); }
    get sz(): number { return this.slot >= 0 ? this.r.sz[this.slot]! : this.snapshot!.sz; }
    set sz(v: number) { if (this.slot < 0) { this.dead('write sz'); return; } this.r.sz[this.slot] = this.check('sz', v); this.r.touched(); }
    get width(): number { return this.slot >= 0 ? this.r.width[this.slot]! : this.snapshot!.width; }
    set width(v: number) { if (this.slot < 0) { this.dead('write width'); return; } this.r.width[this.slot] = this.check('width', v); this.r.flags[this.slot]! &= ~F_AUTOSIZE; this.r.touched(); }
    get height(): number { return this.slot >= 0 ? this.r.height[this.slot]! : this.snapshot!.height; }
    set height(v: number) { if (this.slot < 0) { this.dead('write height'); return; } this.r.height[this.slot] = this.check('height', v); this.r.flags[this.slot]! &= ~F_AUTOSIZE; this.r.touched(); }
    get frame(): number { return this.slot >= 0 ? this.r.frame[this.slot]! : this.snapshot!.frame; }
    set frame(v: number) {
        if (this.slot < 0) { this.dead('write frame'); return; }
        const f = this.check('frame', v) >>> 0, s = this.slot;
        this.r.frame[s] = f;
        // A sprite sized by its picture stays its picture's size when the picture changes.
        if (this.r.flags[s]! & F_AUTOSIZE) { const size = this.r.art?.size(f); if (size) { this.r.width[s] = size.w; this.r.height[s] = size.h; this.r.touched(); } }
    }
    get texture(): string | null { return this.r.art?.keyOf(this.frame) ?? null; }
    set texture(key: string | null) { if (key === null) { this.frame = 0; return; } this.setTexture(key); }
    setTexture(key: string, frame = 0): void {
        if (this.slot < 0) { this.dead('setTexture'); return; }
        if (!this.r.art) throw new Error(`handle ${this.id}: setTexture("${key}") needs the game's pictures`);
        this.frame = this.r.art.first(key) + frame;
    }
    setFrame(index: number): void {
        if (this.slot < 0) { this.dead('setFrame'); return; }
        const key = this.texture;
        this.frame = key === null || !this.r.art ? index : this.r.art.first(key) + index;
    }
    get scale(): number { return this.sx; }
    set scale(v: number) { this.sx = v; this.sy = v; this.sz = v; }
    play(name: string): void { if (this.slot < 0) { this.dead(`play "${name}"`); return; } this.r.onPlay?.(this, name); }
    destroy(): void { this.kill(); }
    kill(): void { if (this.slot >= 0) this.r.kill(this); }
    /** The kernel's: this sprite's size is its picture's until code gives it one. */
    sizeByPicture(): void { if (this.slot >= 0) this.r.flags[this.slot]! |= F_AUTOSIZE; }
    get tint(): string { return unpackColor(this.slot >= 0 ? this.r.tint[this.slot]! : this.snapshot!.tint); }
    set tint(v: string) { if (this.slot < 0) { this.dead('write tint'); return; } this.r.tint[this.slot] = packColor(v); }
    get color(): string { return this.tint; }
    set color(v: string) { this.tint = v; }
    get alpha(): number { return this.slot >= 0 ? this.r.alpha[this.slot]! : 1; }
    set alpha(v: number) { if (this.slot < 0) { this.dead('write alpha'); return; } this.r.alpha[this.slot] = this.check('alpha', v); }
    get blend(): BlendMode { return BLEND_MODES[this.slot >= 0 ? this.r.blend[this.slot]! : 0]!; }
    set blend(v: BlendMode) { if (this.slot < 0) { this.dead('write blend'); return; } this.r.blend[this.slot] = blendIndex(v); }
    get repeatX(): number { return this.slot >= 0 ? this.r.repeatX[this.slot]! : 1; } set repeatX(v: number) { if (this.slot >= 0) this.r.repeatX[this.slot] = this.check('repeatX', v); }
    get repeatY(): number { return this.slot >= 0 ? this.r.repeatY[this.slot]! : 1; } set repeatY(v: number) { if (this.slot >= 0) this.r.repeatY[this.slot] = this.check('repeatY', v); }
    get scrollX(): number { return this.slot >= 0 ? this.r.scrollX[this.slot]! : 0; } set scrollX(v: number) { if (this.slot >= 0) this.r.scrollX[this.slot] = this.check('scrollX', v); }
    get scrollY(): number { return this.slot >= 0 ? this.r.scrollY[this.slot]! : 0; } set scrollY(v: number) { if (this.slot >= 0) this.r.scrollY[this.slot] = this.check('scrollY', v); }
    private deformView: DeformState | null = null;
    /** A live view: `h.deform.kind = 'sway'; h.deform.amount = 0.2`. */
    get deform(): DeformState {
        if (!this.deformView) { const h = this; this.deformView = {
            get kind() { return deformName(h.r, h.slot >= 0 ? h.r.deformKind[h.slot]! : 0); }, set kind(v: DeformKind) { if (h.slot >= 0) h.r.deformKind[h.slot] = deformIndex(h.r, v); },
            get amount() { return h.slot >= 0 ? h.r.deformAmount[h.slot]! : 0; }, set amount(v: number) { if (h.slot >= 0) h.r.deformAmount[h.slot] = h.check('deform.amount', v); },
            get speed() { return h.slot >= 0 ? h.r.deformSpeed[h.slot]! : 0; }, set speed(v: number) { if (h.slot >= 0) h.r.deformSpeed[h.slot] = h.check('deform.speed', v); },
            get phase() { return h.slot >= 0 ? h.r.deformPhase[h.slot]! : 0; }, set phase(v: number) { if (h.slot >= 0) h.r.deformPhase[h.slot] = h.check('deform.phase', v); },
        }; }
        return this.deformView;
    }
    snap(): void { if (this.slot >= 0) this.r.rollOne(this.slot); }
    get drawBy(): number { return this.slot >= 0 ? this.r.drawBy[this.slot]! : 0; }
    set drawBy(v: number) { if (this.slot < 0) { this.dead('write drawBy'); return; } if (!Number.isInteger(v) || v < 0 || v > 255) throw new Error(`roster: drawBy must be an integer 0..255, got ${String(v)}`); this.r.drawBy[this.slot] = v; }
    get visible(): boolean { return this.slot >= 0 ? this.r.isVisible(this.slot) : this.snapshot!.visible; }
    set visible(v: boolean) { if (this.slot < 0) { this.dead('write visible'); return; } this.r.setVisible(this.slot, v); }
    get layer(): LayerName { return this.r.layerName(this.slot >= 0 ? this.r.layer[this.slot]! : this.snapshot!.layer); }
    set layer(v: LayerName) { if (this.slot < 0) { this.dead('write layer'); return; } this.r.layer[this.slot] = this.r.layerIndex(v); }
    get depth(): number { return this.slot >= 0 ? this.r.depth[this.slot]! : this.snapshot!.depth; }
    get prev(): Readonly<Transform> {
        const s = this.slot; const r = this.r;
        if (s < 0) return this.snapshot!;
        return { x: r.px[s]!, y: r.py[s]!, z: r.pz[s]!, rot: r.prot[s]!, sx: r.psx[s]!, sy: r.psy[s]!, pitch: r.ppitch[s]!, roll: r.proll[s]!, sz: r.psz[s]! };
    }

    get aggregate(): { readonly count: number } | null { return this.slot >= 0 ? this.r.aggregates.get(this.slot) ?? null : null; }
    /** Kernel use, at kill: keep the last values for reads, then let go of the slot. */
    snapshotAndDetach(): void {
        const s = this.slot, r = this.r;
        this.snapshot = { x: r.x[s]!, y: r.y[s]!, z: r.z[s]!, rot: r.rot[s]!, sx: r.sx[s]!, sy: r.sy[s]!, pitch: r.pitch[s]!, roll: r.roll[s]!, sz: r.sz[s]!, width: r.width[s]!, height: r.height[s]!, frame: r.frame[s]!, tint: r.tint[s]!, visible: r.isVisible(s), layer: r.layer[s]!, depth: r.depth[s]! };
        this.lastSlot = s;
        this.slot = -1;
    }

    /** The namespaced sub-handle for a pack's columns: `enemy.physics.vx`. */
    private sub(key: string): object {
        let o = this.subs.get(key);
        if (o) return o;
        const bc = this.r.packColumnsFor(key)!;
        o = {};
        for (const [name, type] of Object.entries(bc.decl)) {
            const arr = () => bc.arrays[name]!;
            Object.defineProperty(o, name, {
                enumerable: true,
                get: () => { const s = this.slot; if (s < 0) return 0; return type === 'rgba8' ? unpackColor(arr()[s]!) : arr()[s]; },
                set: (v: number | string) => {
                    const s = this.slot; if (s < 0) { this.dead(`write ${key}.${name}`); return; }
                    if (type === 'rgba8') { arr()[s] = packColor(String(v)); return; }
                    arr()[s] = this.check(`${key}.${name}`, Number(v));
                },
            });
        }
        for (const [name, fn] of Object.entries(bc.methods)) Object.defineProperty(o, name, { enumerable: false, value: (...args: never[]) => fn(this, ...args) });
        this.subs.set(key, o);
        return o;
    }
}
