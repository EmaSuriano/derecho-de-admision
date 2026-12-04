/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { ActionState, GamepadState, GestureHandlers, GestureOptions, Input, InputConsumer, InputLayer, KeyEvent, PanEvent, PointerEvent as KPointerEvent, PointerState, SwipeDirection, TapEvent } from './input.js';
import type { Cancel } from './types.js';

const LAYERS: InputLayer[] = ['shell', 'ui', 'world'];
/** A pointer's polled state plus what gesture recognition needs: pending edges, press time, recent samples. */
interface Ptr extends PointerState {
    x: number; y: number; down: boolean; pressed: boolean; released: boolean; button: number; startX: number; startY: number; dx: number; dy: number; vx: number; vy: number; downTime: number;
    /** A press not yet consumed by a step: it becomes `pressed` for the next one. */ pendPress: boolean;
    /** A release not yet consumed by a step: it becomes `released` for the next one. */ pendRelease: boolean;
    /** When the current press began, seconds. */ downAt: number;
    /** The samples of the last ~80 ms, for velocity. */ hist: { x: number; y: number; t: number }[];
    /** The press has moved past `panThreshold` and is a pan. */ panning: boolean;
    /** A long press has fired for the current press. */ longFired: boolean;
}

/**
 * Raw input and the router. Ordered consumer layers; a claimed event stops. While the clock is paused, `world` is
 * suspended. The DOM listeners (`attachDom`) and anything else (a test, a replay) write through the same
 * `inject…` calls, so it works with no DOM at all.
 */
export class KernelInput implements Input {
    private consumers: Record<InputLayer, InputConsumer[]> = { shell: [], ui: [], world: [] };
    private keys = new Set<string>();
    private ptrs = new Map<number, Ptr>();
    private now = 0;
    // named actions: codes per name, and the frame-edge state computed at poll()
    private bindings = new Map<string, string[]>();
    private actionWas = new Map<string, boolean>();
    private actionNow = new Map<string, ActionState>();
    // edges are PER STEP: a key that went down is `pressed` for exactly one fixed step, however many steps a frame runs (and even if the frame runs none)
    private pendingPressed = new Set<string>(); private pendingReleased = new Set<string>();
    // Raw key EDGES, the siblings of `keys` — the same pending-until-a-step-consumes-it rule the actions
    // use, so a tap between two steps is never lost at a high refresh rate.
    private keyPressedSet = new Set<string>(); private keyReleasedSet = new Set<string>();
    private textBuf = ''; text = '';
    private wheelBuf = 0; wheel = 0;
    private playerWheelBuf = 0; private playerWheel = 0;
    /** Did a step run since the last poll? Text and wheel that no step saw carry into the next frame (a 120 Hz display runs steps every other frame). */
    private consumed = true;
    private gestureSubs: { layer: InputLayer; h: GestureHandlers; o: Required<GestureOptions> }[] = [];
    private lastTap: { x: number; y: number; t: number } | null = null;
    private pads: KernelGamepad[] = [];
    private worldSuspended = false;
    private captures = new Set<object>();
    /** The time a DOM pointer event is stamped with, in seconds. The wall clock, until a held game says its own time. */
    stamp: () => number = () => performance.now() / 1000;
    /** Keys down now, by code: for an inspector. */
    get keysDown(): ReadonlyArray<string> { return [...this.keys]; }
    /** Every pointer the game knows, grace or not: for an inspector. */
    get pointersNow(): ReadonlyArray<PointerState> { return [...this.ptrs.values()]; }
    /** Seconds of input still ignored after the last scene entry. */
    get graceRemaining(): number { return this.graceLeft; }
    private blockedKeys = new Set<string>();
    private blockedPointers = new Set<number>();
    private worldView: Input | null = null;
    private padsBlocked = false;
    /** A live view; acquiring it before capture is safe. */
    get gameplay(): Input {
        const raw = this;
        return this.worldView ??= new Proxy(this, { get(target, key) {
            const blocked = raw.worldSuspended || raw.captures.size > 0 || raw.ignoring;
            if (key === 'gameplay') return raw.gameplay;
            if (key === 'keyDown') return (code: string) => !raw.worldSuspended && !raw.captures.size && !raw.blockedKeys.has(code) && raw.keyDown(code);
            // A press is the player's, so the scene-entry grace mutes it here as it mutes actions: a key mashed as the
            // player dies does not dismiss the game-over screen. Raw `keyPressed` (debug toggles, tools) keeps no grace.
            if (key === 'keyPressed' || key === 'keyReleased') return (code: string) => !raw.worldSuspended && !raw.captures.size && !raw.ignoring && !raw.blockedKeys.has(code) && raw[key](code);
            if (key === 'action') return (name: string) => { const state = raw.action(name), codes = raw.bindings.get(name)!.filter(c => !raw.blockedKeys.has(c)); return raw.worldSuspended || raw.captures.size || raw.ignoring ? { held: false, pressed: false, released: false } : { held: codes.some(c => raw.keyDown(c)), pressed: state.pressed && codes.some(c => raw.keyPressed(c)), released: state.released && codes.some(c => raw.keyReleased(c)) }; };
            if (key === 'pointers') return blocked ? [] : raw.pointers.filter(p => !raw.blockedPointers.has(p.id));
            if (key === 'pointer') return blocked ? null : raw.pointers.find(p => !raw.blockedPointers.has(p.id)) ?? null;
            if (key === 'gamepads') return blocked || raw.padsBlocked ? [] : raw.gamepads;
            if (key === 'wheel') return blocked ? 0 : raw.playerWheel;
            if (key === 'text') return blocked ? '' : raw.text;
            const value: unknown = Reflect.get(target, key, target); return typeof value === 'function' ? value.bind(target) : value;
        } });
    }
    captureWorld(): Cancel {
        const token = {}; this.captures.add(token);
        this.padsBlocked = true;
        for (const code of this.keys) this.blockedKeys.add(code);
        for (const p of this.ptrs.values()) this.blockedPointers.add(p.id);
        let cancelled = false;
        return { get cancelled() { return cancelled; }, cancel: () => { if (cancelled) return; cancelled = true; this.captures.delete(token); } };
    }
    pointerLocked = false;
    touchDevice = false;
    private toLogical: (cx: number, cy: number) => { x: number; y: number } = (x, y) => ({ x, y });
    private detachDom: (() => void) | null = null;
    private firstGestureFired = false;
    /** Called once, at the first key or pointer press: the game emits `input.firstGesture`. */
    onFirstGesture: (() => void) | null = null;
    /** Called when the browser releases pointer lock: the game emits `input.pointerLockLost`. */
    onPointerLockLost: (() => void) | null = null;

