/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { Commands } from './commands.js';

type Bus = 'master' | 'music' | 'sfx';

/** Standing commands: always callable, silently no-op when unfulfilled, claimed at most once. */
export class KernelCommands implements Commands {
    private impls = new Map<keyof Commands, unknown>();
    private owners = new Map<keyof Commands, string>();
    private claimer = 'kernel';
    /** Set by the game: reports the iOS CSS-fullscreen fallback, which no browser API knows about. */
    cssFullscreen: () => boolean = () => false;
    /**
     * BEFORE THE GAME IS READY a pause or resume is remembered, the latest one winning, and applied the moment it is
     * (`markReady`): a host that pauses while the game loads gets a game that starts paused, rather than a clock held
     * under a loading screen. Mute and unmute go through at once: the audio pack honours a mute set before its first
     * sound, so nothing plays first.
     */
    private ready = false;
    private heldPause: boolean | null = null;

    /** Kernel use: which pack is attaching right now, so a double claim names both. */
    setClaimer(id: string): void { this.claimer = id; }

    claim<K extends keyof Commands>(name: K, impl: Commands[K]): void {
        const prev = this.owners.get(name);
        if (prev) throw new Error(`commands: "${name}" claimed by both ${prev} and ${this.claimer}`);
        this.impls.set(name, impl); this.owners.set(name, this.claimer);
    }
    /** The pack (or `'kernel'`) that claimed a command; undefined when none has. */
    owner(name: keyof Commands): string | undefined { return this.owners.get(name); }
    /** Kernel use, at the ready moment: apply the pause asked for while the game loaded, if the latest request was a pause. */
    markReady(): void {
        this.ready = true;
        const held = this.heldPause; this.heldPause = null;
        if (held === true) this.call('pause');
    }

    private call<K extends keyof Commands>(name: K, ...args: unknown[]): unknown {
        const f = this.impls.get(name) as ((...a: unknown[]) => unknown) | undefined;
        return f ? f(...args) : undefined;
    }
    async screenshot(opts?: { scale?: number }): Promise<Blob | null> { return ((await this.call('screenshot', opts)) as Blob | null | undefined) ?? null; }
    startRecording(opts?: { bitrate?: number }): void { this.call('startRecording', opts); }
    async stopRecording(): Promise<Blob | null> { return ((await this.call('stopRecording')) as Blob | null | undefined) ?? null; }
    pause(): void { if (this.ready) this.call('pause'); else this.heldPause = true; }
    resume(): void { if (this.ready) this.call('resume'); else this.heldPause = false; }
    mute(bus?: Bus): void { this.call('mute', bus); }
    async fullscreen(on?: boolean): Promise<void> { await this.call('fullscreen', on); }
    loseDevice(): void { void this.call('loseDevice'); }
    get isFullscreen(): boolean {
        if (typeof document !== 'undefined' && document.fullscreenElement) return true;
        return this.cssFullscreen();   // iOS: there is no Fullscreen API to ask, so the fallback keeps the flag
    }
    unmute(bus?: Bus): void { this.call('unmute', bus); }
}
