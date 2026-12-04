/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
/**
 * Pure 3D maths for the perspective worlds: column-major mat4 (WebGPU NDC,
 * depth 0..1, RIGHT-HANDED, y-UP), the two matrices a camera needs, frustum
 * and ray tests, and the quaternion/euler/direction helpers a pose needs.
 * Every function here is pure and tested headless — no GPU, no roster, no
 * world. `world-3d`, the rigs and picking all stand on it.
 *
 * Conventions, once, so nothing has to guess:
 * - Right-handed, y is UP, and +Z IS FORWARD: a camera at yaw 0 looks along +z, so its right is −x
 *   (`right(0)`). Increasing yaw turns to the RIGHT, which is the mainstream (three.js, most FPS) sense.
 * - yaw turns about y (clockwise seen from above), pitch about x, roll about z.
 * - Rotation composes yaw → pitch → roll.
 * - `forward(yaw, pitch)` is the direction local +Z points after that rotation.
 */

/** A column-major 4x4 matrix as 16 floats (WebGPU NDC, depth 0..1). */
export type Mat4 = Float32Array;
/** A 3D point or vector. */
export interface V3 {
  /** The x component. */
  x: number;
  /** The y component. Up is positive. */
  y: number;
  /** The z component. */
  z: number;
}

/** Creates a V3 from components. All default to 0. */
export function vec3(x = 0, y = 0, z = 0): V3 {
  return { x, y, z };
}

/** Perspective projection (fovY degrees, WebGPU depth range 0..1). */
export function mat4Perspective(fovYDeg: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan((fovYDeg * Math.PI) / 360);
  const m = new Float32Array(16);
  m[0] = f / Math.max(0.0001, aspect);
  m[5] = f;
  m[10] = far / (near - far);
  m[11] = -1;
  m[14] = (near * far) / (near - far);
  return m;
}

/** Orthographic projection (WebGPU depth 0..1) — shadow-map cameras. */
export function mat4Ortho(l: number, r: number, b: number, t: number, near: number, far: number): Mat4 {
  const m = new Float32Array(16);
  m[0] = 2 / (r - l);
  m[5] = 2 / (t - b);
  m[10] = 1 / (near - far);
  m[12] = (l + r) / (l - r);
  m[13] = (b + t) / (b - t);
  m[14] = near / (near - far);
  m[15] = 1;
  return m;
}

/** A view matrix looking from `eye` at `target` (y-up world). */
export function mat4LookAt(eye: V3, target: V3, up: V3 = vec3(0, 1, 0)): Mat4 {
  const fz = norm(sub(eye, target));          // camera forward = +z in view space
  const fx = norm(cross(up, fz));             // camera right
  const fy = cross(fz, fx);                   // camera up
  const m = new Float32Array(16);
  m[0] = fx.x; m[1] = fy.x; m[2] = fz.x;
  m[4] = fx.y; m[5] = fy.y; m[6] = fz.y;
  m[8] = fx.z; m[9] = fy.z; m[10] = fz.z;
  m[12] = -dot(fx, eye);
  m[13] = -dot(fy, eye);
  m[14] = -dot(fz, eye);
  m[15] = 1;
  return m;
}

/** m = a × b (column-major). */
export function mat4Mul(a: Mat4, b: Mat4): Mat4 {
  const m = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      m[c * 4 + r] =
        a[r]! * b[c * 4]! + a[4 + r]! * b[c * 4 + 1]! + a[8 + r]! * b[c * 4 + 2]! + a[12 + r]! * b[c * 4 + 3]!;
    }
  }
  return m;
}

/** Transform a point (w=1) and perspective-divide — for tests + picking. */
export function mat4Project(m: Mat4, p: V3): V3 {
  const x = m[0]! * p.x + m[4]! * p.y + m[8]! * p.z + m[12]!;
  const y = m[1]! * p.x + m[5]! * p.y + m[9]! * p.z + m[13]!;
  const z = m[2]! * p.x + m[6]! * p.y + m[10]! * p.z + m[14]!;
  const w = m[3]! * p.x + m[7]! * p.y + m[11]! * p.z + m[15]! || 1;
  return { x: x / w, y: y / w, z: z / w };
}

/** General 4×4 inverse (column-major, cofactor expansion). Returns identity
 * for a singular input rather than NaNs — callers unproject with it and a
 * degenerate frame should read as "no transform", never as poison. */
