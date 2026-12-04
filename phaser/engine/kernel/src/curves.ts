/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
/**
 * Catmull–Rom curves, once: a span through four points in any number of dimensions, the scalar form for value curves,
 * and a spline through a list of points sampled by arc length. Paths, rails, trails, outlines and particle value curves
 * all use these rather than keeping their own.
 *
 * `alpha` picks the knot spacing (Barry–Goldman): 0 is uniform, the classic curve; 0.5 is centripetal, the default for
 * paths, which never loops or overshoots when the points are unevenly spaced; 1 is chordal.
 */

/** A point as plain coordinates: `[x, y]`, `[x, y, z]`, or any length, the same for every point of a curve. */
export type CurvePoint = ReadonlyArray<number>;

/**
 * One point of the span from `p1` (t = 0) to `p2` (t = 1), shaped by `p0` before it and `p3` after it. Every point has
 * the same number of coordinates. Written into `out` when given (and returned), so a hot loop allocates nothing.
 */
export function catmullRom(p0: CurvePoint, p1: CurvePoint, p2: CurvePoint, p3: CurvePoint, t: number, alpha = 0.5, out: number[] = []): number[] {
    const n = p1.length;
    if (alpha === 0) {
        // The uniform curve in its polynomial form: the same curve, and cheaper.
        const t2 = t * t, t3 = t2 * t;
        for (let i = 0; i < n; i++) {
            const a = p0[i]!, b = p1[i]!, c = p2[i]!, d = p3[i]!;
            out[i] = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
        }
        out.length = n;
        return out;
    }
    const k0 = 0;
    const k1 = k0 + knot(p0, p1, alpha);
    const k2 = k1 + knot(p1, p2, alpha);
    const k3 = k2 + knot(p2, p3, alpha);
    const u = k1 + (k2 - k1) * t;
    for (let i = 0; i < n; i++) {
        const a1 = mix(p0[i]!, p1[i]!, k0, k1, u), a2 = mix(p1[i]!, p2[i]!, k1, k2, u), a3 = mix(p2[i]!, p3[i]!, k2, k3, u);
        const b1 = mix(a1, a2, k0, k2, u), b2 = mix(a2, a3, k1, k3, u);
        out[i] = mix(b1, b2, k1, k2, u);
    }
    out.length = n;
    return out;
}

/** The scalar span, uniform: for a value curve over time, such as a size or an alpha across a particle's life. */
export function catmullRom1(a: number, b: number, c: number, d: number, t: number): number {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
}

/** How a spline through a list of points is built. */
export interface SplineOptions {
    /** Join the last point back to the first. Default false. */
    closed?: boolean;
    /** Knot spacing: 0 uniform, 0.5 centripetal (default), 1 chordal. */
    alpha?: number;
    /**
     * How an open spline treats its ends, which have no neighbour beyond them: 'mirror' (default) reflects the second
     * point through the first, so the curve leaves the end along the line to its neighbour; 'clamp' repeats the end
     * point, so the curve eases into it.
     */
    ends?: 'mirror' | 'clamp';
    /** Samples per span for the arc-length table. Default 16; more for long, tight curves. */
    samples?: number;
}

/** A spline through a list of points, sampled by arc length, so `at(0.5)` is halfway along it, not halfway through its points. */
export interface Spline {
    /** The points it passes through. */
    readonly points: ReadonlyArray<CurvePoint>;
    /** Whether it joins the last point back to the first. */
    readonly closed: boolean;
    /** Its length, measured along the curve (from the arc-length table, so a close approximation). */
    readonly length: number;
    /** The point a fraction `u` (0..1) of the way along, by arc length. A closed spline wraps `u`; an open one clamps it. */
    at(u: number, out?: number[]): number[];
    /** The point `d` units along the curve from its start. */
    atDistance(d: number, out?: number[]): number[];
    /** The unit direction of travel a fraction `u` of the way along. */
    tangent(u: number, out?: number[]): number[];
    /** Which span a fraction `u` falls in, and how far through that span: `points[span]` to the next. */
    locate(u: number): { span: number; t: number };
}