    consume(layer: InputLayer, c: InputConsumer): Cancel {
        const list = this.consumers[layer]; list.push(c);
        let cancelled = false;
        return { get cancelled() { return cancelled; }, cancel: () => { cancelled = true; const i = list.indexOf(c); if (i >= 0) list.splice(i, 1); } };
    }
    /** Kernel use, every frame: suspend the `world` layer and the player's view while the clock is paused. */
    suspendWorld(v: boolean): void { this.worldSuspended = v; }

    // The GRACE window. It gates the reads a PLAYER dismisses a screen with — actions, pointers, gestures —
    // and not the raw key check, which is what a dev overlay's toggle and a host shell read. It gates the
    // reads, not the recording: a key held through a scene change is correctly held once the window ends,
    // rather than needing a fresh press.
    private graceLeft = 0;
    ignoreFor(seconds: number): void { this.graceLeft = Math.max(this.graceLeft, Math.max(0, seconds)); }
    get ignoring(): boolean { return this.graceLeft > 0; }
    /** Kernel use: run the grace window down by a frame's wall-clock `dt`, so a paused game does not sit in it for ever. */
    tickGrace(dt: number): void { if (this.graceLeft > 0) this.graceLeft = Math.max(0, this.graceLeft - dt); }

    keyDown(code: string): boolean { return this.keys.has(code); }
    keyPressed(code: string): boolean { return this.keyPressedSet.has(code); }
    keyReleased(code: string): boolean { return this.keyReleasedSet.has(code); }
    press(code: string, down: boolean): void { this.injectKey(code, down ? 'down' : 'up'); }
    bind(name: string, codes: ReadonlyArray<string>): void { this.bindings.set(name, [...codes]); }
    unbind(name: string): void { this.bindings.delete(name); this.actionWas.delete(name); this.actionNow.delete(name); }
    action(name: string): ActionState { if (!this.bindings.has(name)) throw new Error(`input: no action "${name}" (bound: ${[...this.bindings.keys()].join(', ') || 'none'})`); if (this.graceLeft > 0) return { held: false, pressed: false, released: false }; return this.actionNow.get(name) ?? { held: false, pressed: false, released: false }; }
    /** Typed characters: DOM keydown with a single-character `key`, or a test's `injectText`. */
    injectText(ch: string): void { this.textBuf += ch; }
    gestures(layer: InputLayer, h: GestureHandlers, opts: GestureOptions = {}): Cancel {
        const o: Required<GestureOptions> = { tapMaxDuration: 0.25, tapTolerance: 8, doubleTapDelay: 0.3, doubleTapDistance: 16, longPressDelay: 0.6, longPressTolerance: 8, swipeMinDistance: 20, swipeMinVelocity: 300, panThreshold: 4, ...opts };
        const sub = { layer, h, o }; this.gestureSubs.push(sub);
        let cancelled = false;
        return { get cancelled() { return cancelled; }, cancel: () => { cancelled = true; const i = this.gestureSubs.indexOf(sub); if (i >= 0) this.gestureSubs.splice(i, 1); } };
    }
    /** Deliver a gesture through the layers; a handler returning false stops it. */
    private fire<K extends keyof GestureHandlers>(name: K, e: Parameters<NonNullable<GestureHandlers[K]>>[0]): void {
        if (this.graceLeft > 0) return;   // a tap that lands inside the grace window is not a tap at all
        for (const layer of LAYERS) {
            if (layer === 'world' && (this.worldSuspended || this.captures.size || this.blockedPointers.has(e.id))) return;
            for (const s of this.gestureSubs) { if (s.layer !== layer) continue; const f = s.h[name] as ((ev: typeof e) => void | false) | undefined; if (f && f(e) === false) return; }
        }
    }
    get pointer(): PointerState | null { if (this.graceLeft > 0) return null; for (const p of this.ptrs.values()) return p; return null; }
    get pointers(): ReadonlyArray<PointerState> { return this.graceLeft > 0 ? [] : [...this.ptrs.values()]; }
    get gamepads(): ReadonlyArray<GamepadState> { return this.pads; }

