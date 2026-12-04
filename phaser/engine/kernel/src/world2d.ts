/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { Aggregate, InstanceSink, InstanceTable, ViewRect } from './render.js';
import type { LayerName } from './types.js';
import type { KernelRoster } from './roster.impl.js';
import { wrapDelta, type Wrap } from './wrap.js';

/*
 * The gather every 2D world shares: per layer, sort the live, visible slots by depth and write an interpolated
 * instance table from the roster's columns. A world supplies only its depth rule. It lives in the kernel because the
 * tables are kernel data; world packs import it from `@phaser-ae/kernel/internal`.
 */

/** One 2D layer's instance table, reused every frame. Its columns grow by doubling and never shrink. */
export class Table2d implements InstanceTable {
    /** Always sprites. */
    readonly kind = 'sprites2d' as const;
    /** Set by the gather from its world: 'world' goes through the camera, 'screen' is logical pixels. */
    space: 'world' | 'screen' = 'world';
    /** Which sprite pass draws it: its space, except a screen layer placed inside a world's stack, which is drawn with the world. */
    pass: 'world' | 'screen' = 'world';
    /** Instances written this frame. */
    count = 0;
    /** Slot per instance, draw order. Starts at 64 and doubles. */
    order = new Uint32Array(64);
    /** Interpolated centre x. */
    x = new Float32Array(64);
    /** Interpolated centre y. */
    y = new Float32Array(64);
    /** z, copied. */
    z = new Float32Array(64);
    /** Interpolated rotation, radians. */
    rot = new Float32Array(64);
    /** Interpolated scale x. */
    sx = new Float32Array(64);
    /** Interpolated scale y. */
    sy = new Float32Array(64);
    /** Width, world units. */
    width = new Float32Array(64);
    /** Height, world units. */
    height = new Float32Array(64);
    /** Global frame index. */
    frame = new Uint32Array(64);
    /** Packed rgba8 tint. */
    tint = new Uint32Array(64);
    /** The object's `drawBy` (an aggregate's instances carry their object's). */
    flags = new Uint8Array(64);
    /** Opacity. */
    alpha = new Float32Array(64);
    /** Blend mode index. */
    blend = new Uint8Array(64);
    /** Texture repeats x. */
    repeatX = new Float32Array(64);
    /** Texture repeats y. */
    repeatY = new Float32Array(64);
    /** UV scroll x. */
    scrollX = new Float32Array(64);
    /** UV scroll y. */
    scrollY = new Float32Array(64);
    /** Deform kind index. */
    deformKind = new Uint8Array(64);
    /** Deform amount. */
    deformAmount = new Float32Array(64);
    /** Deform speed. */
    deformSpeed = new Float32Array(64);
    /** Deform phase. */
    deformPhase = new Float32Array(64);
    constructor(readonly layer: LayerName) {}
    /**
     * Grow every column to hold at least `n` instances, doubling. Existing contents are KEPT: an aggregate
     * grows the table from inside its own emit, one instance at a time, so a grow that dropped what was
     * already written would erase the tiles or particles emitted before it and leave holes in the layer.
     */
    ensure(n: number): void {
        if (n <= this.order.length) return;
        let c = this.order.length; while (c < n) c *= 2;
        const f = (o: Float32Array) => { const a = new Float32Array(c); a.set(o); return a; };
        const u32 = (o: Uint32Array) => { const a = new Uint32Array(c); a.set(o); return a; };
        const u8 = (o: Uint8Array) => { const a = new Uint8Array(c); a.set(o); return a; };
        this.order = u32(this.order); this.x = f(this.x); this.y = f(this.y); this.z = f(this.z); this.rot = f(this.rot);
        this.sx = f(this.sx); this.sy = f(this.sy); this.width = f(this.width); this.height = f(this.height);
        this.frame = u32(this.frame); this.tint = u32(this.tint); this.flags = u8(this.flags);
        this.alpha = f(this.alpha); this.blend = u8(this.blend); this.repeatX = f(this.repeatX); this.repeatY = f(this.repeatY);
        this.scrollX = f(this.scrollX); this.scrollY = f(this.scrollY);
        this.deformKind = u8(this.deformKind); this.deformAmount = f(this.deformAmount); this.deformSpeed = f(this.deformSpeed); this.deformPhase = f(this.deformPhase);
    }
}

