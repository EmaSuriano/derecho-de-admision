/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { Cheat, CheatInfo, Cheats } from './cheats.js';
import { sameDefinition } from './registry.impl.js';

const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** What `run` answers for a control asked for before the game is ready. */
export const QUEUED = 'queued until the game is ready';

/**
 * The debug controls, and the panel a person opens them from: the backquote key toggles it on a keyboard, and
 * `?cheats` in the address adds a small button for a phone. The panel is plain DOM over the game, made only when
 * first opened, so a game nobody opens it in carries a listener and nothing else.
 */
export class KernelCheats implements Cheats {
    private controls = new Map<string, Cheat>();
    private panel: HTMLElement | null = null;
    private button: HTMLElement | null = null;
    private host: HTMLElement | null = null;
    private onKey: ((e: KeyboardEvent) => void) | null = null;
    /** What the panel last ran said, kept across redraws. */
    private said = { text: '', ok: true };
    private ready = false;
    /** Controls run before the game was ready, in order: they run the moment it is (`markReady`). */
    private queued: { name: string; args: string[] }[] = [];

    add(control: Cheat): void {
        if (!NAME.test(control.name)) throw new Error(`cheats: "${control.name}" is not a control name: lowercase words joined by - (level, infinite-lives)`);
        // Adding a name again replaces the control in its place: a control added in a scene's `enter` is added again
        // each time the scene runs, and must then act on that run's state rather than fail.
        const had = this.controls.get(control.name);
        if (had && sameDefinition(had, control)) return;
        this.controls.set(control.name, control);
        if (this.panel && !this.panel.hidden) this.render();
    }

    run(name: string, ...args: string[]): string {
        const c = this.controls.get(name);
        if (!c) throw new Error(`no debug control "${name}"; ${this.controls.size ? `the game has: ${[...this.controls.keys()].join(', ')}` : 'the game has none'}`);
        // A jump into a game still loading reaches art that has not landed: wait for the game, then run it.
        if (!this.ready) { this.queued.push({ name, args }); return QUEUED; }
        const said = c.run(...args);
        const out = typeof said === 'string' && said.trim() ? said.trim() : 'done';
        if (this.panel && !this.panel.hidden) this.render();
        return c.on ? `${out} (${c.on() ? 'on' : 'off'})` : out;
    }

    /** Kernel use, at the ready moment: run what was queued, in order. A control that throws now says so on the console, since whoever ran it has had its answer. */
    markReady(): void {
        this.ready = true;
        for (const { name, args } of this.queued.splice(0)) {
            try { this.run(name, ...args); }
            catch (error) { console.error(`debug control "${[name, ...args].join(' ')}", queued until the game was ready, failed:`, error); }
        }
    }

    list(): CheatInfo[] {
        return [...this.controls.values()].map(c => ({ name: c.name, does: c.does, ...(c.args ? { args: c.args } : {}), ...(c.on ? { on: c.on() } : {}) }));
    }

    /** Kernel use, when the game starts in a page: listen for the panel's key, and show its button when the address has `?cheats`. */
    attach(host: HTMLElement): void {
        if (typeof window === 'undefined' || this.onKey) return;
        this.host = host;
        this.onKey = (e: KeyboardEvent) => {
            if (e.code !== 'Backquote' || !this.controls.size) return;
            e.preventDefault(); e.stopPropagation();
            this.toggle();
        };
        window.addEventListener('keydown', this.onKey, true);
        if (/[?&]cheats\b/.test(window.location?.search ?? '')) this.showButton();
    }

    /** Kernel use, on stop: remove the key listener, the panel and the button. The controls stay registered. */
    detach(): void {
        if (this.onKey) window.removeEventListener('keydown', this.onKey, true);
        this.onKey = null;
        this.panel?.remove(); this.panel = null;
        this.button?.remove(); this.button = null;
    }

    private showButton(): void {
        if (this.button || typeof document === 'undefined') return;
        const b = document.createElement('button');
        b.textContent = 'Debug';
        Object.assign(b.style, { position: 'fixed', left: '8px', top: '8px', zIndex: '10000', font: '12px ui-monospace, monospace', padding: '6px 9px', border: '1px solid #fff6', borderRadius: '6px', background: '#000a', color: '#fff', cursor: 'pointer' });
        b.addEventListener('click', e => { e.stopPropagation(); this.toggle(); });
        b.addEventListener('pointerdown', e => e.stopPropagation());
        (document.body ?? this.host)?.appendChild(b);
        this.button = b;
    }

    private toggle(): void {
        if (typeof document === 'undefined') return;
        if (!this.panel) {
            const p = document.createElement('div');
            Object.assign(p.style, { position: 'fixed', left: '8px', top: '44px', zIndex: '10000', width: 'min(340px, calc(100vw - 16px))', maxHeight: 'calc(100vh - 60px)', overflow: 'auto', padding: '10px', borderRadius: '8px', background: '#0d0b18ee', color: '#f2eef8', font: '12px/1.35 ui-monospace, monospace', boxShadow: '0 6px 24px #0008' });
            /* the panel's own presses and keys are its own, not the game's */
            for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'keydown', 'keyup', 'wheel']) p.addEventListener(ev, e => e.stopPropagation());
            (document.body ?? this.host)?.appendChild(p);
            this.panel = p;
            this.panel.hidden = true;
        }
        this.panel.hidden = !this.panel.hidden;
        if (!this.panel.hidden) this.render();
    }

    private render(): void {
        const p = this.panel; if (!p) return;
        p.replaceChildren();
        const title = document.createElement('div');
        title.textContent = 'Debug controls';
        Object.assign(title.style, { fontWeight: '700', marginBottom: '8px' });
        p.appendChild(title);
        const said = document.createElement('div');
        Object.assign(said.style, { minHeight: '16px', marginBottom: '6px', color: this.said.ok ? '#9be7c4' : '#ff9aa8' });
        said.textContent = this.controls.size ? this.said.text : 'This game has none.';
        p.appendChild(said);
        for (const c of this.controls.values()) {
            const row = document.createElement('div');
            Object.assign(row.style, { display: 'flex', gap: '6px', alignItems: 'center', padding: '4px 0', borderTop: '1px solid #ffffff1a' });
            const text = document.createElement('div');
            Object.assign(text.style, { flex: '1', minWidth: '0' });
            const name = document.createElement('b'); name.textContent = c.name + (c.on ? (c.on() ? ' · on' : ' · off') : '');
            const does = document.createElement('div'); does.textContent = c.does; Object.assign(does.style, { color: '#b9b0cc' });
            text.append(name, does);
            const input = document.createElement('input');
            if (c.args) { input.placeholder = c.args; Object.assign(input.style, { width: '70px', font: 'inherit', padding: '3px', borderRadius: '4px', border: '1px solid #ffffff33', background: '#ffffff12', color: 'inherit' }); }
            const go = document.createElement('button');
            go.textContent = c.on ? 'Switch' : 'Run';
            Object.assign(go.style, { font: 'inherit', padding: '4px 8px', borderRadius: '4px', border: '1px solid #ffffff44', background: '#ffffff18', color: 'inherit', cursor: 'pointer' });
            go.addEventListener('click', () => {
                try { this.said = { text: `${c.name}: ${this.run(c.name, ...input.value.trim().split(/\s+/).filter(Boolean))}`, ok: true }; }
                catch (error) { this.said = { text: `${c.name}: ${error instanceof Error ? error.message : String(error)}`, ok: false }; }
                this.render();
            });
            row.append(text, ...(c.args ? [input] : []), go);
            p.appendChild(row);
        }
    }
}
