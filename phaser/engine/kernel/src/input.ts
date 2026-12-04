/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { Cancel, Seconds } from './types.js';

/*
 * Raw input is kernel; what it means (move, jump, aim) is a rig's or the game's. Input is read two ways: POLLED in a
 * step (`keyDown`, `keyPressed`, `pointer`, actions, gamepads), or ROUTED as events through ordered consumer layers,
 * `shell` → `ui` → `world`, where a consumer may CLAIM an event so nothing below it sees it. While the clock is
 * paused the `world` layer is suspended and `shell` and `ui` stay live, so a pause menu works in every game.
 */

/** A consumer layer, top first: `shell` (the page's own controls), `ui` (menus, buttons), `world` (play). */
export type InputLayer = 'shell' | 'ui' | 'world';

/** One pointer (mouse, finger or pen) as polled in a step. All coordinates in logical screen pixels. */
export interface PointerState {
    /** Browser pointer id; -1 for wheel events. */
    readonly id: number;
    /** Logical screen pixels; worlds convert to world units. */
    readonly x: number;
    /** Logical screen pixels; worlds convert to world units. */
    readonly y: number;
    /** Is a button or finger currently pressed. */
    readonly down: boolean;
    /** Went down since the last fixed step (latched: true for exactly one step even if the press and release fell between two steps). A single tap never slips through. */
    readonly pressed: boolean;
    /** Went up since the last fixed step (latched the same way). */
    readonly released: boolean;
    /** Button of the current press: 0 left, 1 middle, 2 right. */
    readonly button: number;
    /** What kind of device this pointer is. */
    readonly kind: 'mouse' | 'touch' | 'pen';
    /** Where the current press began, logical px. */
    readonly startX: number;
    /** Where the current press began, logical px. */
    readonly startY: number;
    /** Movement accumulated since the last fixed step, logical px. */
    readonly dx: number;
    /** Movement accumulated since the last fixed step, logical px. */
    readonly dy: number;
    /** Velocity over the last ~80 ms, logical px/s: a flick can be thrown without a swipe threshold. */
    readonly vx: number;
    /** Velocity over the last ~80 ms, logical px/s. */
    readonly vy: number;
    /** Seconds the current press has been held (0 when up). */
    readonly downTime: number;
    /** `kind === 'touch'`, for the common check. */
    readonly isTouch: boolean;
}
/** Gesture recognition thresholds. Seconds and logical pixels. */
export interface GestureOptions {
    /** Longest press that still counts as a tap, seconds; default 0.25. */
    tapMaxDuration?: number;
    /** Furthest a tap may move from where it began, px; default 8. */
    tapTolerance?: number;
    /** Longest gap between two taps for a double tap, seconds; default 0.3. */
    doubleTapDelay?: number;
    /** Furthest apart two taps may be for a double tap, px; default 16. */
    doubleTapDistance?: number;
    /** Hold before a long press fires, seconds; default 0.6. */
    longPressDelay?: number;
    /** Furthest a long press may drift before it is cancelled, px; default 8. */
    longPressTolerance?: number;
    /** Shortest pan, on release, that also counts as a swipe, px; default 20. */
    swipeMinDistance?: number;
    /** Slowest pan, on release, that also counts as a swipe, px/s; default 300. */
    swipeMinVelocity?: number;
    /** Movement before a press becomes a pan, px; default 4. */
    panThreshold?: number;
}
/** The dominant axis of a swipe. */
export type SwipeDirection = 'up' | 'down' | 'left' | 'right';
/** A tap, double tap or long press. */
export interface TapEvent {
    /** Where it happened, logical px. */
    x: number;
    /** Where it happened, logical px. */
    y: number;
    /** The pointer that did it. */
    id: number;
    /** Device kind of that pointer. */
    kind: PointerState['kind'];
}
/** A drag in progress; `x`/`y` is the current position. */
export interface PanEvent extends TapEvent {
    /** Where the press began, logical px. */
    startX: number;
    /** Where the press began, logical px. */
    startY: number;
    /** Movement since the last pan event, px. */
    dx: number;
    /** Movement since the last pan event, px. */
    dy: number;
    /** Movement since the press began, px. */
    totalX: number;
    /** Movement since the press began, px. */
    totalY: number;
    /** `start` once the pan threshold is crossed, `move` per event, `end` on release. */
    phase: 'start' | 'move' | 'end';
}
/** A fast pan released past the swipe thresholds; `x`/`y` is where it ended. */
export interface SwipeEvent extends TapEvent {
    /** Dominant axis. */
    direction: SwipeDirection;
    /** Length of the whole pan, px. */
    distance: number;
    /** Speed at release, px/s. */
    velocity: number;
    /** Direction of the whole pan in radians, from `atan2(totalY, totalX)`. */
    angle: number;
}
/** Gesture handlers; any may return `false` to stop propagation to lower layers. */
export interface GestureHandlers {
    /** A press released within the tap limits. */
    onTap?(e: TapEvent): void | false;
    /** A second tap within the double-tap limits; the first still fires `onTap`. */
    onDoubleTap?(e: TapEvent): void | false;
    /** A press held past `longPressDelay` without moving; the release is then neither tap nor swipe. */
    onLongPress?(e: TapEvent): void | false;
    /** A drag: `start`, then `move` per pointer event, then `end`. */
    onPan?(e: PanEvent): void | false;
    /** Fired after a pan's `end` when it was long and fast enough. */
    onSwipe?(e: SwipeEvent): void | false;
}
/** A named action's state in this step. */
export interface ActionState {
    /** Any bound code is down right now. */
    readonly held: boolean;
    /** Went down since the last step (latched, so a tap between two steps is still seen, for exactly one step). */
    readonly pressed: boolean;
    /** Came up since the last step (latched the same way). */
    readonly released: boolean;
}

