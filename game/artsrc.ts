import { game } from './engine.js';
import type { Ctx } from './papers.js';
import { CREST_SLUGS } from './clubs.js';
import { NEW_PART_SOURCES } from './fanParts.js';

/**
 * Pictures the game paints ON TOP OF (a document's blank card, the speech bubble, the fan's parts): they are loaded as
 * `binary` items named `src-<name>` in assets.json (the preload fetches them), decoded here once, and drawn into the
 * per-fan paintings with `blit`. Swapping a file for new art needs no code change. A name that did not load (or a
 * headless run, which never decodes) makes `blit` return false and the caller draws its plain stand-in.
 */
export const SOURCES = [
    'doc-id', 'doc-ticket', 'doc-member', 'doc-vip', 'doc-vax', 'doc-press', 'bubble', 'citation', 'rulebook',
    'fan/fan-body-home', 'fan/fan-body-rival', 'fan/fan-body-vip', 'fan/fan-body-press',
    'fan/fan-face-1', 'fan/fan-face-2', 'fan/fan-face-3', 'fan/fan-face-4',
    'fan/fan-hair-1', 'fan/fan-hair-2', 'fan/fan-hair-3', 'fan/fan-hair-4',
    ...NEW_PART_SOURCES,
    // the muchachos' and El Turco's tell overlays (capoArt.ts)
    'fan/qflare-0', 'fan/qflare-1', 'fan/qflare-2', 'fan/qflare-3', 'fan/qtell-chueco-0', 'fan/qtell-chueco-1', 'fan/qtell-chueco-2', 'fan/qtell-chueco-3', 'fan/qtell-el-tano-0', 'fan/qtell-el-tano-1', 'fan/qtell-el-tano-2', 'fan/qtell-el-tano-3', 'fan/qtell-gordo-mario-0', 'fan/qtell-gordo-mario-1', 'fan/qtell-gordo-mario-2', 'fan/qtell-gordo-mario-3', 'fan/qtell-la-pulga-0', 'fan/qtell-la-pulga-1', 'fan/qtell-la-pulga-2', 'fan/qtell-la-pulga-3', 'fan/tell-chueco', 'fan/tell-el-tano', 'fan/tell-flare', 'fan/tell-gordo-mario', 'fan/tell-la-pulga', 'fan/tell-turco',
    // the stadium through the window, again as a source: the booth repaints it with the home club's crest on the stand and its name on a banner
    'view-sunny', 'view-dusk', 'view-rain', 'queue-fan',
    // the real club crests (assets.json lists them only when REAL_CLUBS is on, see art-sets/switch.mjs): every club in clubs.ts
    ...CREST_SLUGS.flatMap(c => [`crest-${c}`, `crest-s-${c}`]),
];

type Pic = ImageBitmap | OffscreenCanvas;
const bitmaps = new Map<string, Pic>();
const originals = new Map<string, Pic>();   // the art as the Artist drew it (blue and gold), before the home club's colours are put on it

export async function decodeSources(): Promise<void>
{
    for (const name of SOURCES) {
        const key = `src-${name.replace('fan/', '')}`;
        try {
            const bytes = game.assets.get<ArrayBuffer>(key);
            if (!bytes || bytes.byteLength === 0 || typeof createImageBitmap !== 'function') continue;
            const pic = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
            bitmaps.set(name.replace('fan/', ''), pic);
            originals.set(name.replace('fan/', ''), pic);
        } catch { /* a source that did not load: its caller paints a stand-in */ }
    }
}

export const hasSource = (name: string): boolean => bitmaps.has(name);

/** The picture as the Artist drew it, before any home-club tint (kits.ts paints shirts from this). */
export const originalOf = (name: string): Pic | undefined => originals.get(name);

/** Draw a source whole (at x, y, optionally resized), or a crop of it into a box. Returns false when it did not load. */
export function blit(ctx: Ctx, name: string, x = 0, y = 0, w?: number, h?: number): boolean
{
    const b = bitmaps.get(name);
    if (!b) return false;
    ctx.drawImage(b, x, y, w ?? b.width, h ?? b.height);
    return true;
}

export function blitCrop(ctx: Ctx, name: string, sx: number, sy: number, sw: number, sh: number, x: number, y: number, w: number, h: number): boolean
{
    const b = bitmaps.get(name);
    if (!b) return false;
    ctx.drawImage(b, sx, sy, sw, sh, x, y, w, h);
    return true;
}

/** The pixels of a source, recoloured: pixels that are strongly red are painted in `color`, keeping their shading. */
export function blitRecolored(ctx: Ctx, name: string, x: number, y: number, color: string): boolean
{
    const b = bitmaps.get(name);
    if (!b) return false;
    const c = new OffscreenCanvas(b.width, b.height);
    const cc = c.getContext('2d')!;
    cc.drawImage(b, 0, 0);
    const img = cc.getImageData(0, 0, b.width, b.height), d = img.data;
    const tr = parseInt(color.slice(1, 3), 16), tg = parseInt(color.slice(3, 5), 16), tb = parseInt(color.slice(5, 7), 16);
    for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], bl = d[i + 2];
        if (d[i + 3] > 0 && r > 110 && g < 90 && bl < 90) {   // the jersey's red (the dark outline and stripes are left alone)
            const k = r / 190;
            d[i] = Math.min(255, tr * k); d[i + 1] = Math.min(255, tg * k); d[i + 2] = Math.min(255, tb * k);
        }
    }
    cc.putImageData(img, 0, 0);
    ctx.drawImage(c, x, y);
    return true;
}

