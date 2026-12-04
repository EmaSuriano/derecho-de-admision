/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
/**
 * A scene: a name and what happens on the way in and out. Scenes are a kernel service because ownership hangs off
 * them: every object, timer, `game.step`, `game.frame` and `own` disposer belongs to the scene that was current when
 * it was made, and goes when that scene exits.
 */
export interface SceneDef {
    /** Unique: registering the name again replaces the scene. */
    readonly name: string;
    /** Runs after the `scene.enter` hook, with this scene current: what it spawns, schedules and steps is this scene's. */
    enter?(): void;
    /** Runs first when the scene leaves, before the `scene.exit` hook, while the scene's objects still exist. */
    exit?(): void;
}

/** The scene stack, bottom to top. Every name must be registered before `go` or `push`; unknown names throw. */
export interface Scenes {
    /** Define a scene. Registering a name again replaces it (the last definition wins), so a scene registered inside another's `enter` can run again; a scene on the stack exits and enters by its new definition from then on. */
    register(def: SceneDef): void;
    /** Is a scene registered under this name? For a pack that wants to supply a default only when the game has not. */
    has(name: string): boolean;
    /** Exit the entire stack, top first, and enter the destination: everything the exited scenes made goes with them. Going to the current scene restarts it. Use push/pop for overlays. */
    go(name: string): void;
    /**
     * Push a scene over the current one. By default the scenes beneath are SUSPENDED:
     * their objects stay on stage and keep rendering, frozen — out of every query, their
     * anims and timers and `game.step`s held — until `pop()`. This is the game-level pause
     * (a pause menu, a shop, a dialogue). `suspend: false` runs them in parallel (a HUD).
     * `transparent: false` also hides the scenes beneath. A scene already on the stack cannot be pushed again: it throws.
     */
    push(name: string, opts?: { transparent?: boolean; suspend?: boolean }): void;
    /** Is this scene currently suspended beneath another? */
    isSuspended(name: string): boolean;
    /** Leave the top scene and resume what it suspended. The scene beneath is current again: objects, timers and steps made after `pop` belong to it. No-op when only one scene is on the stack. */
    pop(): void;
    /** The top of the stack; '' before the first `go`. */
    readonly current: string;
    /** Bottom to top. */
    readonly stack: ReadonlyArray<string>;
}