export function mat4Inverse(m: Mat4): Mat4 {
  const inv = new Float32Array(16);
  inv[0] = m[5]! * m[10]! * m[15]! - m[5]! * m[11]! * m[14]! - m[9]! * m[6]! * m[15]! + m[9]! * m[7]! * m[14]! + m[13]! * m[6]! * m[11]! - m[13]! * m[7]! * m[10]!;
  inv[4] = -m[4]! * m[10]! * m[15]! + m[4]! * m[11]! * m[14]! + m[8]! * m[6]! * m[15]! - m[8]! * m[7]! * m[14]! - m[12]! * m[6]! * m[11]! + m[12]! * m[7]! * m[10]!;
  inv[8] = m[4]! * m[9]! * m[15]! - m[4]! * m[11]! * m[13]! - m[8]! * m[5]! * m[15]! + m[8]! * m[7]! * m[13]! + m[12]! * m[5]! * m[11]! - m[12]! * m[7]! * m[9]!;
  inv[12] = -m[4]! * m[9]! * m[14]! + m[4]! * m[10]! * m[13]! + m[8]! * m[5]! * m[14]! - m[8]! * m[6]! * m[13]! - m[12]! * m[5]! * m[10]! + m[12]! * m[6]! * m[9]!;
  inv[1] = -m[1]! * m[10]! * m[15]! + m[1]! * m[11]! * m[14]! + m[9]! * m[2]! * m[15]! - m[9]! * m[3]! * m[14]! - m[13]! * m[2]! * m[11]! + m[13]! * m[3]! * m[10]!;
  inv[5] = m[0]! * m[10]! * m[15]! - m[0]! * m[11]! * m[14]! - m[8]! * m[2]! * m[15]! + m[8]! * m[3]! * m[14]! + m[12]! * m[2]! * m[11]! - m[12]! * m[3]! * m[10]!;
  inv[9] = -m[0]! * m[9]! * m[15]! + m[0]! * m[11]! * m[13]! + m[8]! * m[1]! * m[15]! - m[8]! * m[3]! * m[13]! - m[12]! * m[1]! * m[11]! + m[12]! * m[3]! * m[9]!;
  inv[13] = m[0]! * m[9]! * m[14]! - m[0]! * m[10]! * m[13]! - m[8]! * m[1]! * m[14]! + m[8]! * m[2]! * m[13]! + m[12]! * m[1]! * m[10]! - m[12]! * m[2]! * m[9]!;
  inv[2] = m[1]! * m[6]! * m[15]! - m[1]! * m[7]! * m[14]! - m[5]! * m[2]! * m[15]! + m[5]! * m[3]! * m[14]! + m[13]! * m[2]! * m[7]! - m[13]! * m[3]! * m[6]!;
  inv[6] = -m[0]! * m[6]! * m[15]! + m[0]! * m[7]! * m[14]! + m[4]! * m[2]! * m[15]! - m[4]! * m[3]! * m[14]! - m[12]! * m[2]! * m[7]! + m[12]! * m[3]! * m[6]!;
  inv[10] = m[0]! * m[5]! * m[15]! - m[0]! * m[7]! * m[13]! - m[4]! * m[1]! * m[15]! + m[4]! * m[3]! * m[13]! + m[12]! * m[1]! * m[7]! - m[12]! * m[3]! * m[5]!;
  inv[14] = -m[0]! * m[5]! * m[14]! + m[0]! * m[6]! * m[13]! + m[4]! * m[1]! * m[14]! - m[4]! * m[2]! * m[13]! - m[12]! * m[1]! * m[6]! + m[12]! * m[2]! * m[5]!;
  inv[3] = -m[1]! * m[6]! * m[11]! + m[1]! * m[7]! * m[10]! + m[5]! * m[2]! * m[11]! - m[5]! * m[3]! * m[10]! - m[9]! * m[2]! * m[7]! + m[9]! * m[3]! * m[6]!;
  inv[7] = m[0]! * m[6]! * m[11]! - m[0]! * m[7]! * m[10]! - m[4]! * m[2]! * m[11]! + m[4]! * m[3]! * m[10]! + m[8]! * m[2]! * m[7]! - m[8]! * m[3]! * m[6]!;
  inv[11] = -m[0]! * m[5]! * m[11]! + m[0]! * m[7]! * m[9]! + m[4]! * m[1]! * m[11]! - m[4]! * m[3]! * m[9]! - m[8]! * m[1]! * m[7]! + m[8]! * m[3]! * m[5]!;
  inv[15] = m[0]! * m[5]! * m[10]! - m[0]! * m[6]! * m[9]! - m[4]! * m[1]! * m[10]! + m[4]! * m[2]! * m[9]! + m[8]! * m[1]! * m[6]! - m[8]! * m[2]! * m[5]!;
  const det = m[0]! * inv[0] + m[1]! * inv[4] + m[2]! * inv[8] + m[3]! * inv[12];
  if (!det || !Number.isFinite(det)) {
    const id = new Float32Array(16);
    id[0] = id[5] = id[10] = id[15] = 1;
    return id;
  }
  const k = 1 / det;
  for (let i = 0; i < 16; i++) inv[i]! *= k;
  return inv;
}

