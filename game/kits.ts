// The home shirts the fans wear: each club's colours and pattern, with no sponsors.
// The 22 pickable clubs (and the four opponent-only crest clubs) are drawn from the Liga Profesional
// kit grid Ema supplied; Arsenal, Colón and Patronato, which are not on that grid, were looked up.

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
    // opponent-only crest clubs
    'godoy-cruz':     { pattern: 'stripes', base: '#1a46a0', secondary: '#ffffff', trim: '#1a46a0', count: 13 },
    arsenal:          { pattern: 'sash',    base: '#6eb4e0', secondary: '#d02828', trim: '#6eb4e0', sash: 'tl-br', sashW: 0.16 },
    colon:            { pattern: 'halves',  base: '#d02828', secondary: '#141414', trim: '#141414' },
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

/** The kit colour at a normalised point on the shirt (or a stand, a flag). */
export function kitColor(kit: Kit, nx: number, ny: number, plain = false): [number, number, number]
{
    return atPattern(kit, nx, ny, plain);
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

// ------------------------------------------------------------------ the stadium through the window
const VIEW_W = 600, VIEW_H = 360;
/** The right-hand wrap of the bowl: the away end, painted in the classic rival's kit. */
const AWAY_X = 508;
const AWAY_BLEND = 18;
/** Same reference value the old view tint used, so dusk and rain stay darker than a sunny day. */
const SEAT_REF_V = 0.6;

/**
 * Artist masks (assets-incoming/stadium-kits, packed as src-* in assets.json):
 *   view-seats-mask-{sunny,dusk,rain}  600x360 — preferred per-mood seat coverage (red/grey).
 *   view-seats-mask                    600x360 — fallback if a mood mask did not load.
 *   view-away-mask                     600x360 — 0 home, 255 away; multiply with the seat mask.
 *   pennant-strip, pennant-strip-secondary — optional 240x30 bunting.
 * If the masks have not loaded, a soft mask is built from the sunny bowl's blue seats and gold bands.
 */
const MASK_SEATS = 'view-seats-mask';
const MASK_AWAY = 'view-away-mask';

function hueSatVal(r: number, g: number, b: number): [number, number, number]
{
    const R = r / 255, G = g / 255, B = b / 255;
    const mx = Math.max(R, G, B), mn = Math.min(R, G, B), d = mx - mn;
    const v = mx, sat = mx === 0 ? 0 : d / mx;
    let h = 0;
    if (d !== 0) {
        if (mx === R) h = 60 * (((G - B) / d) % 6);
        else if (mx === G) h = 60 * ((B - R) / d + 2);
        else h = 60 * ((R - G) / d + 4);
        if (h < 0) h += 360;
    }
    return [h, sat, v];
}

function readCoverage(src: NonNullable<ReturnType<typeof originalOf>>, channel: 'red' | 'luma'): Uint8Array
{
    const c = new OffscreenCanvas(VIEW_W, VIEW_H), cc = c.getContext('2d')!;
    cc.drawImage(src, 0, 0);
    const d = cc.getImageData(0, 0, VIEW_W, VIEW_H).data;
    const m = new Uint8Array(VIEW_W * VIEW_H);
    for (let i = 0, p = 0; i < m.length; i++, p += 4) {
        m[i] = channel === 'red' ? d[p] : Math.round(lum(d[p], d[p + 1], d[p + 2]));
    }
    return m;
}

function awayRamp(): Uint8Array
{
    const m = new Uint8Array(VIEW_W * VIEW_H);
    for (let y = 0; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x++) {
        const t = (x - (AWAY_X - AWAY_BLEND)) / (AWAY_BLEND * 2);
        m[y * VIEW_W + x] = Math.round(255 * Math.max(0, Math.min(1, t)));
    }
    return m;
}

function dilate(src: Uint8Array, radius: number): Uint8Array
{
    const out = new Uint8Array(src.length);
    for (let y = 0; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x++) {
        let m = 0;
        for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
            const xx = x + dx, yy = y + dy;
            if (xx >= 0 && yy >= 0 && xx < VIEW_W && yy < VIEW_H) m = Math.max(m, src[yy * VIEW_W + xx]);
        }
        out[y * VIEW_W + x] = m;
    }
    return out;
}