/** Make a spline through `points` (at least two, all with the same number of coordinates). See {@link SplineOptions}. */
export function createSpline(points: ReadonlyArray<CurvePoint>, options: SplineOptions = {}): Spline {
    if (points.length < 2) throw new Error('createSpline: needs at least two points');
    const dim = points[0]!.length;
    if (points.some(p => p.length !== dim)) throw new Error('createSpline: every point needs the same number of coordinates');
    const closed = options.closed ?? false, alpha = options.alpha ?? 0.5, ends = options.ends ?? 'mirror';
    const samples = Math.max(1, Math.floor(options.samples ?? 16));
    const count = points.length, spans = closed ? count : count - 1;

    const point = (i: number): CurvePoint => {
        if (closed) return points[((i % count) + count) % count]!;
        if (i >= 0 && i < count) return points[i]!;
        const end = i < 0 ? 0 : count - 1, next = i < 0 ? 1 : count - 2;
        if (ends === 'clamp') return points[end]!;
        return points[end]!.map((v, k) => 2 * v - points[next]![k]!);
    };
    const onSpan = (span: number, t: number, out: number[]): number[] =>
        catmullRom(point(span - 1), point(span), point(span + 1), point(span + 2), t, alpha, out);

    // The arc-length table: cumulative length at every sample of every span.
    const table = new Float64Array(spans * samples + 1);
    const prev: number[] = onSpan(0, 0, []), here: number[] = [];
    for (let s = 0, at = 1; s < spans; s++) {
        for (let j = 1; j <= samples; j++, at++) {
            onSpan(s, j / samples, here);
            let d2 = 0;
            for (let k = 0; k < dim; k++) { const dk = here[k]! - prev[k]!; d2 += dk * dk; prev[k] = here[k]!; }
            table[at] = table[at - 1]! + Math.sqrt(d2);
        }
    }
    const length = table[table.length - 1]!;

    const locate = (u: number): { span: number; t: number } => {
        const f = closed ? u - Math.floor(u) : Math.min(1, Math.max(0, u));
        const want = f * length;
        let lo = 0, hi = table.length - 1;
        while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (table[mid]! <= want) lo = mid; else hi = mid; }
        const seg = table[hi]! - table[lo]!;
        const frac = seg > 0 ? (want - table[lo]!) / seg : 0;
        const sample = Math.min(lo + frac, spans * samples);
        const span = Math.min(spans - 1, Math.floor(sample / samples));
        return { span, t: (sample - span * samples) / samples };
    };

    return {
        points, closed, length, locate,
        at(u, out = []) { const { span, t } = locate(u); return onSpan(span, t, out); },
        atDistance(d, out = []) { const { span, t } = locate(length > 0 ? d / length : 0); return onSpan(span, t, out); },
        tangent(u, out = []) {
            const { span, t } = locate(u), e = 1e-4;
            const a = onSpan(span, Math.max(0, t - e), []), b = onSpan(span, Math.min(1, t + e), []);
            let len = 0;
            for (let k = 0; k < dim; k++) { out[k] = b[k]! - a[k]!; len += out[k]! * out[k]!; }
            len = Math.sqrt(len) || 1;
            for (let k = 0; k < dim; k++) out[k] = out[k]! / len;
            out.length = dim;
            return out;
        },
    };
}

/** Knot spacing between two points: their distance to the power alpha, never zero so a repeated point cannot divide by it. */
function knot(a: CurvePoint, b: CurvePoint, alpha: number): number {
    let d2 = 0;
    for (let i = 0; i < a.length; i++) { const d = b[i]! - a[i]!; d2 += d * d; }
    return Math.max(1e-6, Math.pow(d2, alpha / 2));
}

/** Barry–Goldman's blend of two values over the knot interval [ta, tb] at u. */
function mix(a: number, b: number, ta: number, tb: number, u: number): number {
    return a + (b - a) * ((u - ta) / (tb - ta));
}