/** A pointer event as routed to consumers: the pointer's state plus what just happened. */
export interface PointerEvent extends PointerState {
    /** Movement since the previous native event for this pointer (not since the last step, as when polled). */
    readonly dx: number;
    /** Movement since the previous native event for this pointer. */
    readonly dy: number;
    /** What happened. `cancel` is the pointer taken away: the browser's `pointercancel`, lost capture, a blur, a hidden page. A wheel event's pointer `id` is -1. */
    readonly type: 'down' | 'up' | 'move' | 'cancel' | 'wheel';
    /** Wheel events only: `WheelEvent.deltaY`, positive when scrolling down. */
    readonly deltaY?: number;
    /** Stop delivery to the consumers after this one and to every lower layer. */
    claim(): void;
}

/** A key event as routed to consumers. */
export interface KeyEvent {
    /** `KeyboardEvent.code`: the physical key, whatever the layout (`'KeyW'`, `'Space'`, `'ArrowUp'`). */
    readonly code: string;
    /** Down or up. */
    readonly type: 'down' | 'up';
    /** An auto-repeat of a held key. */
    readonly repeat: boolean;
    /** Stop delivery to the consumers after this one and to every lower layer. */
    claim(): void;
}

/** One gamepad slot, polled once per frame. */
export interface GamepadState {
    /** The slot's index in `navigator.getGamepads()`. */
    readonly index: number;
    /** Is a pad present in this slot. */
    readonly connected: boolean;
    /** A standard-mapping axis: sticks -1..1 (down is positive on `ly`/`ry`) with a 0.15 dead zone rescaled away; triggers `lt`/`rt` 0..1. */
    axis(name: 'lx' | 'ly' | 'rx' | 'ry' | 'lt' | 'rt'): number;
    /** Is a standard-mapping button down: `a b x y lb rb lt rt back start ls rs up down left right`. Unknown names are false. */
    button(name: string): boolean;
}

/** What a layer subscribes with; either handler may be absent. */
export interface InputConsumer {
    /** Every pointer event not claimed above. */
    pointer?(e: PointerEvent): void;
    /** Every key event not claimed above. */
    key?(e: KeyEvent): void;
}

/** The input service: polled state for a rig or a step, routed events for a shell or UI. */
export interface Input {
    /**
     * The player's view, which is `game.input`: it reads nothing while the game is paused or a capture is held, and
     * never sees a key or pointer a `shell` or `ui` consumer claimed. Actions, pointers and key presses keep the
     * scene-entry grace; `keyDown` does not. The raw input stays available to UI and debug code.
     */
    readonly gameplay: Input;
    /**
     * Take the world's input, for a modal (a dialogue, a menu): world events and the player's view read nothing until
     * the returned token is cancelled. Keys and pointers held when it began stay unseen by the world until released,
     * so nothing replays when it ends.
     */
    captureWorld(): Cancel;
    /** Release every held key and pointer drag, and drop typed text and pending edges. The kernel calls it on blur, a hidden page and stop. */
    cancelHeld(): void;
    /** Subscribe a consumer at a layer. Order within a layer is subscription order. */
    consume(layer: InputLayer, c: InputConsumer): Cancel;