function erode(src: Uint8Array, radius: number): Uint8Array
{
    const out = new Uint8Array(src.length);
    for (let y = 0; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x++) {
        let m = 255;
        for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
            const xx = x + dx, yy = y + dy;
            if (xx >= 0 && yy >= 0 && xx < VIEW_W && yy < VIEW_H) m = Math.min(m, src[yy * VIEW_W + xx]);
            else m = 0;
        }
        out[y * VIEW_W + x] = m;
    }
    return out;
}

function boxBlur(src: Uint8Array): Uint8Array
{
    const tmp = new Uint8Array(src.length), out = new Uint8Array(src.length);
    for (let y = 0; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x++) {
        let s = 0, n = 0;
        for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            if (xx >= 0 && xx < VIEW_W) { s += src[y * VIEW_W + xx]; n++; }
        }
        tmp[y * VIEW_W + x] = Math.round(s / n);
    }
    for (let y = 0; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x++) {
        let s = 0, n = 0;
        for (let dy = -1; dy <= 1; dy++) {
            const yy = y + dy;
            if (yy >= 0 && yy < VIEW_H) { s += tmp[yy * VIEW_W + x]; n++; }
        }
        out[y * VIEW_W + x] = Math.round(s / n);
    }
    return out;
}

/** Soft coverage of Boca-blue seats and gold bands on the sunny bowl, then a close and a one-pixel dilate. */
function heuristicSeats(): Uint8Array
{
    const src = originalOf('view-sunny');
    const m = new Uint8Array(VIEW_W * VIEW_H);
    if (!src) return m;
    const c = new OffscreenCanvas(VIEW_W, VIEW_H), cc = c.getContext('2d')!;
    cc.drawImage(src, 0, 0);
    const d = cc.getImageData(0, 0, VIEW_W, VIEW_H).data;
    for (let i = 0, p = 0; i < m.length; i++, p += 4) {
        if (d[p + 3] === 0) continue;
        const [h, sat, v] = hueSatVal(d[p], d[p + 1], d[p + 2]);
        let w = 0;
        if (h >= 195 && h <= 262 && v > 0.08) w = Math.max(0, Math.min(1, (sat - 0.22) / 0.20)) * (0.4 + 0.6 * Math.min(1, v / 0.4));
        else if (h >= 36 && h <= 70 && v > 0.15) w = Math.max(0, Math.min(1, (sat - 0.28) / 0.25));
        m[i] = Math.round(w * 255);
    }
    return boxBlur(dilate(erode(dilate(m, 2), 2), 1));
}

type SeatMaps = { seat: Uint8Array; away: Uint8Array };
const seatMapsByPlace: Partial<Record<'sunny' | 'dusk' | 'rain', SeatMaps>> = {};

function seatMapsOf(place: 'sunny' | 'dusk' | 'rain'): SeatMaps | null
{
    const hit = seatMapsByPlace[place];
    if (hit) return hit;
    if (typeof OffscreenCanvas === 'undefined') return null;
    const art = originalOf('view-seats-mask-' + place) ?? originalOf(MASK_SEATS);
    const seat = art ? readCoverage(art, 'red') : heuristicSeats();
    const awayArt = originalOf(MASK_AWAY);
    const away = awayArt ? readCoverage(awayArt, 'luma') : awayRamp();
    const maps = { seat, away };
    seatMapsByPlace[place] = maps;
    return maps;
}

function pennantInk(kit: Kit, secondary: boolean): [number, number, number]
{
    let hex = secondary ? kit.secondary : kit.base;
    if (hex === '#f4f4f0' || hex === '#ffffff') hex = '#d6dae2';
    if (hex === '#141414' || hex === '#1a1a1e') hex = '#3a3a44';
    return rgb(hex);
}

/** Home tier, right roof, and a short away run: integer 24-pixel steps, as the Artist placed them. */
const PENNANT_RUNS: { x: number; y: number; w: number; end: 'home' | 'away' }[] = [
    { x: 0, y: 96, w: 240, end: 'home' },
    { x: 384, y: 78, w: 120, end: 'home' },
    { x: 504, y: 66, w: 72, end: 'away' },
];

