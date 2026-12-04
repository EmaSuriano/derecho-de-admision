/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
/**
 * Standing commands: the controls a page around the game wires to its buttons (pause, mute, fullscreen,
 * screenshot). They always exist, whatever was composed, and one no pack has claimed silently does nothing, so a
 * host wires its buttons once for every game. Each command has at most one claimer: a second claim throws at
 * compose. The kernel claims `pause`, `resume` and `fullscreen` itself.
 */
export interface Commands {
    /** Capture what the game shows as an image Blob, through the backend that claimed it; `scale` asks for a multiple of the logical size. Resolves null when no backend claimed it. */
    screenshot(opts?: { scale?: number }): Promise<Blob | null>;
    /** Start recording video; `bitrate` in bits per second, the claimer's default when omitted. No-op when unclaimed. */
    startRecording(opts?: { bitrate?: number }): void;
    /** Stop recording and resolve the video Blob; null when nothing was recording or nothing claimed it. */
    stopRecording(): Promise<Blob | null>;
    /**
     * Hold the game: the host's pause button. The kernel claims it onto `clock.pause()`. Before the game is ready
     * (`game.ready`) a pause or resume is remembered, the latest winning, and applied at that moment: pausing while it
     * loads means the game starts paused.
     */
    pause(): void;
    /** Resume after `pause`. Remembered like `pause` before the game is ready. */
    resume(): void;
    /** Silence a bus; default `master`. Claimed by the audio pack; no-op without one. Applies at once, even before the game is ready. */
    mute(bus?: 'master' | 'music' | 'sfx'): void;
    /** Undo `mute` on a bus; default `master`. */
    unmute(bus?: 'master' | 'music' | 'sfx'): void;
    /** Toggle fullscreen, or set it with `on`. The kernel claims it: the Fullscreen API on the canvas's parent, or on iOS (which has none) the canvas raised to a fixed full-viewport layer. Needs a user gesture; no-op headless. */
    fullscreen(on?: boolean): Promise<void>;
    /** True while the document has a fullscreen element or the iOS fallback is up; always false headless. */
    readonly isFullscreen: boolean;
    /** Destroy the GPU device ON PURPOSE so the real loss-and-rebuild path runs (`boot.contextLost` → `boot.contextRestored`). A dev tool; claimed by the backend, no-op headless. */
    loseDevice(): void;

    /** Pack side: fulfil a command, at attach. Throws if another pack has claimed it, naming both. */
    claim<K extends keyof Commands>(name: K, impl: Commands[K]): void;
}