/** The camera's right/up basis from a view matrix (billboards face with these). */
export function viewBasis(view: Mat4): { right: V3; up: V3 } {
  return {
    right: { x: view[0]!, y: view[4]!, z: view[8]! },
    up: { x: view[1]!, y: view[5]!, z: view[9]! },
  };
}

function sub(a: V3, b: V3): V3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}
function cross(a: V3, b: V3): V3 {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}
function dot(a: V3, b: V3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}
function norm(v: V3): V3 {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}

/**
 * Extract the six frustum planes of a column-major viewProj (WebGPU depth
 * 0..1; works for PERSPECTIVE and ORTHO alike): 24 floats, [a, b, c, d] ×
 * (left, right, bottom, top, near, far), xyz normalised. A point is inside
 * a plane when a·x + b·y + c·z + d ≥ 0. Gribb–Hartmann, near plane from
 * the z ≥ 0 clip (not GL's z ≥ -w).
 */
export function frustumPlanes(m: Mat4): Float32Array {
  const out = new Float32Array(24);
  // Row i of the column-major matrix: (m[i], m[4+i], m[8+i], m[12+i]).
  const set = (p: number, a: number, b: number, c: number, d: number): void => {
    const l = Math.hypot(a, b, c) || 1;
    out[p] = a / l; out[p + 1] = b / l; out[p + 2] = c / l; out[p + 3] = d / l;
  };
  const r = (i: number): [number, number, number, number] => [m[i]!, m[4 + i]!, m[8 + i]!, m[12 + i]!];
  const [x0, y0, z0, w0] = r(0);
  const [x1, y1, z1, w1] = r(1);
  const [x2, y2, z2, w2] = r(2);
  const [x3, y3, z3, w3] = r(3);
  set(0, x3 + x0, y3 + y0, z3 + z0, w3 + w0);   // left   (x ≥ -w)
  set(4, x3 - x0, y3 - y0, z3 - z0, w3 - w0);   // right  (x ≤ +w)
  set(8, x3 + x1, y3 + y1, z3 + z1, w3 + w1);   // bottom
  set(12, x3 - x1, y3 - y1, z3 - z1, w3 - w1);  // top
  set(16, x2, y2, z2, w2);                      // near   (z ≥ 0)
  set(20, x3 - x2, y3 - y2, z3 - z2, w3 - w2);  // far    (z ≤ w)
  return out;
}

/** Sphere-vs-frustum: true when the sphere touches the volume (conservative
 * — corner cases may pass a sphere that is just outside; never culls a
 * visible one). `planes` from frustumPlanes(). */
export function sphereVsFrustum(planes: Float32Array, x: number, y: number, z: number, r: number): boolean {
  for (let p = 0; p < 24; p += 4) {
    if (planes[p]! * x + planes[p + 1]! * y + planes[p + 2]! * z + planes[p + 3]! < -r) return false;
  }
  return true;
}

/** Half the diagonal of a one-unit cube: the corner of every built-in primitive, and the least a mesh is culled with. */
export const UNIT_MESH_RADIUS = Math.sqrt(3) / 2;

/**
 * A mesh's CULL RADIUS at scale 1: the sphere about its origin that holds every vertex. `verts` are interleaved,
 * position first, `stride` floats a vertex (8 for a registered mesh: pos, normal, uv). Times an object's largest
 * |scale| it bounds the object however it is turned, so a cull stays one sphere test whatever size the mesh was
 * authored at. A mesh drawn off to one side of its origin gets a sphere that reaches it, not a tight one.
 *
 * Never less than {@link UNIT_MESH_RADIUS}. Surfaces that move vertices on the GPU (a sway, a bend, a wobble) reach
 * past the vertices registered, and a unit mesh's corner is the slack they have always had, so nothing is culled
 * tighter than a one-unit cube would be.
 */
