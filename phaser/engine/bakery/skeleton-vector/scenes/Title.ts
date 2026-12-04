import { game } from '../engine.js';
import assets from '../assets.json';
import { listen, tapped } from '../input.js';

/**
 * The title screen: the first thing the player sees.
 *
 * Usually the game's name (or its logo, if it has one), its title art and music, and the way in. The way in is
 * already here: a tap anywhere, Space or Enter goes to 'play'. Make it a button or a menu if the game wants one.
 *
 * Everything this screen shows comes from the 'title' pack in assets.json, or is painted in art.ts. The 'game' pack
 * is still loading while the title is up, so the way in waits for it: it only waits if the player is quicker than
 * the download.
 *
 * A game that drops straight into play can delete this file and go to 'play' from main.ts.
 */
const NAME = 'Game';
let stopListening = (): void => {};

/**
 * A title screen designed on phaser.io arrives as a file in the 'title' pack (`title-screen`). With the
 * `title-screen` pack composed, it plays exactly as designed (its art, motion, music and the way into play) and
 * this scene does nothing else. Without one, the plain way in below.
 */
interface TitlePlayer { play(file: unknown, options: { next: string; wait: () => unknown }): unknown }
const designed = (): TitlePlayer | null => {
    const player = (game as unknown as { titleScreen?: TitlePlayer }).titleScreen;
    return player && game.assets.has('title-screen') ? player : null;
};

export const Title = {
    name: 'title',
    enter(): void {
        const player = designed();
        if (player) {
            player.play(game.assets.get('title-screen'), { next: 'play', wait: () => game.assets.load(assets, { pack: 'game' }) });
            return;
        }
        const W = game.screen.width, H = game.screen.height;
        game.background.color('#000000');
        game.background.stars({ density: 0.6 });
        game.text(NAME, W / 2, H * 0.4, { size: 64, glow: 1.2 });
        game.text('Tap to start', W / 2, H * 0.6, { size: 28 });
        stopListening = listen();
        let starting = false;
        game.step('title', () => {
            if (starting || !(game.input.keyPressed('Space') || game.input.keyPressed('Enter') || tapped())) return;
            starting = true;
            void game.assets.load(assets, { pack: 'game' }).then(() => game.scenes.go('play'));
        });
    },
    exit(): void {
        stopListening();
    },
};