    requestPointerLock(): void { (this.detachDom && (globalThis as { __aeCanvas?: HTMLCanvasElement }).__aeCanvas)?.requestPointerLock?.(); }
    exitPointerLock(): void { if (typeof document !== 'undefined') document.exitPointerLock?.(); }

    // ---- injection: the only write path; DOM listeners call these too ----------
    /** A key went down or up (`KeyboardEvent.code`). Updates held keys, edges and actions, then routes it through the layers. Returns whether a consumer claimed it. */
    injectKey(code: string, type: 'down' | 'up', repeat = false): boolean {
        if (type === 'down' && !this.keys.has(code)) this.blockedKeys.delete(code);
        if (this.captures.size) this.blockedKeys.add(code);
        if (type === 'down') { if (!this.keys.has(code)) this.keyPressedSet.add(code); this.keys.add(code); }
        else { if (this.keys.has(code)) this.keyReleasedSet.add(code); this.keys.delete(code); }
        this.rebind(code);
        this.gesture();
        let claimed = false;
        this.route('key', { code, type, repeat, claim() { claimed = true; } } as KeyEvent & { claim(): void });
        return claimed;
    }
    /** A pointer event in logical pixels: updates the polled pointer, recognises gestures, then routes it through the layers. `time` (seconds) stamps it for velocity and gesture timing. */
    injectPointer(e: { id: number; x: number; y: number; type: 'down' | 'up' | 'move' | 'cancel' | 'wheel'; button?: number; kind?: 'mouse' | 'touch' | 'pen'; deltaY?: number; time?: number }): void {
        if (e.type === 'down' || (e.type === 'move' && !this.ptrs.get(e.id)?.down)) this.blockedPointers.delete(e.id);
        if (this.captures.size) this.blockedPointers.add(e.id);
        const now = e.time ?? this.now;
        if (e.type === 'wheel') { this.wheelBuf += e.deltaY ?? 0; }
        let p = this.ptrs.get(e.id);
        if (!p) { p = { id: e.id, x: e.x, y: e.y, down: false, pressed: false, released: false, button: 0, kind: e.kind ?? 'mouse', startX: e.x, startY: e.y, dx: 0, dy: 0, vx: 0, vy: 0, downTime: 0, isTouch: e.kind === 'touch', downAt: 0, hist: [], panning: false, longFired: false, pendPress: false, pendRelease: false }; this.ptrs.set(e.id, p); }
        const eventDx = e.x - p.x, eventDy = e.y - p.y;
        // Polled input is consumed by a fixed step, not by each native event. Accumulate every DOM move that
        // arrived before that step; the routed event below still carries its own individual delta.
        p.dx += eventDx; p.dy += eventDy; p.x = e.x; p.y = e.y;
        // velocity over the last ~80 ms of samples
        p.hist.push({ x: e.x, y: e.y, t: now }); while (p.hist.length > 1 && now - p.hist[0]!.t > 0.08) p.hist.shift();
        const h0 = p.hist[0]!; const dt = now - h0.t; if (dt > 0.004) { p.vx = (e.x - h0.x) / dt; p.vy = (e.y - h0.y) / dt; }
        if (e.type === 'down') { p.down = true; p.pendPress = true; p.button = e.button ?? 0; p.startX = e.x; p.startY = e.y; p.downAt = now; p.downTime = 0; p.panning = false; p.longFired = false; p.hist = [{ x: e.x, y: e.y, t: now }]; p.dx = p.dy = p.vx = p.vy = 0; this.gesture(); }
        if (p.down && e.type === 'move') {
            p.downTime = now - p.downAt;
            const tx = e.x - p.startX, ty = e.y - p.startY;
            for (const s of this.gestureSubs) {
                if (!p.panning && Math.hypot(tx, ty) >= s.o.panThreshold && !p.longFired) { p.panning = true; this.fire('onPan', this.pan(p, 'start', tx, ty, eventDx, eventDy)); break; }
            }
            if (p.panning) this.fire('onPan', this.pan(p, 'move', tx, ty, eventDx, eventDy));
        }
        if (e.type === 'up' || e.type === 'cancel') {
            const wasDown = p.down; p.down = false; if (wasDown) p.pendRelease = true; const held = now - p.downAt; p.downTime = 0;
            const tx = e.x - p.startX, ty = e.y - p.startY, dist = Math.hypot(tx, ty), speed = Math.hypot(p.vx, p.vy);
            if (wasDown && e.type === 'up' && this.gestureSubs.length) {
                const o = this.gestureSubs[0]!.o;
                if (p.panning) { this.fire('onPan', this.pan(p, 'end', tx, ty, eventDx, eventDy)); if (dist >= o.swipeMinDistance && speed >= o.swipeMinVelocity) { const ang = Math.atan2(ty, tx); const dir: SwipeDirection = Math.abs(tx) > Math.abs(ty) ? (tx > 0 ? 'right' : 'left') : ty > 0 ? 'down' : 'up'; this.fire('onSwipe', { x: e.x, y: e.y, id: p.id, kind: p.kind, direction: dir, distance: dist, velocity: speed, angle: ang }); } }
                else if (!p.longFired && held <= o.tapMaxDuration && dist <= o.tapTolerance) {
                    const tap: TapEvent = { x: e.x, y: e.y, id: p.id, kind: p.kind };
                    if (this.lastTap && now - this.lastTap.t <= o.doubleTapDelay && Math.hypot(e.x - this.lastTap.x, e.y - this.lastTap.y) <= o.doubleTapDistance) { this.lastTap = null; this.fire('onDoubleTap', tap); }
                    else { this.lastTap = { x: e.x, y: e.y, t: now }; this.fire('onTap', tap); }
                }
            }
            p.panning = false;
        }
        const ev = { ...p, dx: eventDx, dy: eventDy, type: e.type, deltaY: e.deltaY, claim() { (ev as { claimed?: boolean }).claimed = true; } } as KPointerEvent & { claimed?: boolean; deltaY: number | undefined };
        this.route('pointer', ev);
        if (e.type === 'wheel' && !ev.claimed && !this.captures.size && !this.worldSuspended) this.playerWheelBuf += e.deltaY ?? 0;
        // Keep a released touch until a fixed step consumes its release edge. Per-object
        // pointer handlers read this list during simulation, after DOM events have arrived.
    }
    private pan(p: Ptr, phase: PanEvent['phase'], tx: number, ty: number, dx: number, dy: number): PanEvent { return { x: p.x, y: p.y, id: p.id, kind: p.kind, startX: p.startX, startY: p.startY, dx, dy, totalX: tx, totalY: ty, phase }; }
    private gesture(): void { if (!this.firstGestureFired) { this.firstGestureFired = true; this.onFirstGesture?.(); } }

