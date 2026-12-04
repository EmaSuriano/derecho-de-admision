/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { Handle } from './roster.js';
import type { Targets } from './verbs.js';
import type { Color, Radians, Seconds } from './types.js';

// The verbs are plain functions, so they reach the game through these bindings, which `createGame` sets. One page
// holds one live game: a second `createGame` rebinds them to itself.
let afterFn: ((s: Seconds, fn: () => void) => void) | null = null;
let playFn: ((h: Handle, anim: string, hold: boolean) => void) | null = null;
/** Kernel use: bind the verbs to a game's scheduler (`tint`'s `for`) and animation player (`play`). `createGame` calls it. */
export function bindVerbs(after: (s: Seconds, fn: () => void) => void, play: (h: Handle, anim: string, hold: boolean) => void): void { afterFn = after; playFn = play; }

/** Verbs skip dead handles: a signal record about an object that died this step is ordinary, not a fault. (Direct property writes on a dead handle are still a dev error.) */
function each(t: Targets, fn: (h: Handle) => void): void {
    if ((t as Handle).id !== undefined && !(Symbol.iterator in (t as object))) { if ((t as Handle).alive) fn(t as Handle); return; }
    for (const h of t as Iterable<Handle>) if (h.alive) fn(h);
}
/** Move by `dx`, `dy` world units. The move is interpolated like any other write; use `teleport` for a cut. */
export function move(t: Targets, dx: number, dy: number): void { each(t, h => { h.x += dx; h.y += dy; }); }
/** Set the centre to `x`, `y` in world units. Interpolated from where it was; use `teleport` for a cut. */
export function moveTo(t: Targets, x: number, y: number): void { each(t, h => { h.x = x; h.y = y; }); }
/** Move to `x`, `y` without interpolating: a wrap, a respawn, a cut. A jump of more than 256 units snaps on its own; this is for shorter ones that must not sweep. */
export function teleport(t: Targets, x: number, y: number): void { each(t, h => { (h as unknown as { __teleport(x: number, y: number): void }).__teleport(x, y); }); }
/** Turn by `by` radians (clockwise on screen in a y-down 2D world). */
export function rotate(t: Targets, by: Radians): void { each(t, h => { h.rot += by; }); }
/** Multiply `sx` and `sy` by `by`. `sz` is left alone; set `h.scale` for a uniform 3D scale. */
export function scale(t: Targets, by: number): void { each(t, h => { h.sx *= by; h.sy *= by; }); }
/**
 * Set the tint to a CSS colour. With `{ for: seconds }` the previous tint comes back after that much game time (a hit
 * flash), unless something else has changed the tint in the meantime. The restore is a scene timer, so it pauses with
 * the game and is cancelled if the scene exits first.
 */
export function tint(t: Targets, color: Color, opts: { for?: Seconds } = {}): void {
    each(t, h => {
        // Compared as read back (`#rrggbb`), so `'red'` or `'#f44'` is restored as surely as its hex.
        const was = h.tint; h.tint = color; const set = h.tint;
        if (opts.for !== undefined && afterFn) afterFn(opts.for, () => { if (h.alive && h.tint === set) h.tint = was; });
    });
}
/** Set `visible` to true. */
export function show(t: Targets): void { each(t, h => { h.visible = true; }); }
/** Set `visible` to false. A hidden object stays in queries and keeps simulating; it is only not drawn. */
export function hide(t: Targets): void { each(t, h => { h.visible = false; }); }
/** Add tags; `roster.tagged` finds the object under each from now on. */
export function tag(t: Targets, ...tags: string[]): void { each(t, h => { for (const g of tags) (h as unknown as { __addTag(g: string): void }).__addTag(g); }); }
/** Remove tags. Removing a tag the object does not have is harmless. */
export function untag(t: Targets, ...tags: string[]): void { each(t, h => { for (const g of tags) (h as unknown as { __removeTag(g: string): void }).__removeTag(g); }); }
/**
 * Play the animation `anim` declared at spawn (`anims`). Calling it every step does not restart one already playing.
 * `hold: true` plays it once and stops on its last frame (`game.anim(h).done` turns true). A name the object did not
 * declare goes to the packs that animate objects themselves (a model's clips); if none plays it, it throws in dev.
 */
export function play(t: Targets, anim: string, opts: { hold?: boolean } = {}): void { each(t, h => playFn?.(h, anim, opts.hold ?? false)); }
let killFn: ((h: Handle) => void) | null = null;
/** Kernel use: bind `kill` to a game's roster. `createGame` calls it. */
export function bindKill(k: (h: Handle) => void): void { killFn = k; }
/** Remove from the game, as `h.kill()` does. Dead handles are skipped, so killing twice is harmless here. */
export function kill(t: Targets): void { each(t, h => { if (h.alive) killFn?.(h); }); }