// ------------------------------------------------------------------ the home club's colours
const rgb = (hex: string): [number, number, number] => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
/** Which of the Artist's pictures carry the home club's blue and gold, and the value (0-1) of the blue they were drawn with. */
// title-art, book-closed and the rulebook page stay AFA (celeste and white) and are deliberately not in this list
// fan-body-home and queue-fan are painted with the club's real kit pattern (kits.ts), so they stay as the Artist drew them
const TINTED: Record<string, number> = { 'doc-ticket': 0.71, 'doc-member': 0.86, 'view-sunny': 0.6, 'view-dusk': 0.6, 'view-rain': 0.6 };
let tintedFor = '';

/**
 * Put the home club's colours on the pictures drawn in Boca's blue and gold: blue pixels become `a` and yellow pixels `b`, each keeping its
 * shading (its value against the picture's own blue). Everything else (skin, ink, the sky) is left alone. Cheap, and done once per choice.
 */
/** Back to the Artist's own blue and gold (the Boca look, which needs no tint). */
export function untintHomeArt(): void
{
    tintedFor = '';
    for (const name of Object.keys(TINTED)) { const o = originals.get(name); if (o) bitmaps.set(name, o); }
}

export function tintHomeArt(a: string, b: string): void
{
    if (tintedFor === a + b) return;
    tintedFor = a + b;
    const ta = rgb(a), tb = rgb(b);
    for (const [name, refV] of Object.entries(TINTED)) {
        const src = originals.get(name);
        if (!src || typeof OffscreenCanvas === 'undefined') continue;
        const c = new OffscreenCanvas(src.width, src.height), cc = c.getContext('2d')!;
        cc.drawImage(src, 0, 0);
        const img = cc.getImageData(0, 0, c.width, c.height), d = img.data;
        for (let i = 0; i < d.length; i += 4) {
            if (d[i + 3] === 0) continue;
            const r = d[i], g = d[i + 1], bl = d[i + 2];
            const mx = Math.max(r, g, bl), mn = Math.min(r, g, bl), v = mx / 255, sat = mx === 0 ? 0 : (mx - mn) / mx;
            if (sat < 0.4) continue;
            let h: number;
            if (mx === r) h = 60 * (((g - bl) / (mx - mn)) % 6); else if (mx === g) h = 60 * ((bl - r) / (mx - mn) + 2); else h = 60 * ((r - g) / (mx - mn) + 4);
            if (h < 0) h += 360;
            if (h >= 195 && h <= 262) {                 // the blue: the club's colour, as light as the blue was
                const k = Math.min(1.35, v / refV);
                d[i] = Math.min(255, ta[0] * k); d[i + 1] = Math.min(255, ta[1] * k); d[i + 2] = Math.min(255, ta[2] * k);
            } else if (h >= 38 && h <= 60 && sat > 0.5) {   // the gold: the trim colour
                const k = Math.min(1.1, v / 0.97);
                d[i] = Math.min(255, tb[0] * k); d[i + 1] = Math.min(255, tb[1] * k); d[i + 2] = Math.min(255, tb[2] * k);
            }
        }
        cc.putImageData(img, 0, 0);
        bitmaps.set(name, c);
    }
}

/**
 * A copy of an Artist source with Boca blue/gold shifted to a club's colours, leaving the stored
 * home-tinted bitmaps alone. Used for a membership pass, which belongs to the club printed on it.
 */
export function clubTinted(name: string, a: string, b: string): Pic | undefined
{
    const src = originals.get(name);
    if (!src || typeof OffscreenCanvas === 'undefined') return src;
    const refV = TINTED[name] ?? 0.86;
    const ta = rgb(a), tb = rgb(b);
    const c = new OffscreenCanvas(src.width, src.height), cc = c.getContext('2d')!;
    cc.drawImage(src, 0, 0);
    const img = cc.getImageData(0, 0, c.width, c.height), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] === 0) continue;
        const r = d[i], g = d[i + 1], bl = d[i + 2];
        const mx = Math.max(r, g, bl), mn = Math.min(r, g, bl), v = mx / 255, sat = mx === 0 ? 0 : (mx - mn) / mx;
        if (sat < 0.4) continue;
        let h: number;
        if (mx === r) h = 60 * (((g - bl) / (mx - mn)) % 6); else if (mx === g) h = 60 * ((bl - r) / (mx - mn) + 2); else h = 60 * ((r - g) / (mx - mn) + 4);
        if (h < 0) h += 360;
        if (h >= 195 && h <= 262) {
            const k = Math.min(1.35, v / refV);
            d[i] = Math.min(255, ta[0] * k); d[i + 1] = Math.min(255, ta[1] * k); d[i + 2] = Math.min(255, ta[2] * k);
        } else if (h >= 38 && h <= 60 && sat > 0.5) {
            const k = Math.min(1.1, v / 0.97);
            d[i] = Math.min(255, tb[0] * k); d[i + 1] = Math.min(255, tb[1] * k); d[i + 2] = Math.min(255, tb[2] * k);
        }
    }
    cc.putImageData(img, 0, 0);
    return c;
}
