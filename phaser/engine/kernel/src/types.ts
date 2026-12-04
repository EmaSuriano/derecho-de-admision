/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
/*
 * Shared primitives and the units every API uses: seconds, radians, world units, y down in 2D, a centre origin, and
 * CSS colour strings at the boundary. The conventions page sets them for the whole engine.
 */

/** Stable, human-legible, kernel-suffixed object id: `enemy-crab-7`. Never reused. */
export type Id = string & { readonly __id: unique symbol };
/** A pack's id as published: `lighting-2d`. */
export type PackId = string;
/** Seconds, as a float. Never milliseconds. */
export type Seconds = number;
/** Radians. Never degrees in an API. */
export type Radians = number;
/** A CSS colour string at the API boundary (`'#ff4444'`, `'red'`, `'hsl(200, 45%, 60%)'`); packed rgba8 inside. */
export type Color = string;
/** A layer name declared by a composed world pack, e.g. `'floor' | 'world' | 'fx'`. */
export type LayerName = string;

/** The kernel's transform columns. 2D worlds ignore z, pitch, roll and sz; 3D worlds use them. */
export interface Transform {
    /** Centre x, world units. */
    x: number;
    /** Centre y, world units. */
    y: number;
    /** z, world units; 3D worlds. */
    z: number;
    /** Rotation in radians: the turn on screen in 2D, the yaw about y in 3D. */
    rot: Radians;
    /** Scale x. */
    sx: number;
    /** Scale y. */
    sy: number;
    /** Pitch in radians about x; 3D worlds. 2D worlds leave it 0. */
    pitch: Radians;
    /** Roll in radians about z; 3D worlds. 2D worlds leave it 0. */
    roll: Radians;
    /** Scale z; 3D worlds. 2D worlds leave it 1. */
    sz: number;
}

/** Column storage types a pack may declare in its `columns`. `rgba8` reads and writes as a CSS colour; `id` is a u32. */
export type ColumnType = 'f32' | 'i32' | 'u8' | 'u32' | 'rgba8' | 'id';
/** A pack's column declaration: column name → storage type. */
export type Columns = Readonly<Record<string, ColumnType>>;

/** The typed array behind a column, indexed by roster slot. */
export type ColumnArray = Float32Array | Float64Array | Int32Array | Uint8Array | Uint16Array | Uint32Array;

/** Cancels something the kernel gave you: a subscription, a timer, a step, a scene disposer. */
export interface Cancel {
    /** Undo it. A second call does nothing. */
    cancel(): void;
    /** True once cancelled. */
    readonly cancelled: boolean;
}