    // polled state — what a rig reads each step
    /** Is the key with this `KeyboardEvent.code` down right now. */
    keyDown(code: string): boolean;
    /**
     * Did this key go down THIS STEP — the raw-code edge, and the sibling of `keyDown`.
     *
     * It holds until a step actually consumes it, so a tap that starts and ends between two fixed steps
     * is still seen; at 240 Hz on a 60 Hz sim that is most taps. On `game.input` (the player's view) it is
     * muted by the scene-entry grace, as actions are, so a key mashed as the player dies does not dismiss the
     * screen that follows. The raw `game.kernel.input` keeps no grace: that is for a debug toggle or a tool.
     */
    keyPressed(code: string): boolean;
    /** Did this key come up this step. The other half of `keyPressed`. */
    keyReleased(code: string): boolean;
    /**
     * Press or release a key CODE from code rather than from the keyboard, so anything that is not a keyboard
     * can drive the same bindings: on-screen touch buttons, a remote pad, a scripted demo, an AI driver.
     * Use a code no keyboard has (`'Touch:jump'`) and bind it alongside the real ones.
     */
    press(code: string, down: boolean): void;
    /** Bind key codes to a named action (`bind('jump', ['Space', 'KeyW'])`); the action is held while ANY code is. Rebinding replaces. */
    bind(name: string, codes: ReadonlyArray<string>): void;
    /** Remove an action; `action(name)` then throws. */
    unbind(name: string): void;
    /** A named action's `held`, `pressed` and `released` in this step. An unbound name throws, listing the bound ones. */
    action(name: string): ActionState;
    /**
     * Typed text since the last step (layout-resolved characters, in order), for name entry and chat. Backspace and
     * Enter arrive as key codes, not here. Keys typed into a page's own text field are not the game's.
     *
     * It is CONSUMED by the first fixed step of a frame, exactly as `pressed` edges are: a frame that has to
     * catch up on four steps would otherwise type everything four times. And it is carried over frames no
     * step ran in at all, so nothing typed is lost at a high refresh rate.
     */
    readonly text: string;
    /** Wheel movement since the last step, summed `WheelEvent.deltaY` (positive when scrolling down). */
    readonly wheel: number;
    /**
     * Subscribe to gestures at a layer: tap, double tap, long press, pan, swipe. Handlers run as the events arrive,
     * outside the fixed step; within the grace window none fire. The tap, double-tap, long-press and swipe thresholds
     * are read from the first live subscription, so pass `opts` the same everywhere; `panThreshold` is per subscription.
     */
    gestures(layer: InputLayer, handlers: GestureHandlers, opts?: GestureOptions): Cancel;
    /** The first pointer the game knows, or null when none: a mouse counts while it hovers, a finger only until its release has been seen. */
    readonly pointer: PointerState | null;
    /** Every pointer the game knows; a fresh array each read. */
    readonly pointers: ReadonlyArray<PointerState>;
    /** Every gamepad slot the browser has reported, connected or not; empty headless and until a pad is seen. */
    readonly gamepads: ReadonlyArray<GamepadState>;
    /** The device reports touch support. Set when input attaches to the canvas; false headless. */
    readonly touchDevice: boolean;

    /**
     * Ignore player input — actions, pointers, gestures — for `seconds`. `keyDown` is NOT gated: that is
     * what a dev overlay's toggle and a host shell read, and a debug key that dies for a quarter of a second
     * after every scene change is a bug report. Applied
     * automatically on every scene entry (`inputGrace`, default 0.25s): a player frantically tapping fire as
     * they die must not instantly dismiss the game-over screen they have not read yet. Extends, never shortens.
     */
    ignoreFor(seconds: Seconds): void;
    /** True while a grace window is running: actions, pointers, gestures and the player's key presses read inactive. */
    readonly ignoring: boolean;

    /** Ask the browser to lock the pointer to the canvas. Needs a user gesture; no-op headless. */
    requestPointerLock(): void;
    /** Release pointer lock. */
    exitPointerLock(): void;
    /** Is the pointer locked to the canvas right now. */
    readonly pointerLocked: boolean;
}