export function meshCullRadius(verts: ArrayLike<number>, stride = 8): number {
  let r2 = 0;
  for (let i = 0; i + 2 < verts.length; i += stride) {
    const x = verts[i]!, y = verts[i + 1]!, z = verts[i + 2]!, d = x * x + y * y + z * z;
    if (d > r2) r2 = d;
  }
  // a NaN vertex would make every comparison false and leave r2 alone, so this is finite
  return Math.max(UNIT_MESH_RADIUS, Math.sqrt(r2));
}

/**
 * A world-space picking ray from an NDC point (nx, ny in -1..1, y UP) —
 * unproject near and far and take the difference. `invVp` is the inverse
 * of the camera's viewProj (mat4Inverse). Returns unit dir.
 */
export function rayFromNdc(invVp: Mat4, nx: number, ny: number): { origin: V3; dir: V3 } {
  const un = (z: number): V3 => {
    const x = invVp[0]! * nx + invVp[4]! * ny + invVp[8]! * z + invVp[12]!;
    const y = invVp[1]! * nx + invVp[5]! * ny + invVp[9]! * z + invVp[13]!;
    const zz = invVp[2]! * nx + invVp[6]! * ny + invVp[10]! * z + invVp[14]!;
    const w = invVp[3]! * nx + invVp[7]! * ny + invVp[11]! * z + invVp[15]! || 1;
    return { x: x / w, y: y / w, z: zz / w };
  };
  const a = un(0);          // near plane (WebGPU depth 0)
  const b = un(0.999);      // toward far (not 1: w degenerates at infinity)
  const dir = norm(sub(b, a));
  return { origin: a, dir };
}

/** Ray vs sphere: nearest positive hit distance, or null. */
export function raySphere(origin: V3, dir: V3, c: V3, r: number): number | null {
  const oc = sub(origin, c);
  const b = dot(oc, dir);
  const disc = b * b - (dot(oc, oc) - r * r);
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  const t0 = -b - s, t1 = -b + s;
  if (t0 > 1e-6) return t0;
  if (t1 > 1e-6) return t1;   // origin inside the sphere
  return null;
}

/** Ray vs the horizontal plane y = h: hit point, or null (parallel/behind). */
export function rayPlaneY(origin: V3, dir: V3, h: number): V3 | null {
  if (Math.abs(dir.y) < 1e-9) return null;
  const t = (h - origin.y) / dir.y;
  if (t <= 1e-6) return null;
  return { x: origin.x + dir.x * t, y: h, z: origin.z + dir.z * t };
}

/**
 * Ray vs an ORIENTED box (the engine euler order: roll about z, pitch
 * about x, yaw about y — the mesh shader's rotate()): nearest positive hit
 * distance or null. Exact for boxes and a tight proxy for everything else —
 * bounding SPHERES are useless for flat meshes (a ground disc's sphere
 * swallows every click in the scene).
 */
export function rayObb(
  origin: V3, dir: V3, center: V3,
  half: V3, yaw: number, pitch: number, roll: number,
): number | null {
  // Transform the ray into the box's local frame: inverse rotation applied
  // in reverse order (yaw⁻¹, pitch⁻¹, roll⁻¹).
  const rot = (v: V3): V3 => {
    let { x, y, z } = v;
    // Inverse of the mesh shader's yaw rotate (right-hand-turn convention):
    // undo Ry(yaw) with cos(yaw)/sin(yaw) — NOT cos(−yaw) (see transform3d).
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    [x, z] = [x * cy + z * sy, -x * sy + z * cy];
    const cp = Math.cos(-pitch), sp = Math.sin(-pitch);
    [y, z] = [y * cp - z * sp, y * sp + z * cp];
    const cr = Math.cos(-roll), sr = Math.sin(-roll);
    [x, y] = [x * cr - y * sr, x * sr + y * cr];
    return { x, y, z };
  };
  const o = rot(sub(origin, center));
  const d = rot(dir);
  let tMin = -Infinity, tMax = Infinity;
  for (const [oc, dc, hc] of [[o.x, d.x, half.x], [o.y, d.y, half.y], [o.z, d.z, half.z]] as const) {
    if (Math.abs(dc) < 1e-12) {
      if (Math.abs(oc) > hc) return null;      // parallel and outside the slab
      continue;
    }
    const t1 = (-hc - oc) / dc, t2 = (hc - oc) / dc;
    tMin = Math.max(tMin, Math.min(t1, t2));
    tMax = Math.min(tMax, Math.max(t1, t2));
    if (tMin > tMax) return null;
  }
  if (tMax <= 1e-6) return null;               // box behind the ray
  return tMin > 1e-6 ? tMin : tMax;            // origin inside: exit distance
}

