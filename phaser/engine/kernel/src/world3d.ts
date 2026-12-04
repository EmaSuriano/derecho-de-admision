/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { Aggregate, InstanceSink3d, InstanceTable } from './render.js';
import type { LayerName } from './types.js';
import type { KernelRoster } from './roster.impl.js';
import { LAYER_SPAN, SNAP2, lerpAngle } from './world2d.js';
import { mat4LookAt, mat4Perspective, mat4Mul, mat4Inverse, mat4Project, rayFromNdc, forward, frustumPlanes, sphereVsFrustum, slerpEuler, UNIT_MESH_RADIUS, type Mat4, type V3 } from './maths3d.js';

/** Scratch for {@link slerpEuler} — the gather runs per object per frame and must not allocate. */
const ORI = new Float64Array(3);

/** One 3D layer's mesh instance table, reused every frame. Columns a mesh does not use are kept for the shared contract. */
export class Table3d implements InstanceTable {
    /** Always meshes. */
    readonly kind = 'meshes3d' as const;
    /** 3D tables always go through the camera. */
    readonly space = 'world' as const;
    /** Instances written this frame. */
    count = 0;
    /** Slot per instance, draw order. */
    order = new Uint32Array(64);
    /** Interpolated x. */
    x = new Float32Array(64);
    /** Interpolated y (UP). */
    y = new Float32Array(64);
    /** Interpolated z. */
    z = new Float32Array(64);
    /** Interpolated yaw, radians. */
    rot = new Float32Array(64);
    /** Interpolated pitch, radians. */
    pitch = new Float32Array(64);
    /** Interpolated roll, radians. */
    roll = new Float32Array(64);
    /** Interpolated scale x. */
    sx = new Float32Array(64);
    /** Interpolated scale y. */
    sy = new Float32Array(64);
    /** Interpolated scale z. */
    sz = new Float32Array(64);
    /** The mesh each instance wears; the renderer batches by it. */
    mesh = new Uint32Array(64);
    /** 0 the object's own rotation, 1 faces the camera, 2 turns about y only; an aggregate's quads may also use 3 (along a direction carried in rot/pitch/roll) and 4 (flat on XZ). */
    billboard = new Uint8Array(64);
    /** Which registered material each instance wears; 0 is the default. */
    material = new Uint32Array(64);
    /** Which extended-surface slot each instance wears; 0 is none. */
    surface = new Uint32Array(64);
    /** Whether each instance answers a pick; 0 is not. */
    pickable = new Uint8Array(64);
    /** Unused by meshes; the width column the contract requires. */
    width = new Float32Array(64);
    /** Unused by meshes. */
    height = new Float32Array(64);
    /** Atlas frame a textured mesh wears; 0 (the white square) means untextured. */
    frame = new Uint32Array(64);
    /** Packed rgba8 colour. */
    tint = new Uint32Array(64);
    /** The object's `drawBy`. */
    flags = new Uint8Array(64);
    /** Opacity; below 1 the renderer draws it in the transparent pass. */
    alpha = new Float32Array(64);
    /** Blend mode index. */
    blend = new Uint8Array(64);
    /** Unused by meshes. */
    repeatX = new Float32Array(64);
    /** Unused by meshes. */
    repeatY = new Float32Array(64);
    /** Unused by meshes. */
    scrollX = new Float32Array(64);
    /** Unused by meshes. */
    scrollY = new Float32Array(64);
    /** Unused by meshes. */
    deformKind = new Uint8Array(64);
    /** Unused by meshes. */
    deformAmount = new Float32Array(64);
    /** Unused by meshes. */
    deformSpeed = new Float32Array(64);
    /** Unused by meshes. */
    deformPhase = new Float32Array(64);
    constructor(readonly layer: LayerName) {}
    /** Grow every column without erasing rows already emitted by an aggregate this frame. */
    ensure(n: number): void {
        if (n <= this.order.length) return;
        let c = this.order.length; while (c < n) c *= 2;
        const f = (old: Float32Array<ArrayBuffer>): Float32Array<ArrayBuffer> => { const next = new Float32Array(c); next.set(old); return next; };
        const u = (old: Uint32Array<ArrayBuffer>): Uint32Array<ArrayBuffer> => { const next = new Uint32Array(c); next.set(old); return next; };
        const b = (old: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> => { const next = new Uint8Array(c); next.set(old); return next; };
        this.order = u(this.order);
        this.x = f(this.x);
        this.y = f(this.y);
        this.z = f(this.z);
        this.rot = f(this.rot);
        this.pitch = f(this.pitch);
        this.roll = f(this.roll);
        this.sx = f(this.sx);
        this.sy = f(this.sy);
        this.sz = f(this.sz);
        this.mesh = u(this.mesh);
        this.billboard = b(this.billboard);
        this.material = u(this.material);
        this.surface = u(this.surface);
        this.pickable = b(this.pickable);
        this.width = f(this.width);
        this.height = f(this.height);
        this.frame = u(this.frame);
        this.tint = u(this.tint);
        this.flags = b(this.flags);
        this.alpha = f(this.alpha);
        this.blend = b(this.blend);
        this.repeatX = f(this.repeatX);
        this.repeatY = f(this.repeatY);
        this.scrollX = f(this.scrollX);
        this.scrollY = f(this.scrollY);
        this.deformKind = b(this.deformKind);
        this.deformAmount = f(this.deformAmount);
        this.deformSpeed = f(this.deformSpeed);
        this.deformPhase = f(this.deformPhase);
    }
}

/** Where a 3D object's mesh id lives: the column `world-3d` declares under this key. */
export const MESH_COLUMN = 'mesh3d';

/**
 * The gather every 3D world shares: per layer, sort the live, visible slots and write an interpolated mesh instance
 * table from the roster's columns. The same shape as the 2D gather — a world supplies only its depth rule — but the
 * pose is the full 3D one: position xyz, yaw/pitch/roll, scale xyz, and the mesh each instance wears. Construct with
 * the roster, the world's layer names and its first global layer index.
 *
 * The depth buffer does not make sorting unnecessary. Opaque meshes are sorted FRONT to BACK so early-z rejects the
 * hidden ones, and the renderer draws transparent ones back to front afterwards. The rule a world hands in is distance
 * from the camera, so both orders come from one number.
 */
export class Gather3d {
    /** One table per layer, in layer order; the same objects every frame, rewritten. */
    readonly tables: Table3d[];
    private keys: number[][];
    /** How to find the mesh id column, called once a frame. It must be looked up rather than cached: the roster REALLOCATES its column arrays when it grows, so a reference taken at attach goes stale. */
    meshOf: (() => Uint32Array | undefined) | null = null;
    /** The same for the billboard flag column. */
    billboardOf: (() => Uint8Array | undefined) | null = null;
    /** And for the material index column. */
    materialOf: (() => Uint32Array | undefined) | null = null;
    /** And for the extended-surface slot column. */
    surfaceOf: (() => Uint32Array | undefined) | null = null;
    /** And for the pickable flag column. */
    pickableOf: (() => Uint8Array | undefined) | null = null;
    /** The mesh instances an aggregate emits are all the same quad; the world sets which. */
    quadMesh = 0;
    /** Set to this frame's frustum planes to drop objects the camera cannot see; null draws everything. */
    planes: Float32Array | null = null;
    /**
     * Each mesh's cull radius at scale 1 (`meshCullRadius`), indexed by mesh id; the world keeps it current as
     * meshes are registered and changed. Null, an id past its end or a 0 entry is culled as a unit mesh.
     */
    radii: Float32Array | null = null;
    /** Objects skipped by the frustum last gather — what culling actually saved. */
    culled = 0;
    private sink: Table3d | null = null; private sinkN = 0; private sinkSlot = 0; private sinkDrawBy = 0; private sinkMaterial = 0;
    private readonly out: InstanceSink3d = {
        add: (x, y, z, w, h, frame, tint, alpha = 1, roll = 0, blend = 0, billboard = 1, dx = 0, dy = 1, dz = 0) => {
            const t = this.sink!, i = this.sinkN++;
            t.ensure(this.sinkN);
            t.order[i] = this.sinkSlot;
            t.x[i] = x; t.y[i] = y; t.z[i] = z;
            // mode 3 orients the quad along a world direction, so rot/pitch carry it instead of an angle
            if (billboard === 3) { t.rot[i] = dx; t.pitch[i] = dy; t.roll[i] = dz; }
            // mode 4 lies in the plane whose normal is dx dy dz: a yaw and a tilt from up (the renderer turns the
            // ground plane by them as it turns a mesh), and the authored roll within the plane
            else if (billboard === 4 && (dx !== 0 || dz !== 0 || dy !== 1)) {
                const l = Math.hypot(dx, dy, dz) || 1;
                t.rot[i] = Math.atan2(-dx, dz); t.pitch[i] = Math.acos(Math.max(-1, Math.min(1, dy / l))); t.roll[i] = roll;
            }
            else { t.rot[i] = 0; t.pitch[i] = 0; t.roll[i] = roll; }
            t.sx[i] = w; t.sy[i] = h; t.sz[i] = 1;
            t.mesh[i] = this.quadMesh; t.billboard[i] = billboard;
            t.material[i] = this.sinkMaterial; t.surface[i] = 0; t.pickable[i] = 0;
            t.frame[i] = frame; t.tint[i] = tint; t.alpha[i] = alpha; t.blend[i] = blend;
            t.flags[i] = this.sinkDrawBy; t.width[i] = w; t.height[i] = h;
        },
    };
    constructor(private readonly r: KernelRoster, readonly layers: ReadonlyArray<LayerName>, readonly first = 0) {
        this.tables = layers.map(l => new Table3d(l));
        this.keys = layers.map(() => []);
    }
    private local(slot: number): number { const i = this.r.layer[slot]! - this.first; return i >= 0 && i < this.tables.length ? i : -1; }
    /** Write depth for every live slot from the world's rule (distance from the camera). */
    resolveDepth(rule: (slot: number) => number): void {
        const r = this.r, n = r.used;
        for (let s = 0; s < n; s++) if (r.isAlive(s) && this.local(s) >= 0) r.depth[s] = r.layer[s]! * LAYER_SPAN + rule(s);
    }
    /** Build this frame's tables: live, visible slots per layer, sorted near→far, interpolated at `alpha`. */
    tables_(alpha: number): ReadonlyArray<InstanceTable> {
        const r = this.r, n = r.used, keys = this.keys, meshOf = this.meshOf?.() ?? null, bbOf = this.billboardOf?.() ?? null, matOf = this.materialOf?.() ?? null, surfOf = this.surfaceOf?.() ?? null, pickOf = this.pickableOf?.() ?? null;
        for (const kk of keys) kk.length = 0;
        const aggs: Map<number, Aggregate> = r.aggregates;
        const planes = this.planes, radii = this.radii;
        this.culled = 0;
        for (let s = 0; s < n; s++) {
            const li = this.local(s);
            if (li < 0 || !r.isVisible(s)) continue;
            if (planes && !aggs.has(s)) {
                // the mesh's own radius about its origin times the object's largest scale holds it however it is
                // turned — exact enough to cull with, and it costs one sphere test rather than a transformed box
                const id = meshOf ? meshOf[s]! : 0, base = radii !== null && id < radii.length ? radii[id]! : 0;
                const rad = (base > 0 ? base : UNIT_MESH_RADIUS) * Math.max(Math.abs(r.sx[s]!), Math.abs(r.sy[s]!), Math.abs(r.sz[s]!));
                if (!sphereVsFrustum(planes, r.x[s]!, r.y[s]!, r.z[s]!, rad)) { this.culled++; continue; }
            }
            keys[li]!.push(s);
        }
        const a = alpha, b = 1 - alpha;
        const hasAgg = aggs.size > 0;
        for (let li = 0; li < this.tables.length; li++) {
            const slots = keys[li]!, t = this.tables[li]!;
            slots.sort((p, q) => r.depth[p]! - r.depth[q]! || r.spawnOrder[p]! - r.spawnOrder[q]!);
            t.ensure(slots.length);
            let i = 0;
            for (let j = 0; j < slots.length; j++) {
                const s = slots[j]!;
                const agg: Aggregate | undefined = hasAgg ? aggs.get(s) : undefined;
                if (agg?.emit3d) {
                    // the aggregate emits in place of its own instance, at its own depth position
                    this.sink = t; this.sinkN = i; this.sinkSlot = s; this.sinkDrawBy = r.drawBy[s]!;
                    this.sinkMaterial = matOf ? matOf[s]! : 0;
                    agg.emit3d(this.out, alpha);
                    i = this.sinkN; this.sink = null;
                    continue;
                }
                t.ensure(i + 1); // aggregate rows may have filled the current capacity
                t.order[i] = s;
                const dx = r.x[s]! - r.px[s]!, dy = r.y[s]! - r.py[s]!, dz = r.z[s]! - r.pz[s]!;
                if (dx * dx + dy * dy + dz * dz > SNAP2) { t.x[i] = r.x[s]!; t.y[i] = r.y[s]!; t.z[i] = r.z[s]!; }   // a respawn is a cut, not a sweep
                else { t.x[i] = r.px[s]! * b + r.x[s]! * a; t.y[i] = r.py[s]! * b + r.y[s]! * a; t.z[i] = r.pz[s]! * b + r.z[s]! * a; }
                // Orientation, not three angles. An upright object — the overwhelming majority — only
                // has a yaw, and blending that one angle is exact, so it takes the cheap path. Anything
                // pitched or rolled goes through the quaternion, because yaw/pitch/roll are not
                // independent near a pitch pole: there they trade against each other, and blending them
                // separately walks the object off the sphere entirely — up to a full 180° swing partway
                // through a step, which reads on screen as the model flipping inside out and snapping back.
                if (r.pitch[s]! === 0 && r.ppitch[s]! === 0 && r.roll[s]! === 0 && r.proll[s]! === 0) {
                    t.rot[i] = lerpAngle(r.prot[s]!, r.rot[s]!, a); t.pitch[i] = 0; t.roll[i] = 0;
                } else {
                    slerpEuler(r.prot[s]!, r.ppitch[s]!, r.proll[s]!, r.rot[s]!, r.pitch[s]!, r.roll[s]!, a, ORI);
                    t.rot[i] = ORI[0]!; t.pitch[i] = ORI[1]!; t.roll[i] = ORI[2]!;
                }
                // a sign flip is a mirror, not a squash: never interpolate scale through zero
                t.sx[i] = (r.psx[s]! < 0) !== (r.sx[s]! < 0) ? r.sx[s]! : r.psx[s]! * b + r.sx[s]! * a;
                t.sy[i] = (r.psy[s]! < 0) !== (r.sy[s]! < 0) ? r.sy[s]! : r.psy[s]! * b + r.sy[s]! * a;
                t.sz[i] = (r.psz[s]! < 0) !== (r.sz[s]! < 0) ? r.sz[s]! : r.psz[s]! * b + r.sz[s]! * a;
                t.mesh[i] = meshOf ? meshOf[s]! : 0;
                t.billboard[i] = bbOf ? bbOf[s]! : 0;
                t.material[i] = matOf ? matOf[s]! : 0;
                t.surface[i] = surfOf ? surfOf[s]! : 0;
                t.pickable[i] = pickOf ? pickOf[s]! : 0;
                t.frame[i] = r.frame[s]!;                        // the atlas frame a textured mesh wears; 0 is the white square
                t.tint[i] = r.tint[s]!; t.alpha[i] = r.alpha[s]!; t.blend[i] = r.blend[s]!; t.flags[i] = r.drawBy[s]!;
                t.width[i] = r.width[s]!; t.height[i] = r.height[s]!;
                i++;
            }
            t.count = i;
        }
        return this.tables;
    }
}

/** A 3D camera's matrices for one frame, plus what the renderer and picking both need from it. */
export interface View3d {
    /** Where the camera is. */
    eye: V3;
    /** What it looks at. */
    target: V3;
    /** World → view. */
    view: Mat4;
    /** View → clip. */
    proj: Mat4;
    /** World → clip. */
    viewProj: Mat4;
    /** Clip → world, for rays and unprojection. */
    invViewProj: Mat4;
    /** The six frustum planes, for culling. */
    planes: Float32Array;
}

/**
 * Build a 3D camera's matrices from the kernel camera's fields. The kernel camera carries
 * `x y z` (the eye), `yaw`/`pitch` (where it looks) and `fov`; a rig writes those, and this
 * turns them into the matrices once a frame. `distance` > 0 orbits: the eye is pulled back
 * that far along the look direction, so `x y z` is the point of interest instead.
 */
export function view3dFrom(cam: { x: number; y: number; z: number; yaw: number; pitch: number; fov: number }, aspect: number, near: number, far: number, distance = 0): View3d {
    const dir = forward(cam.yaw, cam.pitch);
    const eye = distance > 0
        ? { x: cam.x - dir.x * distance, y: cam.y - dir.y * distance, z: cam.z - dir.z * distance }
        : { x: cam.x, y: cam.y, z: cam.z };
    const target = { x: eye.x + dir.x, y: eye.y + dir.y, z: eye.z + dir.z };
    const view = mat4LookAt(eye, target);
    const proj = mat4Perspective(cam.fov * 180 / Math.PI, aspect, near, far);
    const viewProj = mat4Mul(proj, view);
    return { eye, target, view, proj, viewProj, invViewProj: mat4Inverse(viewProj), planes: frustumPlanes(viewProj) };
}

/**
 * Install the 3D camera transform. `toScreen` projects a world point to logical pixels (behind
 * the camera comes back off-screen); `toWorld` returns where the screen point meets the y = 0
 * ground plane, which is what a pointer usually means in a 3D game — `screenRay` is there for
 * everything else.
 */
export function installCamera3d(
    cam: { x: number; y: number; z: number; yaw: number; pitch: number; fov: number; install?(a: unknown, b: unknown, c: unknown): void },
    screen: { width: number; height: number },
    viewOf: () => View3d,
): { toWorld(sx: number, sy: number): { x: number; y: number }; toScreen(wx: number, wy: number, wz?: number): { x: number; y: number }; screenRay(sx: number, sy: number): { origin: V3; dir: V3 } } {
    const toScreen = (wx: number, wy: number, wz = 0): { x: number; y: number } => {
        const p = mat4Project(viewOf().viewProj, { x: wx, y: wy, z: wz });
        // behind the camera the divide flips the sign; report it far off-screen rather than mirrored
        if (p.z < 0 || p.z > 1) return { x: -1e6, y: -1e6 };
        return { x: (p.x * 0.5 + 0.5) * screen.width, y: (0.5 - p.y * 0.5) * screen.height };
    };
    const screenRay = (sx: number, sy: number): { origin: V3; dir: V3 } => {
        const nx = (sx / screen.width) * 2 - 1, ny = 1 - (sy / screen.height) * 2;
        return rayFromNdc(viewOf().invViewProj, nx, ny);
    };
    const toWorld = (sx: number, sy: number): { x: number; y: number } => {
        const { origin, dir } = screenRay(sx, sy);
        if (Math.abs(dir.y) < 1e-6) return { x: origin.x, y: origin.z };       // parallel to the ground: no meeting point
        const t = -origin.y / dir.y;
        if (t < 0) return { x: origin.x, y: origin.z };                        // the ground is behind the camera
        return { x: origin.x + dir.x * t, y: origin.z + dir.z * t };           // x/y here are the ground plane's x/z
    };
    (cam as { install(a: unknown, b: unknown, c: unknown): void }).install?.(toWorld, toScreen, toScreen);
    return { toWorld, toScreen, screenRay };
}
