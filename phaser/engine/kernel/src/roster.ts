/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { Aggregate } from './render.js';
import type { PackId, Columns, ColumnArray, Id, LayerName, Transform } from './types.js';

/** normal: over · add: light sums · multiply: darken by the texture · screen: lighten · subtract: cut light. */
export type BlendMode = 'normal' | 'add' | 'multiply' | 'screen' | 'subtract';
/** Blend modes by index, as the instance table's `blend` column stores them. */
export const BLEND_MODES: ReadonlyArray<BlendMode> = ['normal', 'add', 'multiply', 'screen', 'subtract'];
/**
 * wave: a left-anchored cloth ripple · sway: a bottom-anchored pendulum bend · flip: a fake-3D card flip about the
 * vertical axis · jelly: a volume-preserving squash wobble. Any other string is a CUSTOM deformer a `deform-*` pack
 * registered under the registry kind `'deform'` (a `DeformDef`); an unregistered name throws at spawn or assignment.
 */
export type DeformKind = 'none' | 'wave' | 'sway' | 'flip' | 'jelly' | (string & {});
/** The built-in deform kinds by index, as the instance table's `deformKind` column stores them. Custom definitions take indices from `DEFORM_CUSTOM_BASE` in registration order. */
export const DEFORM_KINDS: ReadonlyArray<DeformKind> = ['none', 'wave', 'sway', 'flip', 'jelly'];
/** The `deformKind` index of the first registered custom `DeformDef`; the second is this plus one, and so on. */
export const DEFORM_CUSTOM_BASE = 16;
/**
 * The `flip` deformer's facing at a moment: above 0 the front shows, below 0 the grid is mirrored and the BACK
 * should show — swap `h.frame` on the sign change for a two-sided card. `time` is the sim clock (`game.clock.time`).
 */
export function deformFacing(d: { speed: number; phase: number }, time: number): number { return Math.cos(d.phase + d.speed * time * Math.PI * 2); }
/** An object's vertex deformation, live on the handle. */
export interface DeformState {
    /** Which deformation; 'none' is a plain quad. */
    kind: DeformKind;
    /** Strength: WORLD UNITS for `wave` (ripple height), `sway` (lean) and a custom kind such as `curl` (cylinder radius); a FRACTION of the size for `jelly` (0.13 is a lively wobble); ignored by `flip`. Default 8. */
    amount: number;
    /** Cycles per second. Default 1. */
    speed: number;
    /** Phase offset in radians, so neighbours do not move in step. Default 0. */
    phase: number;
}
/*
 * The roster is the single ground truth of what exists: everything on stage is a roster object. Storage is
 * structure-of-arrays: one typed array per column, indexed by slot, with `prev` columns rolled at each fixed step for
 * interpolation. Packs declare their own columns and the kernel allocates them alongside its own. Slots are
 * free-listed and reused; ids and handles never are.
 */

/** One object, as game code holds it: getters and setters straight into the roster's columns at its slot. */
export interface Handle {
    /** `<spec.id>-<n>`, unique for the life of the game. */
    readonly id: Id;
    /** The pack that spawned it (a pack sets `owner` in the spec), or `'game'`. */
    readonly owner: PackId;
    /** Its tags; `tagged()` indexes them. */
    readonly tags: ReadonlySet<string>;
    /** False once killed; the handle is then inert: reads give the last values, and writes are an error in dev and ignored otherwise. */
    readonly alive: boolean;
    /** True while the scene that spawned it is suspended beneath a pushed scene: it still draws, but is out of every query. */
    readonly frozen: boolean;

    // curr — what the sim writes
    /** Centre x, world units. Default 0. Non-finite writes throw in dev. */
    x: number;
    /** Centre y, world units. Default 0. */
    y: number;
    /** z, world units; 3D worlds. Default 0. */
    z: number;
    /** Rotation in radians. Default 0. */
    rot: number;
    /** The same number as `rot`, by the name 3D code uses: the turn about y, radians; 0 faces +z. */
    yaw: number;
    /** Scale x; negative mirrors. Default 1. */
    sx: number;
    /** Scale y; negative mirrors. Default 1. */
    sy: number;
    /** 3D worlds: pitch about x, radians. Default 0. */
    pitch: number;
    /** 3D worlds: roll about z, radians. Default 0. */
    roll: number;
    /** 3D worlds: scale z; negative mirrors. Default 1. */
    sz: number;
    /** Width in world units; scale multiplies on top. Default: its picture's width (32 with no picture). Setting it fixes the size. */
    width: number;
    /** Height in world units; scale multiplies on top. Default: its picture's height (32 with no picture). Setting it fixes the size. */
    height: number;
    /** Uniform scale: reads `sx`, sets `sx`, `sy` and `sz` together (`sz` only matters in a 3D world). */
    scale: number;
    /** The transform at the start of this fixed step; the world draws prev→current at the clock's alpha. */
    readonly prev: Readonly<Transform>;
    /** Make `prev` equal the current transform, so this step's change is NOT interpolated: a teleport, a re-layout, a resize. The next step interpolates again. */
    snap(): void;

