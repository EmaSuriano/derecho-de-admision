/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
/**
 * A debug control ("cheat"): a way into a game that playing would take minutes to reach. Jump to a level, a wave or a
 * screen; give a power-up, lives or money; switch on infinite lives; win the level now. A game registers each one
 * once, by name, with what it does; then anyone can run it:
 *
 * - `bake play`: `cheat` lists them, `cheat level 4` runs one, so an agent checking a build reaches any part of the
 *   game in one command instead of playing there;
 * - a person: the backquote key (`), or `?cheats` in the page's address for a button on a phone, opens a panel with
 *   every control.
 *
 * A control's `run` is the game's own code, so it can reach anything. A jump should start the game as a player would
 * find it there (the earlier levels' progress in place), and an outcome should go through the game's own path (win
 * the level the way the game wins it), or what is checked is not what a player gets. Packs register theirs the same
 * way, so a game built on a pack has the pack's controls too.
 */
export interface Cheat {
    /** What it is called: short, lowercase, words joined by `-` (`level`, `infinite-lives`, `give`). Unique. */
    readonly name: string;
    /** What it does, in one line, as the panel and `cheat` show it ("Start at level n, the levels before it cleared"). */
    readonly does: string;
    /** What it takes, if anything, in words ("n: 1-5", "item: shield, magnet or bomb"). Omitted: nothing. */
    readonly args?: string;
    /**
     * Do it. Arguments arrive as the words typed after the name (`cheat give shield` → `run('shield')`); parse numbers
     * yourself. Return a line saying what happened, or nothing. Throw with a message when the arguments are wrong.
     */
    run(...args: string[]): string | void;
    /** For a switch (infinite lives, invincible): whether it is on now. The panel shows it; `run` flips it. */
    on?(): boolean;
}

/** One control as `list()` gives it: what it is, not how it runs. */
export interface CheatInfo {
    /** The control's name, as `run` takes it. */
    name: string;
    /** What it does, in one line. */
    does: string;
    /** What it takes, in words; absent when it takes nothing. */
    args?: string;
    /** For a switch, whether it is on now; absent for a control that is not a switch. */
    on?: boolean;
}

/** The game's debug controls: add them once at boot, run them by name, list them. */
export interface Cheats {
    /** Register a control for the life of the game (not a scene's), so it works from any screen. Adding a name again replaces that control, in its place in the list. A name that is not lowercase words joined by `-` throws. */
    add(control: Cheat): void;
    /**
     * Run one by name: what it reported, or `done`, with ` (on)` or ` (off)` after it for a switch. An unknown name
     * throws, naming the ones there are. Before the game is ready (`game.ready`) a control is QUEUED, in order, and
     * runs the moment it is; `run` then answers "queued until the game is ready" instead of the control's own answer.
     */
    run(name: string, ...args: string[]): string;
    /** Every control, in the order added. */
    list(): CheatInfo[];
}
