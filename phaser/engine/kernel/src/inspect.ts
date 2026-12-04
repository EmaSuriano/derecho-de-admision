/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { Handle } from './roster.js';

/**
 * `game.inspect()`: the game at this moment as plain data, for a tool to read and an agent to reason about —
 * every object with its picture, place, size and state, the scenes, the clock, the input and the loads, plus
 * whatever each composed pack knows (the text a label shows, a button's state, the music playing).
 * Everything in it is a copy; changing it changes nothing in the game.
 */
export interface Inspection {
    /** What the target matched: `scene` with no target, else `object`, `tag`, `layer`, `asset`, `pack`, `point` or `none`. */
    match: 'scene' | 'object' | 'tag' | 'layer' | 'asset' | 'pack' | 'point' | 'none';
    /** The target as given. */
    target: string | null;
    /** Simulation time, steps run, and whether the clock is paused or held. */
    clock: { time: number; frame: number; step: number; timeScale: number; paused: boolean; held: boolean };
    /** The logical screen size, in pixels. */
    screen: { width: number; height: number };
    /** The scene stack, bottom to top, and the scenes suspended beneath another. */
    scenes: { current: string; stack: string[]; suspended: string[] };
    /** The camera's position and zoom: a 2D world object at the camera's x, y is drawn at the centre of the screen. A 3D world's camera also has its z, yaw, pitch and distance (when any is set). */
    camera: { x: number; y: number; zoom: number; rot: number; z?: number; yaw?: number; pitch?: number; distance?: number };
    /** What input the game has now: keys held, pointers down, and seconds of input still ignored after a scene change. */
    input: { keys: string[]; pointers: { x: number; y: number; down: boolean }[]; ignoring: number };
    /** Loading: true while a fetch is in flight, how far it has got (0..1, 1 when idle), and the files that failed for good, with why. */
    assets: { loading: boolean; progress: number; failed: { key: string; error: string }[] };
    /** Whether the game can be played yet (`game.isReady`): false while it loads, and a host shows "loading". */
    ready: boolean;
    /** The game's own state, as `inspect.state` registered it (the level, lives, score), in plain values. Left out when none is registered. */
    state?: unknown;
    /** The objects matched (every live one for the scene), back to front as drawn. */
    objects: InspectedObject[];
    /** The asset the target named: its kind, frames, size, and which live objects show it. */
    asset?: InspectedAsset;
    /** What each composed pack reports about itself, by its name: `sound`, `ui`, `text`… Only the named pack for a pack target. */
    packs: Record<string, unknown>;
}

/** One object, as `inspect` reports it. Positions are its centre, sizes as drawn (scale applied). */
export interface InspectedObject {
    /** Its id, `frog-3`. */ id: string;
    /** The pack that spawned it, or `game`. */ owner: string;
    /** Its tags. */ tags: string[];
    /** The scene that owns it ('' before any scene). */ scene: string;
    /** Its layer. */ layer: string;
    /** Centre x. */ x: number;
    /** Centre y. */ y: number;
    /** z, in a 3D world (left out when 0). */ z?: number;
    /** Width as drawn: `width × |sx|`. */ width: number;
    /** Height as drawn: `height × |sy|`. */ height: number;
    /** Rotation, radians. */ rot: number;
    /** Scale; a negative one mirrors. */ sx: number;
    /** Scale y. */ sy: number;
    /** Drawn this frame: visible, not hidden by an opaque scene above, and not fully transparent. */ shown: boolean;
    /** Its `visible` flag. */ visible: boolean;
    /** Opacity. */ alpha: number;
    /** Tint, as hex. */ tint: string;
    /** The picture: the strip key, with `[n]` for a frame past the first: `frog-hop[2]`. `white` is the plain square. */ image: string;
    /** The animation playing, if any. */ anim?: { name: string; done: boolean };
    /** True while its scene is suspended beneath another. */ frozen?: boolean;
    /** Its `data`, as plain values. */ data?: Record<string, unknown>;
    /** What packs know about it, by pack name: `text: { text, size }`, `ui: { kind, text, disabled }`. */ [pack: string]: unknown;
}

/** An asset by key, from `inspect('<key>')`. */
export interface InspectedAsset {
    /** The key. */ key: string;
    /** `image` for a picture or sprite strip in the atlas; else the loader's kind (`audio`, `json`, `font`…). */ kind: string;
    /** For a picture: its frames and the size of one, in texture pixels. */ frames?: { first: number; count: number; width: number; height: number };
    /** Live objects showing it. */ users: string[];
    /** Why it failed to load, when it did. */ failed?: string;
}

/**
 * A pack's part of an inspection, registered under the registry kind `'inspect'`: the pack's own state, and
 * what it knows about the objects it made. The kernel never imports a pack; this is how it learns the text a
 * paragraph shows or the label on a button.
 */
export interface InspectorDef {
    /** The name it reports under, in `packs` and on objects: `sound`, `ui`, `text`. */
    name: string;
    /** The pack's own state, as plain values: the music playing, the sounds played lately. */
    describe?(): unknown;
    /** What it knows about one object, as plain values; undefined for an object that is not its own. */
    object?(h: Handle): Record<string, unknown> | undefined;
}

/** `game.inspect`: the inspection, and the call that registers the game's own state for it. */
export interface InspectFn {
    /** Inspect the whole game, or only what `target` names: an id or id prefix, a tag, a layer, an asset key, a pack, or a point in world units. */
    (target?: string | { x: number; y: number }): Inspection;
    /**
     * Register what the game knows about the run, read fresh at every inspection: `game.inspect.state(() => run)`, with
     * the run's state in one object (level, lives, score, power-ups, difficulty). A host, a reviewer's change request
     * and an agent checking a build then read "level 14, 1 life, score 8400" from the game itself rather than from
     * its labels. One reader at a time: a second call replaces the first, and null removes it. A reader that throws
     * reports the error as the state.
     */
    state(read: (() => unknown) | null): void;
}

/** What `game.advance` reports when it has run. */
export interface Advanced {
    /** Frames run and drawn. */ frames: number;
    /** Fixed steps run. */ steps: number;
    /** Simulation time after it, seconds. */ time: number;
    /** Real seconds spent waiting for files to load, while game time stood still. */ waited: number;
    /** The top scene after it. */ scene: string;
}

/** Options for `game.advance`. */
export interface AdvanceOptions {
    /**
     * Frames to draw per second of game time. Default 10: six fixed steps a frame at 60 Hz. More shows motion
     * between steps; fewer runs faster. The fixed step never changes, so the game plays the same either way.
     */
    fps?: number;
    /**
     * While files load, `'wait'` (the default) stands game time still until they land, as if the network were
     * instant; `'run'` plays on through the load, as a slow network would.
     */
    loads?: 'wait' | 'run';
}