    /** The layer it draws in, one the composed world declares. An unknown name throws in dev and lands on the first layer otherwise. */
    layer: LayerName;
    /** Its draw depth, written every frame by the world from its layer and the world's rule (y, z, distance). Never set it. */
    readonly depth: number;
    /** Drawn at all. Default true. */
    visible: boolean;
    /**
     * The engine-wide frame number (every picture's frames share one numbering), not a frame of its own picture:
     * use `setFrame(i)` for that. Default 0. Most code never needs the number.
     */
    frame: number;
    /**
     * The picture it shows, by name: one painted with `game.paint`, pixel art from `game.pixels`, or a loaded file's
     * key. Null for a plain rectangle. Setting it shows that picture's first frame; a sprite whose size was never
     * given takes the new picture's size.
     */
    texture: string | null;
    /** Show frame `frame` (default 0) of the picture named `key`. Throws for an unknown key. */
    setTexture(key: string, frame?: number): void;
    /** Show frame `index` of its own picture: 0 is the picture's first (`setFrame(1)` on a two-frame button shows it pressed). */
    setFrame(index: number): void;
    /** Play an animation declared at spawn (`anims`); calling it every step does not restart it. */
    play(name: string): void;
    /** Remove it from the game. The same as `kill()`. */
    destroy(): void;
    /**
     * Remove it from the game, at once: it leaves every query and its slot is free for the next spawn. The `kill`
     * signal and `scene.kill` hook follow at the end of the step. The handle then reads its last values. Killing a
     * dead handle this way does nothing.
     */
    kill(): void;
    /** CSS colour string; stored packed, read back as hex. Default '#ffffff'. */
    tint: string;
    /** The same as `tint`, by the name a mesh or a shape uses: the colour it is drawn in. */
    color: string;
    /** Opacity 0..1, multiplied with the tint's alpha. Default 1. */
    alpha: number;
    /** How this object's pixels combine with what is beneath. Default 'normal'. */
    blend: BlendMode;
    /** Texture repeats across the quad's width (1 = the frame once) — a TileSprite is a sprite with these set. Default 1. */
    repeatX: number;
    /** Texture repeats across the quad's height. Default 1. */
    repeatY: number;
    /** UV scroll offset x in frame fractions. Default 0. */
    scrollX: number;
    /** UV scroll offset y in frame fractions. Default 0. */
    scrollY: number;
    /** Vertex deformation: the quad becomes a 24×64 grid displaced in the vertex stage. `kind: 'none'` is a plain quad. */
    readonly deform: DeformState;
    /**
     * Who draws this object: 0 (default) is the backend's own sprite pass; any other value is the id of a DRAWER a
     * pack registered (registry kind `'drawer'`), which the backend calls for this object's run — in its sorted
     * place, not on top. The effects pack sets it on objects with an `fx` bag. Game code reads it; packs write it.
     */
    drawBy: number;

    /** Present on one-object-many-instances systems (particles, tilemaps): set with `roster.aggregate(h, …)`. */
    readonly aggregate: { readonly count: number } | null;
    /** Per-object game state — velocity, hp, a timer. Declared at spawn (`data: { vx: 0 }`), typed from it, snapshotted with the object. Never keep a Map beside the roster. */
    readonly data: Record<string, unknown>;
}

