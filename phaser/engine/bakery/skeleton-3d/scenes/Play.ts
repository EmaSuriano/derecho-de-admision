import { game } from '../engine.js';
import { listen, swiped, tapped } from '../input.js';

/**
 * The game itself.
 *
 * Build the world when the scene enters: the sky, the ground, the player and everything else, each spawned from its
 * own file in entities/, and the rules stepped with `game.step`. A thing is a mesh or a model:
 * `game.spawn({ id: 'crate', mesh: 'box', x, y, z, size: 1, color: '#c8873a' })`, or
 * `game.spawn({ id: 'hero', model: 'hero', x, y: 0, z })` for one defined in art.ts (docs/make-a-3d-game.md). y is
 * up. The camera looks at a point (`game.rig.focus`) or follows a thing (`game.rig.follow(hero)`). When the game is
 * won or lost, `game.scenes.go('gameover')`.
 *
 * Read the player's input in the step: `game.input.keyDown('ArrowLeft')` while a key is held, and
 * `game.moveDir(right, forward)` to turn the arrows into a direction on the ground as the camera sees it; from
 * input.ts, `tapped()` for the point on the ground under a tap and `swiped()` for a swipe.
 *
 * Everything made here is cleared when the scene is left, so going to 'play' again is a clean restart.
 */
let stopListening = (): void => {};

export const Play = {
    name: 'play',
    enter(): void {
        game.background.gradient('#6fb8ff', '#e6f4ff');
        game.spawn({ id: 'ground', mesh: 'box', x: 0, y: -0.5, z: 0, size: [40, 1, 40], color: '#5fa04e', tags: ['ground'] });
        game.rig.focus(0, 0, 0);
        game.rig.distance = 18;
        game.rig.pitch = 0.7;
        stopListening = listen();
        // The pause and sound buttons, top right, in the engine's icons: the pause menu (Pause.ts) and the sound on
        // and off. The game's own art for them, when the design has it, goes in with `icon` (docs/ui.md).
        game.ui.pauseButton();
        game.ui.muteButton();
        game.step('play', () => {
            if (game.input.keyPressed('Escape') || game.input.keyPressed('KeyP')) { game.scenes.push('pause'); return; }
            const tap = tapped();       // { x, y, z } on the ground, or null
            const swipe = swiped();     // 'up' | 'down' | 'left' | 'right', or null
            if (tap) {
                // the player chose a place, or a thing (game.world3d.pick(tap.screenX, tap.screenY))
            }
            if (swipe) {
                // the player moves, or pushes, that way
            }
        });
    },
    exit(): void {
        stopListening();
    },
};
