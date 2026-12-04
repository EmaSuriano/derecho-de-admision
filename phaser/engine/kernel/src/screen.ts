/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
/*
 * The screen policy is a manifest setting. Game code never sees the physical canvas: it sees world units through a
 * world pack and logical pixels through `world-screen`. Resizes reach worlds through the `app.resize` hook.
 */

/** How the logical screen maps onto the page; see `ScreenPolicy.fit`. */
export type Fit = 'letterbox' | 'height' | 'fill' | 'fixed';

/** How the logical screen maps onto the page. */
export interface ScreenPolicy {
    /** Written by the engine: the insets, in logical pixels, that notches, rounded corners and the software keyboard take from the canvas. Zero headless. */
    safe?: Readonly<{ top: number; right: number; bottom: number; left: number }>;
    /** Logical width in pixels; what worlds and HUDs see. Under `'height'` and `'fill'` this is the
     *  STARTING width — the host's aspect sets it from then on, so read it, never assume it. */
    width: number;
    /** Logical height in pixels. */
    height: number;
    /**
     * How the logical screen maps onto the host.
     *
     * - `'letterbox'` — scale to fit the host, keeping the aspect and the logical size. Bars where the aspect does not match.
     * - `'height'` — fill the host, keeping `height` as the logical height and taking the WIDTH from the
     *   host's aspect. Nothing is cropped and there are no bars: a wider window simply sees more world at
     *   the same scale. This is what a game or a demo that should fill the page almost always wants, and
     *   it is the only fit where the author can rely on a fixed scale — read `width` at runtime rather
     *   than assuming it (`world.view`, `world.vw/vh`, `screen.vw/vh`).
     * - `'fill'` — the logical size BECOMES the host size, so one logical pixel is one CSS pixel and the
     *   scale changes with the window. For a page-sized UI, not for a world.
     * - `'fixed'` — the canvas is `width`×`height` CSS pixels, whatever size the host is.
     */
    fit: Fit;
    /**
     * CSS pixels per LOGICAL pixel — **written by the engine**, on every resize, exactly as `width` and
     * `height` are under `'fill'` and `'height'`. 1 headless, and 1 whenever the two coincide.
     *
     * It is the only way to ask for a REAL size. A logical pixel is whatever the fit made it: a game authored
     * 270 logical pixels wide on a 928px canvas has a `cssScale` of 3.44, so its 10-unit HUD text lands as 34 CSS
     * pixels. That is the right default — a HUD that scales with the game looks deliberate on any display — and
     * `10 / cssScale` is how to say "ten CSS pixels" when it is not (`world-screen`'s `screen.px(10)` does the same).
     */
    cssScale?: number;
    /** Nearest-neighbour magnification for pixel art; backends read it. Default false. */
    pixelArt?: boolean;
    /** Highest device pixel ratio to render at: the backing store is the CSS size × min(devicePixelRatio, dprCap). Default 2. */
    dprCap?: number;
    /**
     * The colour the frame is cleared to, `'#rrggbb'` or `'#rrggbbaa'`. Default a near-black `'#14171c'`.
     * Anything a game draws behind everything else — a sky, a parallax, a backdrop pack — covers it; this is
     * what shows where nothing does. Letterbox bars are outside the canvas: they are the host element's own background.
     */
    background?: string;
}

/** What a backend sees: the canvas and its sizes. Never reachable from game code. */
export interface Surface {
    /** The canvas the backend draws to: an HTML canvas in a page, an OffscreenCanvas (or a stand-in) headless. */
    readonly canvas: HTMLCanvasElement | OffscreenCanvas;
    /** Put another canvas in the page in place of this one, keeping its size and style: a backend that probed a canvas of its own during boot adopts it here, before input attaches. */
    replaceCanvas(canvas: HTMLCanvasElement): void;
    /** Logical width in pixels. The backing store is the canvas's CSS size × `dpr`. */
    readonly width: number;
    /** Logical height in pixels. */
    readonly height: number;
    /** Device pixel ratio in use, after `dprCap`. 1 headless. */
    readonly dpr: number;
    /** Letterbox offset in physical pixels. Always 0 from the kernel: under `'letterbox'` the canvas element itself is sized to the fitted box, and the bars are the page around it. */
    readonly offsetX: number;
    /** Letterbox offset in physical pixels; 0, as `offsetX`. */
    readonly offsetY: number;
    /** Safe-area insets in logical pixels (notches), for `world-screen`. */
    readonly safe: { top: number; right: number; bottom: number; left: number };
    /** The clear colour as rgba 0..1, parsed once from the policy's `background` hex. */
    readonly clear: { r: number; g: number; b: number; a: number };
}