    private route(kind: 'key' | 'pointer', ev: { claim(): void }): void {
        let claimed = false;
        const orig = ev.claim; ev.claim = () => { claimed = true; orig.call(ev); };
        for (const layer of LAYERS) {
            if (layer === 'world' && (this.worldSuspended || this.captures.size)) return;
            if (layer === 'world' && (kind === 'key' ? this.blockedKeys.has((ev as KeyEvent).code) : this.blockedPointers.has((ev as KPointerEvent).id))) return;
            for (const c of this.consumers[layer]) {
                if (kind === 'key') c.key?.(ev as KeyEvent); else c.pointer?.(ev as KPointerEvent);
                if (claimed) {
                    if (layer !== 'world') { if (kind === 'key') this.blockedKeys.add((ev as KeyEvent).code); else this.blockedPointers.add((ev as KPointerEvent).id); }
                    return;
                }
            }
        }
    }

    /**
     * Recompute the actions a code takes part in, the moment the code changes.
     *
     * Without this a key pressed DURING a step — an on-screen button, a scripted demo — is invisible until the
     * next frame's poll, which is a frame of lag on every touch control and the kind that is felt rather than
     * measured. It also rescues a press and release inside one frame, which poll() alone would flatten to
     * nothing at all.
     */
    private rebind(code: string): void {
        for (const [name, codes] of this.bindings) {
            if (!codes.includes(code)) continue;
            const held = codes.some(c => this.keys.has(c)), was = this.actionWas.get(name) ?? false;
            if (held && !was) this.pendingPressed.add(name);
            if (!held && was) this.pendingReleased.add(name);
            this.actionWas.set(name, held);
            this.actionNow.set(name, { held, pressed: this.pendingPressed.has(name), released: this.pendingReleased.has(name) });
        }
    }