/**
 * Ray vs an oriented box derived from a mesh's LOCAL geometry AABB. `pos` +
 * `size` (w,h,d) + euler place a UNIT-fit geometry; `bounds` is that
 * geometry's local AABB (centre + half-extents, unit space). The box is the
 * AABB scaled by `size`, its centre offset rotated into world (mesh euler
 * order: roll·z → pitch·x → yaw·y). With no `bounds`, falls back to the
 * symmetric size/2 cube (only exact for `box`). Nearest positive t or null.
 *
 * This is what makes picking tight for off-centre / thin / multi-part model
 * geometry, whose symmetric w/h/d cube overshoots and swallows clicks behind
 * it.
 */
export function rayObbLocal(
  origin: V3, dir: V3, pos: V3, size: V3, yaw: number, pitch: number, roll: number,
  bounds?: { cx: number; cy: number; cz: number; hx: number; hy: number; hz: number },
): number | null {
  if (!bounds) {
    return rayObb(origin, dir, pos, { x: size.x / 2, y: size.y / 2, z: size.z / 2 }, yaw, pitch, roll);
  }
  let ox = bounds.cx * size.x, oy = bounds.cy * size.y, oz = bounds.cz * size.z;
  const cr = Math.cos(roll), sr = Math.sin(roll);
  [ox, oy] = [ox * cr - oy * sr, ox * sr + oy * cr];
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  [oy, oz] = [oy * cp - oz * sp, oy * sp + oz * cp];
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  // Forward yaw rotate — matches the mesh shader (right-hand-turn convention).
  [ox, oz] = [ox * cy - oz * sy, ox * sy + oz * cy];
  return rayObb(
    origin, dir, { x: pos.x + ox, y: pos.y + oy, z: pos.z + oz },
    { x: bounds.hx * size.x, y: bounds.hy * size.y, z: bounds.hz * size.z }, yaw, pitch, roll,
  );
}

/** A rotation quaternion as [x, y, z, w]. */
export type Quat = [number, number, number, number];   // x, y, z, w

/** Quaternion for the engine euler order: q = qY(yaw) · qX(pitch) · qZ(roll).
 * YAW HANDEDNESS: yaw is CLOCKWISE-from-above — increasing yaw turns to the
 * RIGHT (the mainstream / three.js / FPS sense). That is baked in here by
 * building qY from −yaw (sy is negated); the WGSL rotate(), forward(),
 * lookAtEuler(), physics and picking all share this one sign. */
export function eulerToQuat(yaw: number, pitch: number, roll: number): Quat {
  const cy = Math.cos(yaw / 2), sy = -Math.sin(yaw / 2);   // qY(−yaw): right-hand-turn yaw
  const cp = Math.cos(pitch / 2), sp = Math.sin(pitch / 2);
  const cr = Math.cos(roll / 2), sr = Math.sin(roll / 2);
  // qY · qX · qZ, expanded.
  return [
    sp * cy * cr + cp * sy * sr,
    sy * cp * cr - cy * sp * sr,
    cy * cp * sr - sy * sp * cr,
    cy * cp * cr + sy * sp * sr,
  ];
}

/** Returns the quaternion product a · b: apply b first, then a. */
export function quatMul(a: Quat, b: Quat): Quat {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}

/** Rotate a point by a quaternion (q v q*). */
export function quatRotate(q: Quat, x: number, y: number, z: number): [number, number, number] {
  const [qx, qy, qz, qw] = q;
  // t = 2 q × v
  const tx = 2 * (qy * z - qz * y);
  const ty = 2 * (qz * x - qx * z);
  const tz = 2 * (qx * y - qy * x);
  return [
    x + qw * tx + qy * tz - qz * ty,
    y + qw * ty + qz * tx - qx * tz,
    z + qw * tz + qx * ty - qy * tx,
  ];
}

/** Quaternion → the engine's yaw/pitch/roll (Ry·Rx·Rz): the inverse of {@link eulerToQuat}. At a pitch pole (±π/2) roll is 0 and yaw takes the whole turn. */
export function quatToEuler(q: Quat): [number, number, number] {
  const [x, y, z, w] = q;
  const sinPitch = 2 * (w * x - y * z);
  // Yaw is negated on the way out to match eulerToQuat's qY(−yaw) — the
  // right-hand-turn (clockwise-from-above) convention. Pitch/roll unchanged.
  if (Math.abs(sinPitch) > 0.99999) {
    return [
      -Math.atan2(Math.sign(sinPitch) * 2 * (x * y - w * z), 1 - 2 * (y * y + z * z)),
      sinPitch > 0 ? Math.PI / 2 : -Math.PI / 2,
      0,
    ];
  }
  return [
    -Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y)),
    Math.asin(sinPitch),
    Math.atan2(2 * (x * y + w * z), 1 - 2 * (x * x + z * z)),
  ];
}