/** Depth = layer × LAYER_SPAN + the world's rule, so a layer never interleaves with its neighbour. A rule must stay within ±5e5. */
export const LAYER_SPAN = 1e6;
const HALF_SPAN = LAYER_SPAN / 2;
/** Every 2D gather on a roster, in composed order: how a screen layer finds the world stack it draws inside. */
const stages = new WeakMap<KernelRoster, Gather2d[]>();
/** No object moves 256 world units in one step (15,360 units/s at 60 Hz): a longer move is a teleport, drawn at once rather than swept. `SNAP2` is its square. */
export const SNAP_DISTANCE = 256, SNAP2 = SNAP_DISTANCE * SNAP_DISTANCE;
const TAU = Math.PI * 2;
/** Interpolate an angle along the SHORTEST arc: +π → −π is a hair's turn, not a full spin through 0. */
export function lerpAngle(from: number, to: number, a: number): number { let d = (to - from) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return from + d * a; }

/** The shared 2D gather. Construct with the roster, the world's layer names, the world's first global layer index (from `registerWorld`), and the space. */
export class Gather2d {
    /** One table per layer, in layer order; the same objects every frame, rewritten. */
    readonly tables: Table2d[];
    private keys: number[][];
    /** In a wrapping world every object draws at its nearest image to the rendered camera. */
    wrap: Wrap | null = null;
    /** The rendered camera; needed for wrap (nearest image) and for the view rect. Null draws at raw positions. */
    camera: { render: { x: number; y: number; zoom: number } } | null = null;
    /** The logical screen, for the view rect aggregates cull against. */
    screen: { width: number; height: number } | null = null;
    private sink: Table2d | null = null; private sinkN = 0; private sinkSlot = 0; private sinkDrawBy = 0;
    private readonly out: InstanceSink = { add: (x, y, w, h, frame, tint, rot = 0, sx = 1, sy = 1, alpha = 1, blend = 0) => { const t = this.sink!, i = this.sinkN++; t.ensure(this.sinkN); t.order[i] = this.sinkSlot; t.x[i] = x; t.y[i] = y; t.z[i] = 0; t.rot[i] = rot; t.sx[i] = sx; t.sy[i] = sy; t.width[i] = w; t.height[i] = h; t.frame[i] = frame; t.tint[i] = tint; t.flags[i] = this.sinkDrawBy; t.alpha[i] = alpha; t.blend[i] = blend; t.repeatX[i] = 1; t.repeatY[i] = 1; t.scrollX[i] = 0; t.scrollY[i] = 0; t.deformKind[i] = 0; } };
    private readonly view: ViewRect = { x: 0, y: 0, w: 0, h: 0, cx: 0, cy: 0, camX: 0, camY: 0, zoom: 1 };
    /** 'world' goes through the camera; 'screen' is logical pixels. */
    readonly space: 'world' | 'screen';
    /**
     * A SCREEN gather's layer that draws inside a 2D world's stack instead of with the screen's own layers — world-screen's
     * `underlay` — and the world layer it sits directly above (undefined: the first 2D world's first layer). Its table
     * moves into that world's list, drawn in the world pass, and its depth onto the seam between that layer and the
     * next, so `roster.at` agrees with what is drawn. With no 2D world composed it stays on screen, drawn before the
     * screen's other layers. Set it once, before the first frame. An `above` no 2D world declares takes the default.
     */
    inset: { local: number; above: LayerName | undefined } | null = null;
    private guests: { table: Table2d; at: number }[] = [];   // a world gather's: screen tables drawn after its local layer `at`
    private seam: number | null = null;                       // the inset layer's depth, when it is not its own band
    private list: ReadonlyArray<InstanceTable>;               // what tables_() returns: own tables, guests spliced in, inset out
    private settled = -1;                                     // the stage size this gather was last placed against
    constructor(private readonly r: KernelRoster, readonly layers: ReadonlyArray<LayerName>, readonly first = 0, space: 'world' | 'screen' = 'world') {
        this.space = space;
        this.tables = layers.map(l => { const t = new Table2d(l); t.space = space; t.pass = space; return t; });
        this.keys = layers.map(() => []);
        this.list = this.tables;
        let stage = stages.get(r); if (!stage) { stage = []; stages.set(r, stage); } stage.push(this);
    }
    /** The 2D worlds' gathers on this roster, in composed order: the stacks an inset can sit inside. */
    worlds(): ReadonlyArray<Gather2d> { return (stages.get(this.r) ?? []).filter(g => g.space === 'world'); }
    /** Where this gather's inset lands: a world gather and its local layer to sit above, or null to stay on screen. */
    private host(): { host: Gather2d; at: number } | null {
        if (!this.inset) return null;
        const worlds = this.worlds(), above = this.inset.above;
        const named = above === undefined ? undefined : worlds.find(w => w.layers.includes(above));
        if (named) return { host: named, at: named.layers.indexOf(above!) };
        return worlds[0] ? { host: worlds[0], at: 0 } : null;
    }
    /**
     * Place every inset on this roster, once per change: worlds attach in manifest order, so a screen composed before
     * its world finds it here, at the first frame, rather than at attach. Whichever gather the frame reaches first does it.
     */
    private settle(): void {
        const stage = stages.get(this.r)!;
        if (this.settled === stage.length) return;
        const placed = new Map<Gather2d, { host: Gather2d; at: number }>();
        for (const g of stage) g.guests = [];
        for (const g of stage) { const p = g.host(); if (!p || !g.inset) continue; placed.set(g, p); p.host.guests.push({ table: g.tables[g.inset.local]!, at: p.at }); }
        for (const g of stage) {
            g.settled = stage.length; g.seam = null;
            const inset = g.inset ? g.tables[g.inset.local]! : null, p = placed.get(g), list: InstanceTable[] = [];
            if (inset && g.inset) {
                inset.pass = p ? 'world' : g.space;
                // on the seam above the world layer it sits on; on screen, below the first of the screen's other layers
                if (p) g.seam = (p.host.first + p.at) * LAYER_SPAN + HALF_SPAN;
                else if (g.inset.local > 0) g.seam = g.first * LAYER_SPAN - HALF_SPAN;
                if (!p) list.push(inset);
            }
            g.tables.forEach((t, i) => { if (t !== inset) list.push(t); for (const x of g.guests) if (x.at === i) list.push(x.table); });
            g.list = list;
        }
    }
    private local(slot: number): number { const i = this.r.layer[slot]! - this.first; return i >= 0 && i < this.tables.length ? i : -1; }
    /** Write depth for every live slot from the world's rule. An inset layer's rule is squeezed onto its seam, keeping its order. */
    resolveDepth(rule: (slot: number) => number): void {
        this.settle();
        const r = this.r, n = r.used, seam = this.seam, inset = seam === null ? -1 : this.inset!.local;
        for (let s = 0; s < n; s++) {
            const li = r.isAlive(s) ? this.local(s) : -1;
            if (li < 0) continue;
            r.depth[s] = li === inset ? seam! + Math.max(-HALF_SPAN, Math.min(HALF_SPAN, rule(s))) / LAYER_SPAN : r.layer[s]! * LAYER_SPAN + rule(s);
        }
    }
    /**
     * Build this frame's tables: live, visible slots per layer sorted by depth, interpolated at `alpha`; aggregates emit
     * in place. A world's `tables()` returns this: its own tables in layer order, with any screen layer placed inside
     * this stack straight after the layer it sits on, and a screen gather's inset either handed to its world or first.
     */
    tables_(alpha: number): ReadonlyArray<InstanceTable> {
        this.settle();
        const r = this.r, n = r.used, keys = this.keys;
        for (const kk of keys) kk.length = 0;
        for (let s = 0; s < n; s++) { const li = this.local(s); if (li >= 0 && r.isVisible(s)) keys[li]!.push(s); }
        const a = alpha, b = 1 - alpha;
        const W = this.wrap, cam = this.camera?.render;
        const aggs: Map<number, Aggregate> = r.aggregates, hasAgg = aggs.size > 0;
        if (hasAgg) {
            const v = this.view, sc = this.screen, z = cam?.zoom ?? 1;
            v.camX = cam?.x ?? 0; v.camY = cam?.y ?? 0; v.zoom = z;
            v.w = (sc?.width ?? 0) / z; v.h = (sc?.height ?? 0) / z; v.x = v.camX - v.w / 2; v.y = v.camY - v.h / 2; v.cx = v.camX; v.cy = v.camY;
        }
        for (let li = 0; li < this.tables.length; li++) {
            const slots = keys[li]!, t = this.tables[li]!;
            slots.sort((p, q) => r.depth[p]! - r.depth[q]! || r.spawnOrder[p]! - r.spawnOrder[q]!);
            t.ensure(slots.length); t.count = 0;
            let i = 0;
            for (let j = 0; j < slots.length; j++) {
                const s = slots[j]!;
                const agg = hasAgg ? aggs.get(s) : undefined;
                if (agg) {
                    // the aggregate emits in place of its own instance, at its own depth position
                    this.sink = t; this.sinkN = i; this.sinkSlot = s; this.sinkDrawBy = r.drawBy[s]!;   // an aggregate's instances go where their object goes
                    agg.emit(this.out, alpha, this.view);
                    i = this.sinkN; this.sink = null;
                    continue;
                }
                t.ensure(i + 1);
                t.order[i] = s;
                const dx = r.x[s]! - r.px[s]!, dy = r.y[s]! - r.py[s]!;
                let ix: number, iy: number;
                if (dx * dx + dy * dy > SNAP2) { ix = r.x[s]!; iy = r.y[s]!; }   // a respawn is a cut, not a sweep
                else { ix = r.px[s]! * b + r.x[s]! * a; iy = r.py[s]! * b + r.y[s]! * a; }
                if (W && cam) { ix = cam.x + wrapDelta(ix - cam.x, W.w); iy = cam.y + wrapDelta(iy - cam.y, W.h); }   // nearest image to the camera
                t.x[i] = ix; t.y[i] = iy;
                t.z[i] = r.z[s]!;
                t.rot[i] = lerpAngle(r.prot[s]!, r.rot[s]!, a);
                // a sign flip is a mirror, not a squash: never interpolate scale through zero
                t.sx[i] = (r.psx[s]! < 0) !== (r.sx[s]! < 0) ? r.sx[s]! : r.psx[s]! * b + r.sx[s]! * a;
                t.sy[i] = (r.psy[s]! < 0) !== (r.sy[s]! < 0) ? r.sy[s]! : r.psy[s]! * b + r.sy[s]! * a;
                t.width[i] = r.width[s]!; t.height[i] = r.height[s]!;
                t.frame[i] = r.frame[s]!; t.tint[i] = r.tint[s]!; t.flags[i] = r.drawBy[s]!;
                t.alpha[i] = r.alpha[s]!; t.blend[i] = r.blend[s]!; t.repeatX[i] = r.repeatX[s]!; t.repeatY[i] = r.repeatY[s]!; t.scrollX[i] = r.scrollX[s]!; t.scrollY[i] = r.scrollY[s]!;
                t.deformKind[i] = r.deformKind[s]!; t.deformAmount[i] = r.deformAmount[s]!; t.deformSpeed[i] = r.deformSpeed[s]!; t.deformPhase[i] = r.deformPhase[s]!;
                i++;
            }
            t.count = i;
        }
        return this.list;
    }
}

