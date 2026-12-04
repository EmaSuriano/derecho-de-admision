import { game } from '../engine.js';
import { listen, tapped } from '../input.js';

/**
 * How a game ends: won, lost, or out of time.
 *
 * Usually the result and the score, and the way back. The way back is already here: a tap, Space or Enter plays
 * again (`game.scenes.go('play')`). Add a return to the title if the game wants one.
 *
 * A game that never ends, or ends some other way, can delete this file.
 */
let stopListening = (): void => {};

export const GameOver = {
    name: 'gameover',
    enter(): void {
        const W = game.screen.width, H = game.screen.height;
        game.background.color('#000000');
        game.text('Game over', W / 2, H * 0.42, { size: 56, color: '#ff5a5a', glow: 1.2 });
        game.text('Tap to play again', W / 2, H * 0.55, { size: 28 });
        stopListening = listen();
        game.step('gameover', () => {
            if (game.input.keyPressed('Space') || game.input.keyPressed('Enter') || tapped()) game.scenes.go('play');
        });
    },
    exit(): void {
        stopListening();
    },
};