function blitPennants(ctx: Ctx, home: Kit, away: Kit | null): void
{
    const strip = originalOf('pennant-strip');
    if (!strip) return;
    const sheet = new OffscreenCanvas(240, 30), sc = sheet.getContext('2d')!;
    sc.imageSmoothingEnabled = false;
    sc.drawImage(strip, 0, 0);
    const sd = sc.getImageData(0, 0, 240, 30).data;
    const flag = originalOf('pennant-strip-secondary');
    let fd: Uint8ClampedArray | null = null;
    if (flag) { sc.clearRect(0, 0, 240, 30); sc.drawImage(flag, 0, 0); fd = sc.getImageData(0, 0, 240, 30).data; }
    ctx.imageSmoothingEnabled = false;
    for (const run of PENNANT_RUNS) {
        const kit = run.end === 'away' ? away : home;
        if (!kit) continue;
        for (let y = 0; y < 30; y++) for (let x = 0; x < run.w; x++) {
            const p = (y * 240 + (x % 240)) * 4;
            if (sd[p + 3] === 0) continue;
            const g = sd[p];
            if (g < 40) {
                ctx.fillStyle = 'rgb(' + g + ',' + g + ',' + g + ')';
            } else {
                const [cr, cg, cb] = pennantInk(kit, !!(fd && fd[p] > 200));
                const k = g / 178;
                ctx.fillStyle = 'rgb(' + Math.min(255, Math.round(cr * k)) + ',' + Math.min(255, Math.round(cg * k)) + ',' + Math.min(255, Math.round(cb * k)) + ')';
            }
            ctx.fillRect(run.x + x, run.y + y, 1, 1);
        }
    }
}

/**
 * Paint the stadium view in the home club's kit (and the right-hand end in the rival's). The original
 * view is the lighting: each seat keeps its value against the bowl's own mid blue, so dusk and rain
 * stay darker than a sunny day. Coverage is the Artist's per-mood mask when it has loaded. Pennants go on after the seats.
 * Boca's home end stays as the Artist drew it. Returns false when the view did not load.
 */
export function blitViewKit(ctx: Ctx, place: 'sunny' | 'dusk' | 'rain', home: Kit, away: Kit | null): boolean
{
    const src = originalOf('view-' + place);
    if (!src || typeof OffscreenCanvas === 'undefined') return false;
    const c = new OffscreenCanvas(VIEW_W, VIEW_H), cc = c.getContext('2d')!;
    cc.imageSmoothingEnabled = false;
    cc.drawImage(src, 0, 0);
    const maps = seatMapsOf(place);
    if (maps) {
        const img = cc.getImageData(0, 0, VIEW_W, VIEW_H), d = img.data;
        const keepHome = home === KIT.boca;
        for (let y = 0; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x++) {
            const i = y * VIEW_W + x;
            let cov = maps.seat[i] / 255;
            const aw = maps.away[i] / 255;
            if (keepHome) cov *= aw;
            if (cov < 0.02) continue;
            const nxH = x / Math.max(1, AWAY_X - 1), ny = (y - 45) / Math.max(1, 290 - 45);
            const nxA = (x - AWAY_X) / Math.max(1, VIEW_W - 1 - AWAY_X);
            let [cr, cg, cb] = kitColor(home, nxH, ny);
            if (away && aw > 0) {
                const [ar, ag, ab] = kitColor(away, Math.max(0, nxA), ny);
                cr = Math.round(cr * (1 - aw) + ar * aw);
                cg = Math.round(cg * (1 - aw) + ag * aw);
                cb = Math.round(cb * (1 - aw) + ab * aw);
            }
            const p = i * 4;
            const [, , v] = hueSatVal(d[p], d[p + 1], d[p + 2]);
            const k = Math.max(0.18, Math.min(1.25, v / SEAT_REF_V));
            const lr = Math.min(255, Math.round(cr * k));
            const lg = Math.min(255, Math.round(cg * k));
            const lb = Math.min(255, Math.round(cb * k));
            d[p] = Math.round(d[p] * (1 - cov) + lr * cov);
            d[p + 1] = Math.round(d[p + 1] * (1 - cov) + lg * cov);
            d[p + 2] = Math.round(d[p + 2] * (1 - cov) + lb * cov);
        }
        cc.putImageData(img, 0, 0);
        blitPennants(cc, home, away);
    }
    ctx.drawImage(c, 0, 0);
    return true;
}