/**
 * The engine euler (yaw, pitch, roll) that points an object's local +z along `forward` and its local +y
 * along `up` — the pose a thing riding a curve wants, where `forward` is the tangent and `up` is the
 * frame's normal. `up` need not be perpendicular: the component along `forward` is removed first.
 *
 * It is the way to orient anything on a path — a cart on a rail, a plane on a route, a camera on a dolly
 * — because a path frame gives vectors and every object wears eulers.
 *
 * A frame that INVERTS (a loop) is carried correctly: the normal turns over and the roll follows it,
 * which is what makes a coaster train hang upside down rather than flip its yaw round.
 */
export function eulerFromBasis(
  fx: number, fy: number, fz: number,
  ux: number, uy: number, uz: number,
): [number, number, number] {
  // Orthonormalise: forward wins, up is projected off it, right is their cross.
  const fl = Math.hypot(fx, fy, fz) || 1;
  const f0 = fx / fl, f1 = fy / fl, f2 = fz / fl;
  const d = ux * f0 + uy * f1 + uz * f2;
  let u0 = ux - f0 * d, u1 = uy - f1 * d, u2 = uz - f2 * d;
  const ul = Math.hypot(u0, u1, u2);
  if (ul < 1e-6) {
    // `up` was parallel to `forward`: any perpendicular will do, and the world's y is the least surprising.
    u0 = -f0 * f1; u1 = 1 - f1 * f1; u2 = -f2 * f1;
    const l2 = Math.hypot(u0, u1, u2) || 1;
    u0 /= l2; u1 /= l2; u2 /= l2;
  } else { u0 /= ul; u1 /= ul; u2 /= ul; }
  const r0 = u1 * f2 - u2 * f1, r1 = u2 * f0 - u0 * f2, r2 = u0 * f1 - u1 * f0;

  // Matrix (columns right, up, forward) to quaternion, by the largest-trace branch — the small-angle
  // branches lose all their precision at the half turn a loop's top actually reaches.
  const m00 = r0, m10 = r1, m20 = r2;
  const m01 = u0, m11 = u1, m21 = u2;
  const m02 = f0, m12 = f1, m22 = f2;
  const tr = m00 + m11 + m22;
  let x: number, y: number, z: number, w: number;
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2;
    w = s / 4; x = (m21 - m12) / s; y = (m02 - m20) / s; z = (m10 - m01) / s;
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2;
    w = (m21 - m12) / s; x = s / 4; y = (m01 + m10) / s; z = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2;
    w = (m02 - m20) / s; x = (m01 + m10) / s; y = s / 4; z = (m12 + m21) / s;
  } else {
    const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
    w = (m10 - m01) / s; x = (m02 + m20) / s; y = (m12 + m21) / s; z = s / 4;
  }
  return quatToEuler([x, y, z, w]);
}

/** The minimal parent shape composeChain walks: a world pose plus an optional parent link. */
export interface ParentLike {
  /** The parent's world x position, in world units. */
  x: number;
  /** The parent's world y position, in world units. */
  y: number;
  /** The parent's world z position, in world units. */
  z: number;
  /** The parent's yaw, in radians, clockwise from above. */
  yaw: number;
  /** The parent's pitch, in radians. */
  pitch: number;
  /** The parent's roll, in radians. */
  roll: number;
  /** Uniform child-scale contribution (groups; mesh parents contribute 1). */
  scale?: number;
  /** The next parent up the chain, or null at the root. */
  parent?: ParentLike | null;
}

/**
 * Compose a child's LOCAL pose through its parent chain into world space.
 * Returns world position, world euler (engine order) and the accumulated
 * uniform scale. Guards against cycles (depth cap). Mesh parents contribute
 * position + rotation only — a crate's SIZE never inflates its rider;
 * a parent's `scale` is the deliberate scaling knob.
 */
export function composeChain(
  localX: number, localY: number, localZ: number,
  localYaw: number, localPitch: number, localRoll: number,
  parent: ParentLike | null | undefined,
): { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; scale: number } {
  let x = localX, y = localY, z = localZ;
  let q = eulerToQuat(localYaw, localPitch, localRoll);
  let scale = 1;
  let p = parent ?? null;
  let depth = 0;
  while (p && depth++ < 32) {
    const ps = p.scale ?? 1;
    const pq = eulerToQuat(p.yaw, p.pitch, p.roll);
    const [rx, ry, rz] = quatRotate(pq, x * ps, y * ps, z * ps);
    x = p.x + rx;
    y = p.y + ry;
    z = p.z + rz;
    q = quatMul(pq, q);
    scale *= ps;
    p = p.parent ?? null;
  }
  const [yaw, pitch, roll] = quatToEuler(q);
  return { x, y, z, yaw, pitch, roll, scale };
}

