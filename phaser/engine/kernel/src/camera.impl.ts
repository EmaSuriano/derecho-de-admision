/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { Camera } from './camera.js';
import { wrapDelta, wrapPos, type Wrap } from './wrap.js';

/** The camera record, with the previous step's pose for interpolation. Until a world installs its transform, screen == world. */
export class KernelCamera implements Camera {
    x = 0; y = 0; z = 0; zoom = 1; rot = 0; yaw = 0; pitch = 0; fov = Math.PI / 3; distance = 0;
    private px = 0; private py = 0; private pz = 0; private pzoom = 1;
    private pyaw = 0; private ppitch = 0; private pfov = Math.PI / 3; private pdistance = 0;
    readonly render = { x: 0, y: 0, zoom: 1 };
    readonly render3d = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, fov: Math.PI / 3, distance: 0 };
    shakeX = 0; shakeY = 0; zoomPunch = 1;
    /** A per-step move longer than this, in world units, is a cut rather than motion: it is drawn at once, not swept. */
    snapDistance = 256;
    /** Set by a wrapping world. */
    wrap: Wrap | null = null;
    /** World use, after each step in a wrapping world: bring the camera into range, shifting the previous pose with it. */
    wrapSelf(): void { const W = this.wrap; if (!W) return; const nx = wrapPos(this.x, W.w), ny = wrapPos(this.y, W.h); this.px += nx - this.x; this.x = nx; this.py += ny - this.y; this.y = ny; }
    /** Kernel use, at the start of each fixed step: the current pose becomes the previous one, as the roster's does. */
    rollPrev(): void {
        this.px = this.x; this.py = this.y; this.pz = this.z; this.pzoom = this.zoom;
        this.pyaw = this.yaw; this.ppitch = this.pitch; this.pfov = this.fov; this.pdistance = this.distance;
    }
    /** Kernel use, once per frame before the passes: write `render` and `render3d` at `alpha`, with shake and zoom punch on the 2D one. */
    resolve(alpha: number): void {
        const W = this.wrap;
        const dx = W ? wrapDelta(this.x - this.px, W.w) : this.x - this.px, dy = W ? wrapDelta(this.y - this.py, W.h) : this.y - this.py;
        const dz = this.z - this.pz;
        const jump = Math.hypot(dx, dy, dz) > this.snapDistance;
        const a = jump ? 1 : alpha;
        this.render.x = this.x - dx * (1 - a) + this.shakeX; this.render.y = this.y - dy * (1 - a) + this.shakeY; this.render.zoom = (this.pzoom * (1 - a) + this.zoom * a) * this.zoomPunch;
        const yawDelta = Math.atan2(Math.sin(this.yaw - this.pyaw), Math.cos(this.yaw - this.pyaw));
        this.render3d.x = this.x - dx * (1 - a); this.render3d.y = this.y - dy * (1 - a); this.render3d.z = this.z - dz * (1 - a);
        this.render3d.yaw = this.yaw - yawDelta * (1 - a);
        this.render3d.pitch = this.ppitch * (1 - a) + this.pitch * a;
        this.render3d.fov = this.pfov * (1 - a) + this.fov * a;
        this.render3d.distance = this.pdistance * (1 - a) + this.distance * a;
    }
    snap(x: number, y: number, zoom = this.zoom): void { this.x = this.px = x; this.y = this.py = y; this.zoom = this.pzoom = zoom; }
    /** Move the 3D camera without interpolating. Separate from `snap`, whose third argument is the 2D zoom. */
    snap3d(x: number, y: number, z: number): void {
        this.x = this.px = x; this.y = this.py = y; this.z = this.pz = z;
        this.pyaw = this.yaw; this.ppitch = this.pitch; this.pfov = this.fov; this.pdistance = this.distance;
        this.render3d.x = x; this.render3d.y = y; this.render3d.z = z;
        this.render3d.yaw = this.yaw; this.render3d.pitch = this.pitch;
        this.render3d.fov = this.fov; this.render3d.distance = this.distance;
    }
    project: (wx: number, wy: number) => { x: number; y: number } = (x, y) => ({ x, y });
    bounds: { x: number; y: number; w: number; h: number } | null = null;
    toWorld: (sx: number, sy: number) => { x: number; y: number } = (x, y) => ({ x, y });
    toScreen: (wx: number, wy: number) => { x: number; y: number } = (x, y) => ({ x, y });
    /** World use: install the world's transforms. `project` defaults to the identity. */
    install(toWorld: Camera['toWorld'], toScreen: Camera['toScreen'], project?: Camera['project']): void { this.toWorld = toWorld; this.toScreen = toScreen; if (project) this.project = project; }
}
