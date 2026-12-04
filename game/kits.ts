// The home shirts the fans wear: each club's colours and pattern, with no sponsors.
// The 24 pickable clubs and the three opponent-only crest clubs. Most kits are drawn from the Liga Profesional
// kit grid Ema supplied; Arsenal, Colón, Patronato and Ferro, which are not on that grid, were looked up or given by Ema.

import { originalOf } from './artsrc.js';
import { REAL_CLUBS, homeNow } from './config.js';
import { clubData } from './clubs.js';

type Ctx = OffscreenCanvasRenderingContext2D;

export type Pattern = 'solid' | 'stripes' | 'sash' | 'band' | 'vee' | 'halves';

export type Kit = {
    pattern: Pattern;
    base: string;           // the shirt's main fabric
    secondary: string;      // the sash, stripes, band, V or other half
    trim: string;           // collar and cuffs
    count?: number;         // vertical stripes across the shirt
    sash?: 'tl-br' | 'tr-bl';
    sashW?: number;
    band?: [number, number];  // ny range of a horizontal band
    veeW?: number;
    tip?: number;             // ny of the V's point
};

const rgb = (hex: string): [number, number, number] => [
    parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16),
];

const KIT: Record<string, Kit> = {
    aldosivi:         { pattern: 'stripes', base: '#1a6a2c', secondary: '#f0d020', trim: '#f0d020', count: 7 },
    argentinos:       { pattern: 'sash',    base: '#d02828', secondary: '#ffffff', trim: '#ffffff', sash: 'tl-br', sashW: 0.18 },
    'atletico-tucuman': { pattern: 'stripes', base: '#7ec8e8', secondary: '#ffffff', trim: '#5aa8d0', count: 9 },
    banfield:         { pattern: 'solid',   base: '#1f8a3a', secondary: '#ffffff', trim: '#ffffff' },
    boca:             { pattern: 'band',    base: '#103f91', secondary: '#f7c800', trim: '#f7c800', band: [0.60, 0.98] },
    'central-cordoba': { pattern: 'stripes', base: '#1a1a1e', secondary: '#ffffff', trim: '#1a1a1e', count: 8 },
    defensa:          { pattern: 'solid',   base: '#f0d420', secondary: '#1f9a4a', trim: '#1f7a3a' },
    estudiantes:      { pattern: 'stripes', base: '#d02828', secondary: '#ffffff', trim: '#d02828', count: 7 },
    ferro:            { pattern: 'solid',   base: '#007f3b', secondary: '#ffffff', trim: '#ffffff' },
    gimnasia:         { pattern: 'band',    base: '#f4f4f0', secondary: '#1a2a6a', trim: '#1a2a6a', band: [0.28, 0.50] },
    huracan:          { pattern: 'solid',   base: '#f4f4f0', secondary: '#d02828', trim: '#d02828' },
    independiente:    { pattern: 'solid',   base: '#d4181f', secondary: '#ffffff', trim: '#ffffff' },
    lanus:            { pattern: 'solid',   base: '#8a1a3a', secondary: '#f0f0f0', trim: '#8a1a3a' },
    newells:          { pattern: 'halves',  base: '#d02828', secondary: '#141414', trim: '#141414' },
    platense:         { pattern: 'solid',   base: '#f4f4f0', secondary: '#6b4a2a', trim: '#6b4a2a' },
    racing:           { pattern: 'stripes', base: '#6cb4ee', secondary: '#ffffff', trim: '#6cb4ee', count: 9 },
    river:            { pattern: 'sash',    base: '#f4f4f0', secondary: '#e30613', trim: '#f4f4f0', sash: 'tr-bl', sashW: 0.175 },
    'rosario-central': { pattern: 'stripes', base: '#1a3f8a', secondary: '#f7c800', trim: '#1a3f8a', count: 7 },
    'san-lorenzo':    { pattern: 'stripes', base: '#1b3a7a', secondary: '#b3202f', trim: '#1b3a7a', count: 8 },
    sarmiento:        { pattern: 'solid',   base: '#1a5a30', secondary: '#ffffff', trim: '#1a5a30' },
    talleres:         { pattern: 'stripes', base: '#1a2a6a', secondary: '#ffffff', trim: '#1a2a6a', count: 8 },
    union:            { pattern: 'stripes', base: '#c43040', secondary: '#ffffff', trim: '#c43040', count: 7 },
    velez:            { pattern: 'vee',     base: '#f4f4f0', secondary: '#1a46a0', trim: '#1a46a0', veeW: 0.155, tip: 0.62 },
    colon:            { pattern: 'halves',  base: '#d02828', secondary: '#141414', trim: '#141414' },
    // opponent-only crest clubs
    'godoy-cruz':     { pattern: 'stripes', base: '#1a46a0', secondary: '#ffffff', trim: '#1a46a0', count: 13 },
    arsenal:          { pattern: 'sash',    base: '#6eb4e0', secondary: '#d02828', trim: '#6eb4e0', sash: 'tl-br', sashW: 0.16 },
    patronato:        { pattern: 'stripes', base: '#d02828', secondary: '#141414', trim: '#141414', count: 8 },
};