    /** Kernel use, once per frame: gamepads (a poll-only API), action edges, text and wheel buffers, long-press timers. `now` is the frame's time in seconds. */
    poll(now = this.now): void {
        this.now = now;
        for (const [name, codes] of this.bindings) { const held = codes.some(c => this.keys.has(c)); const was = this.actionWas.get(name) ?? false; if (held && !was) this.pendingPressed.add(name); if (!held && was) this.pendingReleased.add(name); this.actionWas.set(name, held); this.actionNow.set(name, { held, pressed: this.pendingPressed.has(name), released: this.pendingReleased.has(name) }); }
        if (this.consumed) { this.text = this.textBuf; this.wheel = this.wheelBuf; } else { this.text += this.textBuf; this.wheel += this.wheelBuf; }
        this.playerWheel = this.consumed ? this.playerWheelBuf : this.playerWheel + this.playerWheelBuf; this.playerWheelBuf = 0;
        this.textBuf = ''; this.wheelBuf = 0; this.consumed = false;
        for (const p of this.ptrs.values()) {
            if (!p.down) continue; p.downTime = now - p.downAt;
            if (!p.longFired && !p.panning && this.gestureSubs.length) { const o = this.gestureSubs[0]!.o; if (p.downTime >= o.longPressDelay && Math.hypot(p.x - p.startX, p.y - p.startY) <= o.longPressTolerance) { p.longFired = true; this.fire('onLongPress', { x: p.x, y: p.y, id: p.id, kind: p.kind }); } }
        }
        this.pollPads();
        if (!this.captures.size && this.pads.every(p => !p.connected || (['lx','ly','rx','ry','lt','rt'] as const).every(a => p.axis(a) === 0) && Object.keys(BUTTONS).every(b => !p.button(b)))) this.padsBlocked = false;
    }
    /** Kernel use, before each fixed step: the first step of a frame consumes the edges and the typed text, later steps see none. */
    beginStep(first: boolean): void {
        this.consumed = true;
        for (const p of this.ptrs.values()) { p.pressed = p.pendPress; p.released = p.pendRelease; }   // the pending edge stands until a step actually consumes it (endFrame)
        if (first) return;   // the edges computed at poll() stand for this step
        // TYPED TEXT IS AN EDGE TOO. It belongs to the frame, and the first step of that frame has already
        // had it — leave it standing and a frame catching up on four steps types everything four times.
        this.text = '';
        for (const p of this.ptrs.values()) { p.pressed = false; p.released = false; p.dx = 0; p.dy = 0; }
        // A raw key edge too: one press is pressed for one step, not for every step a late frame catches up on.
        this.keyPressedSet.clear(); this.keyReleasedSet.clear();
        if (!this.pendingPressed.size && !this.pendingReleased.size) return;
        this.pendingPressed.clear(); this.pendingReleased.clear();
        for (const [name, st] of this.actionNow) if (st.pressed || st.released) this.actionNow.set(name, { held: st.held, pressed: false, released: false });
    }
    /** Kernel use, after the frame's steps: an edge no step consumed (a step-less frame) carries to the next frame. */
    endFrame(stepsRan: number): void { if (stepsRan > 0) { this.pendingPressed.clear(); this.pendingReleased.clear(); this.keyPressedSet.clear(); this.keyReleasedSet.clear(); for (const [name, st] of this.actionNow) if (st.pressed || st.released) this.actionNow.set(name, { held: st.held, pressed: false, released: false }); for (const [id, p] of this.ptrs) { if (p.kind === 'touch' && !p.down && p.pendRelease) this.ptrs.delete(id); else { p.pendPress = false; p.pendRelease = false; p.pressed = false; p.released = false; p.dx = 0; p.dy = 0; } } } }
    private pollPads(): void {
        if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
        const raw = navigator.getGamepads();
        for (let i = 0; i < raw.length; i++) {
            const g = raw[i];
            if (!g) { if (this.pads[i]) this.pads[i]!.connected = false; continue; }
            let p = this.pads[i]; if (!p) { p = new KernelGamepad(i); this.pads[i] = p; }
            p.update(g);
        }
    }

