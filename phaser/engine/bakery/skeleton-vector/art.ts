import { game } from './engine.js';

/**
 * Every shape the game draws in code, by name. main.ts calls this once, before the first scene, and a thing shows a
 * shape with `game.spawn({ id: 'ship', shape: 'ship', … })` (docs/make-a-vector-game.md, Shapes).
 *
 * A shape from the design's Vector Art page needs nothing here: the file loads with the game pack (`vector-art` in
 * assets.json) and every shape in it spawns by its name. Define here only what the page does not have.
 *
 *   game.shapes.define('ship', [[16, 0], [-12, -10], [-6, 0], [-12, 10]], { color: '#55ccff', width: 2.5, glow: 1 });
 *   game.shapes.define('rock', [[30, 0], [20, 22], [-4, 28], [-26, 14], [-28, -10], [-8, -26], [18, -22]], { color: '#e8e8ff' });
 *
 * Draw a shape pointing right (+x): its `rot` is then the way it points.
 */
export function makeArt(): void
{
}