/**
 * Install the 2D camera transform on the kernel camera: screen = (world − cam) · zoom + half-screen, measured across
 * the seam in a wrapping world. Snaps the camera to the screen centre, so world (0, 0) starts at the top-left corner.
 * Returns the transforms and `view()`, the rectangle the camera sees in world units, derived fresh at each call.
 */
export function installCamera2d(cam: { x: number; y: number; zoom: number; install?(a: unknown, b: unknown): void }, screen: { width: number; height: number }): { toWorld(sx: number, sy: number): { x: number; y: number }; toScreen(wx: number, wy: number): { x: number; y: number }; view(): { x: number; y: number; w: number; h: number; cx: number; cy: number } } {
    const r = (cam as unknown as { render: { x: number; y: number; zoom: number } }).render;
    const c = cam as unknown as { wrap: Wrap | null };
    const rel = (wx: number, wy: number, cx: number, cy: number) => c.wrap ? { x: wrapDelta(wx - cx, c.wrap.w), y: wrapDelta(wy - cy, c.wrap.h) } : { x: wx - cx, y: wy - cy };
    const toWorld = (sx: number, sy: number) => ({ x: (sx - screen.width / 2) / cam.zoom + cam.x, y: (sy - screen.height / 2) / cam.zoom + cam.y });
    const toScreen = (wx: number, wy: number) => { const d = rel(wx, wy, cam.x, cam.y); return { x: d.x * cam.zoom + screen.width / 2, y: d.y * cam.zoom + screen.height / 2 }; };
    const project = (wx: number, wy: number) => { const d = rel(wx, wy, r.x, r.y); return { x: d.x * r.zoom + screen.width / 2, y: d.y * r.zoom + screen.height / 2 }; };
    // Derived at each call, never stored: a stored copy would be a frame behind a camera move or a resize.
    const view = () => { const w = screen.width / cam.zoom, h = screen.height / cam.zoom; return { x: cam.x - w / 2, y: cam.y - h / 2, w, h, cx: cam.x, cy: cam.y }; };
    (cam as { install(a: typeof toWorld, b: typeof toScreen, c: typeof project): void }).install(toWorld, toScreen, project);
    (cam as unknown as { snap(x: number, y: number): void }).snap(screen.width / 2, screen.height / 2);
    return { toWorld, toScreen, view };
}