    /** Kernel use, at start: listen to the keyboard on the window and to pointers and the wheel on `canvas`; `toLogical` maps canvas CSS pixels to logical pixels. */
    attachDom(canvas: HTMLCanvasElement, toLogical: (cx: number, cy: number) => { x: number; y: number }): void {
        this.detach();
        this.toLogical = toLogical;
        (globalThis as { __aeCanvas?: HTMLCanvasElement }).__aeCanvas = canvas;
        this.touchDevice = 'ontouchstart' in globalThis || (navigator.maxTouchPoints ?? 0) > 0;
        const onKey = (e: KeyboardEvent) => { if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) { if (e.type === 'keyup') this.injectKey(e.code, 'up'); return; } const claimed = this.injectKey(e.code, e.type === 'keydown' ? 'down' : 'up', e.repeat); if (claimed) e.preventDefault(); if (e.type === 'keydown' && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) this.injectText(e.key); if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); };
        const pos = (e: PointerEvent) => {
            const r = canvas.getBoundingClientRect();
            const absolute = this.toLogical(e.clientX - r.left, e.clientY - r.top);
            if (!this.pointerLocked || e.type !== 'pointermove') return absolute;
            // Pointer lock freezes clientX/clientY and reports relative movement instead. Convert that CSS
            // delta through the same display→logical transform, then accumulate it onto our virtual pointer;
            // otherwise every locked move arrives at the same position and exposes dx/dy = 0 to FPS rigs.
            const p = this.ptrs.get(e.pointerId);
            const zero = this.toLogical(0, 0), moved = this.toLogical(e.movementX, e.movementY);
            return { x: (p?.x ?? absolute.x) + moved.x - zero.x, y: (p?.y ?? absolute.y) + moved.y - zero.y };
        };
        const onPtr = (type: 'down' | 'up' | 'move' | 'cancel') => (e: PointerEvent) => {
            const { x, y } = pos(e);
            if (type === 'down') canvas.setPointerCapture?.(e.pointerId);
            this.injectPointer({ id: e.pointerId, x, y, type, button: e.button, kind: e.pointerType as 'mouse' | 'touch' | 'pen', time: this.stamp() });
        };
        const onWheel = (e: WheelEvent) => { const r = canvas.getBoundingClientRect(); const { x, y } = this.toLogical(e.clientX - r.left, e.clientY - r.top); this.injectPointer({ id: -1, x, y, type: 'wheel', deltaY: e.deltaY }); };
        const onLock = () => { this.pointerLocked = document.pointerLockElement === canvas; if (!this.pointerLocked) this.onPointerLockLost?.(); };
        const d = onPtr('down'), u = onPtr('up'), m = onPtr('move'), c = onPtr('cancel');
        // Browsers release capture after a normal pointerup too. Do not turn that
        // completed click into a cancel before UI simulation consumes its release.
        const lostCapture = (e: PointerEvent) => { if (this.ptrs.get(e.pointerId)?.down) c(e); };
        const cancel = () => this.cancelHeld();
        const hidden = () => { if (document.hidden) cancel(); };
        window.addEventListener('blur', cancel); document.addEventListener('visibilitychange', hidden);
        canvas.addEventListener('lostpointercapture', lostCapture);
        window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);
        canvas.addEventListener('pointerdown', d); canvas.addEventListener('pointerup', u); canvas.addEventListener('pointermove', m); canvas.addEventListener('pointercancel', c);
        canvas.addEventListener('wheel', onWheel, { passive: true });
        document.addEventListener('pointerlockchange', onLock);
        canvas.style.touchAction = 'none';
        this.detachDom = () => {
            window.removeEventListener('blur', cancel); document.removeEventListener('visibilitychange', hidden); canvas.removeEventListener('lostpointercapture', lostCapture);
            window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey);
            canvas.removeEventListener('pointerdown', d); canvas.removeEventListener('pointerup', u); canvas.removeEventListener('pointermove', m); canvas.removeEventListener('pointercancel', c);
            canvas.removeEventListener('wheel', onWheel); document.removeEventListener('pointerlockchange', onLock);
        };
    }
    /** Kernel use, on stop: remove the DOM listeners and release everything held. */
    detach(): void {
        this.detachDom?.(); this.detachDom = null;
        this.cancelHeld();
    }
    cancelHeld(): void {
        this.padsBlocked = true;
        for (const code of [...this.keys]) this.injectKey(code, 'up');
        this.pendingPressed.clear(); this.keyPressedSet.clear();
        for (const p of [...this.ptrs.values()]) if (p.down) this.injectPointer({ id: p.id, x: p.x, y: p.y, type: 'cancel', button: p.button, kind: p.kind });
        this.textBuf = this.text = ''; this.wheelBuf = this.wheel = 0;
        this.playerWheelBuf = this.playerWheel = 0;
        this.ptrs.clear(); this.pendingReleased.clear(); this.keyReleasedSet.clear(); this.actionNow.clear(); this.actionWas.clear(); this.lastTap = null;
    }
}