/** Yaw/pitch that aim local +Z at a target (engine rotate order, roll 0):
 * forward(yaw, pitch) = (−cos p · sin y, −sin p, cos p · cos y). */
export function lookAtEuler(
  fromX: number, fromY: number, fromZ: number,
  toX: number, toY: number, toZ: number,
): { yaw: number; pitch: number } {
  const dx = toX - fromX, dy = toY - fromY, dz = toZ - fromZ;
  const len = Math.hypot(dx, dy, dz) || 1;
  // atan2(−dx, dz): yaw increases CLOCKWISE-from-above (turn RIGHT), the
  // inverse of forward()'s −sin y. See eulerToQuat for the convention.
  return { yaw: Math.atan2(-dx, dz), pitch: -Math.asin(dy / len) };
}

/** Unit forward direction for a yaw/pitch (engine rotate order, roll 0) — the
 *  inverse of {@link lookAtEuler}: `forward(yaw, pitch) = (−cos p·sin y, −sin p,
 *  cos p·cos y)`. `+Z` is forward at yaw 0; INCREASING yaw turns to the RIGHT
 *  (mainstream / three.js / FPS). Use it for first-person movement and camera
 *  aim. */
export function forward(yaw: number, pitch = 0): { x: number; y: number; z: number } {
  const cp = Math.cos(pitch);
  return { x: -cp * Math.sin(yaw), y: -Math.sin(pitch), z: cp * Math.cos(yaw) };
}

// ── THE DIRECTION BASIS ──────────────────────────────────────────────────────
//
// Six named directions, so that nothing ever hand-rolls a perpendicular.
//
// WHY THIS EXISTS. `forward()` was the only one, so any game that moved
// SIDEWAYS — strafing, steering, a lane offset, a grid cursor, the position of
// a headlight — had to derive its own right vector. There are two candidates,
// they differ by a sign, and picking the wrong one produces a game whose
// controls are mirrored: no type error, no runtime error, nothing to see in a
// screenshot. Three generated 3D games in a row picked the same wrong one, and
// two of the three were unplayable because of it.
//
// All six are derived from `forward` and the engine's own yaw convention, so
// they cannot disagree with it:
//
//   right(yaw)  = forward(yaw + π/2)      yaw INCREASES to the right
//   up(y, p)    = forward(yaw, p − π/2)   pitch is nose-down positive
//   left/back/down are the negations
//
// At yaw 0, pitch 0 the basis is forward `+Z`, right `−X`, up `+Y` — which is
// the same handedness a camera sees: standing at `+Z` looking at the origin
// (yaw π), `right()` is `+X`, and `+X` is on the right of the screen.

/** Unit BACKWARD direction — the opposite of {@link forward}. Reverse, recoil,
 *  a chase camera's eye offset (`target − forward × distance` is the same thing
 *  as `target + backward × distance`). */
export function backward(yaw: number, pitch = 0): { x: number; y: number; z: number } {
  const f = forward(yaw, pitch);
  return { x: -f.x, y: -f.y, z: -f.z };
}

/** Unit RIGHT direction, HORIZONTAL — the direction increasing `yaw` turns
 *  toward. Strafing, steering, lane offsets and anything mounted on the right
 *  of a body. Pitch is deliberately ignored: a player looking at the sky still
 *  strafes along the ground. `right(0) = (−1, 0, 0)`. */
export function right(yaw: number): { x: number; y: number; z: number } {
  return { x: -Math.cos(yaw), y: 0, z: -Math.sin(yaw) };
}

/** Unit LEFT direction, HORIZONTAL — the opposite of {@link right}.
 *  `left(0) = (1, 0, 0)`. */
export function left(yaw: number): { x: number; y: number; z: number } {
  return { x: Math.cos(yaw), y: 0, z: Math.sin(yaw) };
}

/** Unit UP direction for a yaw/pitch — the body's own up, perpendicular to
 *  {@link forward}. With pitch 0 it is world up `(0, 1, 0)`; nose-down pitch
 *  tips it forward, which is what a banking aircraft or a loop needs. For
 *  "up the screen" in a game with no pitch, use `(0, 1, 0)` directly. */