/** The kit of a club id ('home', or a clubs.ts slug). Null when we are on the fictional set. */
export function kitOf(id: string): Kit | null
{
    if (!REAL_CLUBS) return null;
    const slug = id === 'home' ? homeNow.slug : id;
    if (KIT[slug]) return KIT[slug];
    const c = clubData(slug);
    return { pattern: 'solid', base: c.a, secondary: c.b, trim: c.b };
}

/** About one home fan in five wears a plain shirt in the club colour, not the full pattern. Stable for a name. */
export function plainShirt(seed: string): boolean
{
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
    return (h >>> 0) % 5 === 0;
}

function atPattern(kit: Kit, nx: number, ny: number, plain: boolean): [number, number, number]
{
    const base = rgb(kit.base), sec = rgb(kit.secondary);
    if (plain || kit.pattern === 'solid') return base;
    if (kit.pattern === 'stripes') {
        const n = kit.count ?? 8;
        return Math.floor(nx * n + 0.02) % 2 === 0 ? base : sec;
    }
    if (kit.pattern === 'sash') {
        const w = kit.sashW ?? 0.18;
        const d = kit.sash === 'tr-bl'
            ? Math.abs(nx + ny - 1) / Math.SQRT2
            : Math.abs(nx - ny) / Math.SQRT2;
        return d < w ? sec : base;
    }
    if (kit.pattern === 'band') {
        const [y0, y1] = kit.band ?? [0.58, 0.92];
        return ny >= y0 && ny <= y1 ? sec : base;
    }
    if (kit.pattern === 'halves') return nx < 0.5 ? base : sec;
    if (kit.pattern === 'vee') {
        const tip = kit.tip ?? 0.62, top = 0, span = 0.52, thick = kit.veeW ?? 0.155;
        const yLine = tip - Math.abs(nx - 0.5) * (tip - top) / span;
        const ang = Math.atan(span / Math.max(0.01, tip - top));
        const half = thick / Math.max(0.45, Math.cos(ang));
        return Math.abs(ny - yLine) <= half && ny <= tip + half * 0.4 ? sec : base;
    }
    return base;
}

const lum = (r: number, g: number, b: number): number => 0.299 * r + 0.587 * g + 0.114 * b;

/** The Artist's home body (300x320): the shirt lives in this box. */
const BODY = { x0: 28, x1: 271, y0: 174, y1: 319 };
/** The 4-frame queue strip (60x110 each): the shirt (and the last frame's flag) in each frame. */
const QUEUE_SHIRT: [number, number][] = [[24, 47], [28, 58], [24, 47], [44, 63]];
const QUEUE_PLAIN_FRAME = 2;   // one fan in the line wears a plain club-colour shirt

function isGold(r: number, g: number, b: number): boolean { return r > 180 && g > 140 && b < 80; }
function isBandGray(r: number, g: number, b: number): boolean
{
    return Math.abs(r - 93) < 8 && Math.abs(g - 91) < 8 && Math.abs(b - 105) < 16;
}

/**
 * Recolour every fabric pixel of a body (or queue) picture with `kit`, keeping the Artist's folds and
 * outlines. The baked gold band is treated as fabric, and its shading is taken from the torso above
 * it so it does not leave a rectangle on the new shirt.
 */