const AXES = { lx: 0, ly: 1, rx: 2, ry: 3 } as const;
const BUTTONS: Record<string, number> = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9, ls: 10, rs: 11, up: 12, down: 13, left: 14, right: 15 };

/** One gamepad slot, refreshed from `navigator.getGamepads()` once per frame. */
class KernelGamepad implements GamepadState {
    connected = true;
    private axes = new Float32Array(4);
    private btns = new Uint8Array(17);
    private triggers = new Float32Array(2);
    /** Stick values below this are 0, and the range above it is rescaled to 0..1. */
    deadzone = 0.15;
    constructor(readonly index: number) {}
    /** Copy one frame's state from the browser's `Gamepad`. */
    update(g: Gamepad): void {
        this.connected = g.connected;
        for (let i = 0; i < 4; i++) { const v = g.axes[i] ?? 0; this.axes[i] = Math.abs(v) < this.deadzone ? 0 : (v - Math.sign(v) * this.deadzone) / (1 - this.deadzone); }
        for (let i = 0; i < this.btns.length; i++) this.btns[i] = g.buttons[i]?.pressed ? 1 : 0;
        this.triggers[0] = g.buttons[6]?.value ?? 0; this.triggers[1] = g.buttons[7]?.value ?? 0;
    }
    axis(name: 'lx' | 'ly' | 'rx' | 'ry' | 'lt' | 'rt'): number {
        if (name === 'lt') return this.triggers[0]!; if (name === 'rt') return this.triggers[1]!;
        return this.axes[AXES[name]]!;
    }
    button(name: string): boolean { const i = BUTTONS[name]; return i === undefined ? false : this.btns[i] === 1; }
}