/** A spawn is data. Kinds that recur are plain templates spread into it. */
export interface SpawnSpec {
    /** Human-legible prefix; the kernel suffixes it: `enemy-crab` → `enemy-crab-7`. */
    id: string;
    /** Tags to index it under. */
    tags?: ReadonlyArray<string>;
    /** Centre x, world units. Default 0. */
    x?: number;
    /** Centre y, world units. Default 0. */
    y?: number;
    /** z, world units. Default 0. */
    z?: number;
    /** Rotation in radians. Default 0. */
    rot?: number;
    /** The same as `rot`, by the name 3D code uses (`rot` wins when both are given). */
    yaw?: number;
    /** Scale x. Default 1. */
    sx?: number;
    /** Scale y. Default 1. */
    sy?: number;
    /** 3D worlds: pitch in radians about x. Default 0. */
    pitch?: number;
    /** 3D worlds: roll in radians about z. Default 0. */
    roll?: number;
    /** 3D worlds: scale z. Default 1. */
    sz?: number;
    /** Width in world units. Default: the picture's width, or the height's share of it when only `height` is given (32 with no picture). */
    width?: number;
    /** Height in world units. Default: the picture's height, or the width's share of it when only `width` is given (32 with no picture). */
    height?: number;
    /** Uniform scale on top of the size; sets `sx`, `sy` and `sz` (an explicit one wins). Default 1. */
    scale?: number;
    /** The picture to show, by name (`game.paint`, `game.pixels`, or a loaded file's key). `frame` is then a frame of it (default 0). */
    texture?: string;
    /** A layer the composed world declares; an unknown name throws in dev. Default: the first layer. */
    layer?: LayerName;
    /** The global frame index, or with `texture` a frame of that picture. Default 0, the white square. */
    frame?: number;
    /** CSS colour. Default '#ffffff'. */
    tint?: string;
    /** The same as `tint` (`tint` wins when both are given). */
    color?: string;
    /** Opacity 0..1. Default 1. */
    alpha?: number;
    /** Blend mode; an unknown one throws. Default 'normal'. */
    blend?: BlendMode;
    /** Texture repeats, one number for both axes or per axis. Default 1. */
    uvRepeat?: { x: number; y: number } | number;
    /** UV scroll offset in frame fractions. Default 0. */
    uvScroll?: { x: number; y: number };
    /** Vertex deformation; defaults amount 8 (world units), speed 1, phase 0. An unknown kind (built-in or a composed `deform-*` pack's name) throws. */
    deform?: { kind: DeformKind; amount?: number; speed?: number; phase?: number };
    /** Drawn at all. Default true. */
    visible?: boolean;
    /** Per-object game state. `h.data` is typed from this literal. */
    data?: Record<string, unknown>;
    /** Per-pack data under the pack's key, typed by the pack's columns. Packs extend this. */
    [packKey: string]: unknown;
}

/** A live view over one pack's columns for a slot range — what a pack's step reads. */
export interface ColumnView<C extends Columns> {
    /** Live slots in the view. */
    readonly count: number;
    /** The slot index of each live object, `count` long. */
    readonly slots: Uint32Array;
    /** One typed array per declared column, indexed by slot (not by position in `slots`). */
    readonly cols: { readonly [K in keyof C]: ColumnArray };
}

/** The roster: spawn, kill, and every query over what exists. */
export interface Roster {
    /** Spawn the kernel's columns only — no other pack's spawn data. Packs use `kernel.spawn` for the full call. Returns a live handle; the `spawn` signal and `scene.spawn` hook follow at the end of the step. */
    spawn(spec: SpawnSpec): Handle;
    /** Kill at once, as `h.kill()` does. Killing a dead handle this way throws in dev. */
    kill(h: Handle): void;
    /** By full id, or by spawn prefix when exactly one live object has it; two or more throws in dev. Undefined when none. */
    byId(id: Id | string): Handle | undefined;
    /** The live handle in a slot (an instance table's `order` entry); undefined when the slot is free. For packs that walk a table back to its objects. */
    bySlot(slot: number): Handle | undefined;
    /** Every live object with the tag, from an index. Objects of a suspended scene are left out. The query IS the list — never keep a second one. */
    tagged(tag: string): Iterable<Handle>;
    /**
     * Every live object within `radius` of a point: its bounding circle (half its scaled diagonal) reaches it. From a
     * spatial hash shared by collision, picking and AI. The hash files objects where they were at the first query after
     * each step began (or after a spawn or kill); the distance test uses where they are now, so only an object moved
     * more than a 64-unit cell since then can be missed. Across the wrap seam in a wrapping world. Suspended scenes'
     * objects are left out.
     */
    near(x: number, y: number, radius: number): Iterable<Handle>;
    /** Every live object whose box (its scaled size) overlaps the rect (top-left x/y, w×h), from the same hash as `near` and across the wrap seam. */
    inRect(x: number, y: number, w: number, h: number): Iterable<Handle>;
    /** Picking: the visible object whose box holds a world point, front-most by depth (the newest on a tie), of those `accept` takes (all of them when it is left out). */
    at(x: number, y: number, accept?: (h: Handle) => boolean): Handle | undefined;
    /** Live objects, including suspended scenes'. */
    readonly count: number;
    /** Every live, non-suspended object. Suspended scenes' objects are on stage but out of every query. */
    all(): Iterable<Handle>;

    /** Set by a wrapping world: queries, collision and drawing all measure across the seam. Game code reads it, never sets it. */
    readonly wrap: { readonly w: number; readonly h: number } | null;
    /** Make `h` an aggregate: one object, many instances, emitted by the world's gather inside the camera view. `null` clears. */
    aggregate(h: Handle, a: Aggregate | null): void;
    /** A pack's raw columns, by its id or its column key, with the slots of every live object not in a suspended scene. Throws for a pack with no columns. */
    columns<C extends Columns>(pack: PackId): ColumnView<C>;
}