export function up(yaw: number, pitch = 0): { x: number; y: number; z: number } {
  return forward(yaw, pitch - Math.PI / 2);
}

/** Unit DOWN direction for a yaw/pitch — the opposite of {@link up}. */
export function down(yaw: number, pitch = 0): { x: number; y: number; z: number } {
  const u = up(yaw, pitch);
  return { x: -u.x, y: -u.y, z: -u.z };
}

/**
 * Blend one orientation toward another and write the result back as yaw/pitch/roll.
 *
 * Euler angles cannot be blended one at a time. Away from the pitch poles they are near enough that
 * nobody notices, but at pitch ±π/2 yaw and roll rotate about the SAME axis and only their sum is
 * determined: the decomposition is free to hand back `(yaw, pitch, roll)` or the equally correct
 * `(yaw + π, π − pitch, roll + π)`, and it switches between them as an object crosses the pole.
 * Blending the three numbers separately across that switch sends the object through orientations at
 * neither end — measured at 180° partway through a single step on a cone attached nose-down, which is
 * a model turning inside out and snapping back once or twice a second.
 *
 * So go through the quaternion, where a blend has no seams. Normalised lerp rather than a true slerp:
 * one step of interpolation is a small arc, the two differ by well under a pixel there, and this runs
 * per object per frame. Allocation-free — the caller owns `out`.
 *
 * @param yaw0   Start yaw, radians.   @param pitch0 Start pitch.  @param roll0 Start roll.
 * @param yaw1   End yaw, radians.     @param pitch1 End pitch.    @param roll1 End roll.
 * @param a      Blend factor, 0 at the start orientation and 1 at the end.
 * @param out    Written as `[yaw, pitch, roll]`.
 */
export function slerpEuler(
  yaw0: number, pitch0: number, roll0: number,
  yaw1: number, pitch1: number, roll1: number,
  a: number, out: number[] | Float32Array | Float64Array,
): void {
  // eulerToQuat, expanded so nothing allocates.
  const cy0 = Math.cos(yaw0 / 2), sy0 = -Math.sin(yaw0 / 2), cp0 = Math.cos(pitch0 / 2), sp0 = Math.sin(pitch0 / 2), cr0 = Math.cos(roll0 / 2), sr0 = Math.sin(roll0 / 2);
  let ax = sp0 * cy0 * cr0 + cp0 * sy0 * sr0, ay = sy0 * cp0 * cr0 - cy0 * sp0 * sr0, az = cy0 * cp0 * sr0 - sy0 * sp0 * cr0, aw = cy0 * cp0 * cr0 + sy0 * sp0 * sr0;
  const cy1 = Math.cos(yaw1 / 2), sy1 = -Math.sin(yaw1 / 2), cp1 = Math.cos(pitch1 / 2), sp1 = Math.sin(pitch1 / 2), cr1 = Math.cos(roll1 / 2), sr1 = Math.sin(roll1 / 2);
  const bx = sp1 * cy1 * cr1 + cp1 * sy1 * sr1, by = sy1 * cp1 * cr1 - cy1 * sp1 * sr1, bz = cy1 * cp1 * sr1 - sy1 * sp1 * cr1, bw = cy1 * cp1 * cr1 + sy1 * sp1 * sr1;

  // q and −q are the same orientation; take whichever end is on the near side, or the blend goes the long way round.
  if (ax * bx + ay * by + az * bz + aw * bw < 0) { ax = -ax; ay = -ay; az = -az; aw = -aw; }

  const b = 1 - a;
  let x = ax * b + bx * a, y = ay * b + by * a, z = az * b + bz * a, w = aw * b + bw * a;
  const len = Math.hypot(x, y, z, w);
  if (len < 1e-8) { x = bx; y = by; z = bz; w = bw; } else { const inv = 1 / len; x *= inv; y *= inv; z *= inv; w *= inv; }

  // quatToEuler, expanded.
  const sinPitch = 2 * (w * x - y * z);
  if (Math.abs(sinPitch) > 0.99999) {
    out[0] = -Math.atan2(Math.sign(sinPitch) * 2 * (x * y - w * z), 1 - 2 * (y * y + z * z));
    out[1] = sinPitch > 0 ? Math.PI / 2 : -Math.PI / 2;
    out[2] = 0;
    return;
  }
  out[0] = -Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y));
  out[1] = Math.asin(sinPitch);
  out[2] = Math.atan2(2 * (x * y + w * z), 1 - 2 * (x * x + z * z));
}
