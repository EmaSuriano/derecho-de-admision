import { game } from './engine.js';

/**
 * Every model the game builds, by name, and the light. main.ts calls this once, before the first scene
 * (docs/make-a-3d-game.md, Models and Light).
 *
 * A plain thing is a primitive and needs nothing here: `game.spawn({ id: 'crate', mesh: 'box', … })`. A thing made of
 * parts that move (a character, a vehicle, a creature) is a model: define it here, then
 * `game.spawn({ id: 'hero', model: 'hero', … })` and `hero.play('walk')`.
 *
 *   game.models.define('hero', { name: 'hero', version: 1, materials: [...], parts: [...], clips: [...] });
 *   game.paint('crate-side', 64, 64, ctx => { ... });   // a picture to wear on a mesh: `texture: 'crate-side'`
 */
export function makeArt(): void
{
    game.render3d.lighting.preset('noon');
}
