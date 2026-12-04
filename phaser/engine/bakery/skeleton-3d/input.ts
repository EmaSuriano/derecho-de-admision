import { game } from './engine.js';

/**
 * Taps and swipes, for a game a phone plays. Keys need nothing here: read `game.input.keyDown('ArrowLeft')` or
 * `game.input.keyPressed('Space')` in a step, and turn arrows into a direction on the ground with
 * `game.moveDir(right, forward)` (docs/make-a-3d-game.md, Input).
 *
 * Gestures arrive between steps: `listen()` keeps the latest of each until a step reads it with `tapped()` or
 * `swiped()`. Call `listen()` in a scene's enter() and what it returns in that scene's exit(). Delete this file if
 * the game has no use for it.
 */

export type Direction = 'up' | 'down' | 'left' | 'right';

let swipe: Direction | null = null;
let tap: { x: number; y: number; z: number; screenX: number; screenY: number } | null = null;

/** Hear taps and swipes until the returned function is called. */
export function listen(): () => void
{
    const gestures = game.input.gestures('world', {
        onSwipe: e => { swipe = e.direction; },
        onTap: e => {
            const at = game.world3d.groundAt(e.x, e.y, 0);
            if (at) tap = { ...at, screenX: e.x, screenY: e.y };
        },
    });
    return () => { gestures.cancel(); swipe = null; tap = null; };
}

/**
 * Where the player tapped or clicked since this was last read, as the point on the ground (y = 0) under it, with the
 * screen point it came from, or null. `game.world3d.pick(t.screenX, t.screenY)` is the thing under it.
 */
export function tapped(): { x: number; y: number; z: number; screenX: number; screenY: number } | null
{
    const at = tap;
    tap = null;
    return at;
}

/** The way the player swiped since this was last read, as seen on screen, or null. */
export function swiped(): Direction | null
{
    const way = swipe;
    swipe = null;
    return way;
}
