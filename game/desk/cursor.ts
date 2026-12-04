// One cursor for the mouse, a finger, or a gamepad's left stick with A to press and drag.
import { game } from '../engine.js';

const PAD_SPEED = 820;      // screen units a second at full stick
const DEAD = 0.2;

export type Cursor = { x: number; y: number; down: boolean; pressed: boolean; released: boolean };

let padX = 360, padY = 800, padDown = false, padActive = false;
let lastX = 360, lastY = 800, wasDown = false;
let mark: ReturnType<typeof game.spawn> | null = null;

export function cursorEnter(): void
{
    padDown = false; wasDown = false;
    mark = game.spawn({ id: 'pad-cursor', texture: 'pad-cursor', x: padX, y: padY, layer: 'hud', visible: false });
}

export function readCursor(dt: number): Cursor
{
    const pad = game.input.gamepads[0];
    if (pad?.connected) {
        const ax = pad.axis('lx'), ay = pad.axis('ly');
        if (Math.abs(ax) > DEAD || Math.abs(ay) > DEAD || pad.button('a')) padActive = true;
        if (Math.abs(ax) > DEAD) padX = Math.max(0, Math.min(720, padX + ax * PAD_SPEED * dt));
        if (Math.abs(ay) > DEAD) padY = Math.max(0, Math.min(1280, padY + ay * PAD_SPEED * dt));
    }
    const p = game.input.pointer;
    if (p && (p.pressed || p.down || p.released)) padActive = false;
    if (mark?.alive) { mark.visible = padActive; mark.x = padX + 10; mark.y = padY + 16; }   // the hand's index fingertip is at (8, 2) of its 36x36 picture
    if (padActive && pad?.connected) {
        const down = pad.button('a');
        const c = { x: padX, y: padY, down, pressed: down && !padDown, released: !down && padDown };
        padDown = down;
        return c;
    }
    if (p) { lastX = p.x; lastY = p.y; }
    const down = p?.down ?? false;
    const c = { x: lastX, y: lastY, down, pressed: p?.pressed ?? false, released: (p?.released ?? false) || (wasDown && !p) };
    wasDown = down;
    return c;
}

/** The gamepad's Start, read as an edge. */
let startWas = false;
export function padStart(): boolean
{
    const pad = game.input.gamepads[0];
    const now = !!pad?.connected && pad.button('start');
    const edge = now && !startWas;
    startWas = now;
    return edge;
}

/** The gamepad's bumpers or D-pad left/right, read as an edge: -1 is the previous tab of the rulebook, 1 the next, 0 none. */
let tabWas = 0;
export function padTab(): -1 | 0 | 1
{
    const pad = game.input.gamepads[0];
    if (!pad?.connected) { tabWas = 0; return 0; }
    const now = pad.button('lb') || pad.button('left') ? -1 : pad.button('rb') || pad.button('right') ? 1 : 0;
    const edge = now !== tabWas ? now : 0;
    tabWas = now;
    return edge;
}
