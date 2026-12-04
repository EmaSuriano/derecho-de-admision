/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
// The one colour parser, in the kernel: CSS strings at the API boundary, packed rgba8 (0xRRGGBBAA) inside.
const NAMED: Record<string, number> = { white: 0xffffffff, black: 0x000000ff, red: 0xff0000ff, green: 0x00ff00ff, blue: 0x0000ffff, yellow: 0xffff00ff, cyan: 0x00ffffff, magenta: 0xff00ffff, orange: 0xffa500ff, transparent: 0 };

/**
 * Parse a CSS colour to packed rgba8 (`0xRRGGBBAA`, unsigned). Accepts ten named colours (white, black, red, green,
 * blue, yellow, cyan, magenta, orange, transparent), `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb()` / `rgba()`
 * with 0–255 channels (clamped) and a 0–1 or percentage alpha, and `hsl()` / `hsla()` with a hue in degrees,
 * percentages, and a 0–1 or percentage alpha. Case and surrounding space are ignored. Throws on any other form, on a
 * hex digit that is not one, and on an `rgb()` with a part that is not a number or without three or four parts, so a
 * typo does not silently become black. `hsl()` is how a ramp is written by hand: `hsl(${200 + i * 5}, 45%, 60%)`.
 */
export function packColor(css: string): number {
    const s = css.trim().toLowerCase();
    if (s in NAMED) return NAMED[s]!;
    // The whole string is checked, because parseInt reads '#zzz' as NaN and '#1z2' as just its '1'. Any other
    // '#' string falls through to the throw at the end.
    if (/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(s)) {
        const h = s.slice(1);
        if (h.length === 3 || h.length === 4) {
            const r = parseInt(h[0]! + h[0], 16), g = parseInt(h[1]! + h[1], 16), b = parseInt(h[2]! + h[2], 16), a = h.length === 4 ? parseInt(h[3]! + h[3], 16) : 255;
            return ((r << 24) | (g << 16) | (b << 8) | a) >>> 0;
        }
        const v = parseInt(h, 16);
        return h.length === 8 ? v >>> 0 : ((v << 8) | 0xff) >>> 0;
    }
    const m = /^rgba?\(([^)]+)\)$/.exec(s);
    if (m) {
        const parts = m[1]!.split(/[\s,\/]+/).filter(Boolean);
        if (parts.length !== 3 && parts.length !== 4) throw new Error(`color: cannot parse "${css}"`);
        // Number, not parseFloat: '12px' or '50%' as a channel is a typo, and NaN would pack as 0.
        const num = (p: string): number => { const v = p === '' ? NaN : Number(p); if (!Number.isFinite(v)) throw new Error(`color: cannot parse "${css}"`); return v; };
        // Clamped as CSS clamps; `& 255` would wrap 256 round to 0. In range, `| 0` truncates as `& 255` did.
        const ch = (p: string): number => Math.min(255, Math.max(0, num(p))) | 0;
        const aRaw = parts[3];
        const a = aRaw === undefined ? 1 : aRaw.endsWith('%') ? num(aRaw.slice(0, -1)) / 100 : num(aRaw);
        return ((ch(parts[0]!) << 24) | (ch(parts[1]!) << 16) | (ch(parts[2]!) << 8) | Math.round(Math.min(1, Math.max(0, a)) * 255)) >>> 0;
    }
    const hs = /^hsla?\(([^)]+)\)$/.exec(s);
    if (hs) {
        const parts = hs[1]!.split(/[\s,\/]+/).filter(Boolean);
        // NaN would sail through the clamps and pack as transparent black, which is precisely the silent
        // typo this parser exists to refuse.
        const hueRaw = parseFloat(parts[0] ?? '');
        if (!Number.isFinite(hueRaw)) throw new Error(`color: cannot parse "${css}"`);
        const h = (((hueRaw % 360) + 360) % 360) / 360;
        const satRaw = parseFloat(parts[1] ?? ''), lRaw = parseFloat(parts[2] ?? '');
        if (!Number.isFinite(satRaw) || !Number.isFinite(lRaw)) throw new Error(`color: cannot parse "${css}"`);
        const sat = Math.min(1, Math.max(0, satRaw / 100));
        const l = Math.min(1, Math.max(0, lRaw / 100));
        const aRaw = parts[3];
        const a = aRaw === undefined ? 1 : Math.min(1, Math.max(0, aRaw.endsWith('%') ? parseFloat(aRaw) / 100 : parseFloat(aRaw)));
        const c = (1 - Math.abs(2 * l - 1)) * sat, x = c * (1 - Math.abs(((h * 6) % 2) - 1)), m2 = l - c / 2;
        const seg = Math.floor(h * 6) % 6;
        const rgbSeg: ReadonlyArray<readonly [number, number, number]> = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]];
        const [r1, g1, b1] = rgbSeg[seg]!;
        const q = (v: number): number => Math.round(Math.min(1, Math.max(0, v + m2)) * 255);
        return ((q(r1) << 24) | (q(g1) << 16) | (q(b1) << 8) | Math.round(a * 255)) >>> 0;
    }
    throw new Error(`color: cannot parse "${css}"`);
}

/** Packed rgba8 → a CSS hex string: `#rrggbb` when alpha is 255, else `#rrggbbaa`. */
export function unpackColor(packed: number): string {
    const r = (packed >>> 24) & 255, g = (packed >>> 16) & 255, b = (packed >>> 8) & 255, a = packed & 255;
    const hex = (n: number) => n.toString(16).padStart(2, '0');
    return a === 255 ? `#${hex(r)}${hex(g)}${hex(b)}` : `#${hex(r)}${hex(g)}${hex(b)}${hex(a)}`;
}

/**
 * Any CSS colour `packColor` reads, as three floats 0..1 (r, g, b), alpha dropped: what a shader uniform or a vertex
 * colour wants. The one place a pack turns a colour option into floats, so a name, `rgb()` or `hsl()` works everywhere.
 */
export function colorRgb(css: string): [number, number, number] {
    const c = packColor(css);
    return [((c >>> 24) & 255) / 255, ((c >>> 16) & 255) / 255, ((c >>> 8) & 255) / 255];
}

/** Unpack to four floats 0..1 (r, g, b, a) into `out` at offset `o`. For backends filling a uniform or vertex buffer. */
export function colorToFloats(packed: number, out: Float32Array, o: number): void {
    out[o] = ((packed >>> 24) & 255) / 255; out[o + 1] = ((packed >>> 16) & 255) / 255; out[o + 2] = ((packed >>> 8) & 255) / 255; out[o + 3] = (packed & 255) / 255;
}