function paintFabric(
    data: Uint8ClampedArray, w: number, h: number, kit: Kit,
    inShirt: (x: number, y: number) => boolean,
    uv: (x: number, y: number) => [number, number],
    plainOf: (x: number, y: number) => boolean,
    trimAt: (x: number, y: number) => boolean,
    outside: 'shadow' | 'skip',
): void
{
    const n = w * h;
    const shade = new Float32Array(n);   // 0 unknown, -1 keep (empty or ink), >0 luminance
    const vals: number[] = [];
    for (let i = 0, p = 0; i < n; i++, p += 4) {
        const r = data[p], g = data[p + 1], b = data[p + 2], a = data[p + 3];
        if (a === 0 || Math.max(r, g, b) < 58) { shade[i] = -1; continue; }
        if (isGold(r, g, b) || isBandGray(r, g, b)) { shade[i] = 0; continue; }
        const L = lum(r, g, b);
        shade[i] = L; vals.push(L);
    }
    vals.sort((a, b) => a - b);
    const ref = vals.length ? vals[vals.length >> 1] : 60;
    // extend the torso's shading into the gold band, column by column, then fill any holes sideways
    const last = new Float32Array(w);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (shade[i] > 0) last[x] = shade[i];
        else if (shade[i] === 0 && last[x] > 0) shade[i] = last[x];
    }
    last.fill(0);
    for (let y = h - 1; y >= 0; y--) for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (shade[i] > 0) last[x] = shade[i];
        else if (shade[i] === 0 && last[x] > 0) shade[i] = last[x];
    }
    for (let y = 0; y < h; y++) {
        let known = -1;
        for (let x = 0; x < w; x++) {
            const i = y * w + x;
            if (shade[i] > 0) known = x;
            else if (shade[i] === 0 && known >= 0) shade[i] = shade[y * w + known];
        }
        known = -1;
        for (let x = w - 1; x >= 0; x--) {
            const i = y * w + x;
            if (shade[i] > 0) known = x;
            else if (shade[i] === 0 && known >= 0) shade[i] = shade[y * w + known];
        }
    }

    const trim = rgb(kit.trim), base = rgb(kit.base);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x, p = i * 4;
        if (shade[i] < 0) continue;
        const L = shade[i] > 0 ? shade[i] : ref;
        let col: [number, number, number];
        if (inShirt(x, y)) {
            const [nx, ny] = uv(x, y);
            col = trimAt(x, y) ? trim : atPattern(kit, nx, ny, plainOf(x, y));
        } else if (outside === 'skip') continue;
        else {
            // heads and pants of the queue: a darker reading of the shirt, so a white kit still reads as a person
            col = base;
            const k = (L / ref) * (lum(...base) > 180 ? 0.42 : 0.7);
            data[p] = Math.min(255, Math.round(col[0] * k));
            data[p + 1] = Math.min(255, Math.round(col[1] * k));
            data[p + 2] = Math.min(255, Math.round(col[2] * k));
            continue;
        }
        const k = Math.max(0.4, Math.min(1.25, L / ref));
        data[p] = Math.min(255, Math.round(col[0] * k));
        data[p + 1] = Math.min(255, Math.round(col[1] * k));
        data[p + 2] = Math.min(255, Math.round(col[2] * k));
    }
}

function neckAndCuffs(data: Uint8ClampedArray, w: number, h: number): (x: number, y: number) => boolean
{
    const neck: number[] = [];
    for (let y = BODY.y0; y < BODY.y0 + 55; y++) for (let x = 120; x < 180; x++) {
        const p = (y * w + x) * 4;
        if (data[p + 3] && Math.max(data[p], data[p + 1], data[p + 2]) < 58) neck.push(x, y);
    }
    return (x, y) => {
        if (y >= 300 && (x <= 78 || x >= 222)) return true;
        for (let i = 0; i < neck.length; i += 2) {
            if (Math.abs(x - neck[i]) <= 3 && Math.abs(y - neck[i + 1]) <= 3) return true;
        }
        return false;
    };
}

/** Paint a club kit onto the home fan body and draw it. Returns false when the body did not load. */
export function blitKit(ctx: Ctx, kit: Kit, plain = false): boolean
{
    const src = originalOf('fan-body-home');
    if (!src || typeof OffscreenCanvas === 'undefined') return false;
    // Boca's own art is already the right shirt; a plain Boca fan still goes through the painter
    if (!plain && kit === KIT.boca) {
        ctx.drawImage(src, 0, 0);
        return true;
    }
    const w = src.width, h = src.height;
    const c = new OffscreenCanvas(w, h), cc = c.getContext('2d')!;
    cc.drawImage(src, 0, 0);
    const img = cc.getImageData(0, 0, w, h);
    const trimAt = neckAndCuffs(img.data, w, h);
    const { x0, x1, y0, y1 } = BODY;
    paintFabric(
        img.data, w, h, kit,
        () => true,
        (x, y) => [(x - x0) / (x1 - x0), (y - y0) / (y1 - y0)],
        () => plain,
        trimAt,
        'skip',
    );
    cc.putImageData(img, 0, 0);
    ctx.drawImage(c, 0, 0);
    return true;
}

/** Paint the 4-frame queue strip in the home club's kit (one frame stays a plain club-colour shirt). */
export function blitQueueKit(ctx: Ctx, kit: Kit): boolean
{
    const src = originalOf('queue-fan');
    if (!src || typeof OffscreenCanvas === 'undefined') return false;
    const w = src.width, h = src.height;
    const c = new OffscreenCanvas(w, h), cc = c.getContext('2d')!;
    cc.drawImage(src, 0, 0);
    const img = cc.getImageData(0, 0, w, h);
    paintFabric(
        img.data, w, h, kit,
        (x, y) => {
            const i = Math.floor(x / 60);
            const [a, b] = QUEUE_SHIRT[i] ?? QUEUE_SHIRT[0];
            return y >= a && y <= b;
        },
        (x, y) => {
            const i = Math.floor(x / 60);
            const [a, b] = QUEUE_SHIRT[i] ?? QUEUE_SHIRT[0];
            return [(x - i * 60) / 60, (y - a) / Math.max(1, b - a)];
        },
        (x) => Math.floor(x / 60) === QUEUE_PLAIN_FRAME,
        () => false,
        'shadow',
    );
    cc.putImageData(img, 0, 0);
    ctx.drawImage(c, 0, 0, 240, 110);
    return true;
}
