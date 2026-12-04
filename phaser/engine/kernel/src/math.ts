/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
/*!
 * The functions below are ported from fdlibm 5.3 (http://www.netlib.org/fdlibm):
 * Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
 * Developed at SunSoft, a Sun Microsystems, Inc. business.
 * Permission to use, copy, modify, and distribute this software is freely granted, provided that this notice
 * is preserved.
 */
/**
 * Deterministic maths. ECMAScript leaves `Math.sin`, `Math.pow`, `Math.hypot` and the other transcendental functions
 * "implementation-approximated", and engines do differ in the last bit, even two versions of V8. A last bit is enough
 * to desync a lockstep game or to send a replay down another path on another machine (Law 4).
 *
 * Here they are computed by fixed algorithms (fdlibm's, error under one ulp) from exactly specified operations only:
 * `+ - * /`, `Math.sqrt`, `Math.floor`, `Math.abs` and the bits of a double. Every engine returns the same bits.
 *
 * Nothing calls these by name. The bakery makes `deterministicMath` the `Math` of every bundle it builds (game code,
 * packs and bundled libraries alike), and turns `a ** b` into `Math.pow(a, b)`; a Node host (a test, a server) calls
 * `installDeterministicMath()`. Game code keeps writing `Math.sin`.
 *
 * This file never names the global `Math`: in a bundle, `Math` is this module's export.
 */

const host: Math = globalThis.Math;
const abs = host.abs, sqrt = host.sqrt, floor = host.floor;

// The words of a double, fdlibm's __HI (signed) and __LO (unsigned), through one shared buffer.
const f64 = new Float64Array(1);
const u32 = new Uint32Array(f64.buffer);
const HI = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1 ? 1 : 0, LO = 1 - HI;
const hiWord = (x: number): number => { f64[0] = x; return u32[HI]! | 0; };
const loWord = (x: number): number => { f64[0] = x; return u32[LO]!; };
const fromWords = (hi: number, lo: number): number => { u32[HI] = hi; u32[LO] = lo; return f64[0]!; };
const withHi = (x: number, hi: number): number => { f64[0] = x; u32[HI] = hi; return f64[0]!; };
const withLo = (x: number, lo: number): number => { f64[0] = x; u32[LO] = lo; return f64[0]!; };
const copysign = (x: number, y: number): number => (hiWord(y) < 0 ? -abs(x) : abs(x));

const HUGE = 1.0e300, TINY = 1.0e-300;
const TWO24 = 1.67772160000000000000e+07;     /* 0x41700000, 0x00000000 */
const TWON24 = 5.96046447753906250000e-08;    /* 0x3E700000, 0x00000000 */
const TWO54 = 1.80143985094819840000e+16;     /* 0x43500000, 0x00000000 */
const TWOM54 = 5.55111512312578270212e-17;    /* 0x3C900000, 0x00000000 */

/** x * 2^n, rounded once. */
function scalbn(x: number, n: number): number {
    let hx = hiWord(x);
    const lx = loWord(x);
    let k = (hx & 0x7ff00000) >> 20;
    if (k === 0) {
        if ((lx | (hx & 0x7fffffff)) === 0) return x;
        x *= TWO54; hx = hiWord(x); k = ((hx & 0x7ff00000) >> 20) - 54;
        if (n < -50000) return TINY * x;
    }
    if (k === 0x7ff) return x + x;
    k += n;
    if (k > 0x7fe) return HUGE * copysign(HUGE, x);
    if (k > 0) return withHi(x, (hx & 0x800fffff) | (k << 20));
    if (k <= -54) return n > 50000 ? HUGE * copysign(HUGE, x) : TINY * copysign(TINY, x);
    return withHi(x, (hx & 0x800fffff) | ((k + 54) << 20)) * TWOM54;
}

// ───────────────────────────────────────────── argument reduction for sin, cos and tan

const TWO_OVER_PI = [
    0xA2F983, 0x6E4E44, 0x1529FC, 0x2757D1, 0xF534DD, 0xC0DB62, 0x95993C, 0x439041, 0xFE5163, 0xABDEBB, 0xC561B7,
    0x246E3A, 0x424DD2, 0xE00649, 0x2EEA09, 0xD1921C, 0xFE1DEB, 0x1CB129, 0xA73EE8, 0x8235F5, 0x2EBB44, 0x84E99C,
    0x7026B4, 0x5F7E41, 0x3991D6, 0x398353, 0x39F49C, 0x845F8B, 0xBDF928, 0x3B1FF8, 0x97FFDE, 0x05980F, 0xEF2F11,
    0x8B5A0A, 0x6D1F6D, 0x367ECF, 0x27CB09, 0xB74F46, 0x3F669E, 0x5FEA2D, 0x7527BA, 0xC7EBE5, 0xF17B3D, 0x0739F7,
    0x8A5292, 0xEA6BFB, 0x5FB11F, 0x8D5D08, 0x560330, 0x46FC7B, 0x6BABF0, 0xCFBC20, 0x9AF436, 0x1DA9E3, 0x91615E,
    0xE61B08, 0x659985, 0x5F14A0, 0x68408D, 0xFFD880, 0x4D7327, 0x310606, 0x1556CA, 0x73A8C9, 0x60E27B, 0xC08C6B,
];
const PIO2 = [
    1.57079625129699707031e+00, /* 0x3FF921FB, 0x40000000 */
    7.54978941586159635335e-08, /* 0x3E74442D, 0x00000000 */
    5.39030252995776476554e-15, /* 0x3CF84698, 0x80000000 */
    3.28200341580791294123e-22, /* 0x3B78CC51, 0x60000000 */
    1.27065575308067607349e-29, /* 0x39F01B83, 0x80000000 */
    1.22933308981111328932e-36, /* 0x387A2520, 0x40000000 */
    2.73370053816464559624e-44, /* 0x36E38222, 0x80000000 */
    2.16741683877804819444e-51, /* 0x3569F31D, 0x00000000 */
];
const iq = new Int32Array(20), fr = new Float64Array(20), fq = new Float64Array(20), qr = new Float64Array(20);
const tx = new Float64Array(3);
/** The reduced argument, written by remPio2 and kernelRemPio2: x - n*pi/2 = ry[0] + ry[1]. (A typed array, not two
 * module-level lets: an engine checks a module-level let for its temporal dead zone on every access.) */
const ry = new Float64Array(2);

/** Payne-Hanek reduction of a large argument, given as 24-bit pieces in tx (fdlibm's __kernel_rem_pio2, double precision). */
function kernelRemPio2(e0: number, nx: number): number {
    const jk = 4, jp = jk, jx = nx - 1;
    let jv = ((e0 - 3) / 24) | 0;
    if (jv < 0) jv = 0;
    let q0 = e0 - 24 * (jv + 1);
    for (let i = 0, j = jv - jx; i <= jx + jk; i++, j++) fr[i] = j < 0 ? 0 : TWO_OVER_PI[j]!;
    for (let i = 0; i <= jk; i++) {
        let fw = 0;
        for (let j = 0; j <= jx; j++) fw += tx[j]! * fr[jx + i - j]!;
        qr[i] = fw;
    }
    let jz = jk, z = 0, n = 0, ih = 0, fw = 0;
    for (;;) {
        // distill q[] into iq[] reversingly
        z = qr[jz]!;
        for (let i = 0, j = jz; j > 0; i++, j--) {
            fw = (TWON24 * z) | 0;
            iq[i] = (z - TWO24 * fw) | 0;
            z = qr[j - 1]! + fw;
        }
        z = scalbn(z, q0);
        z -= 8 * floor(z * 0.125);
        n = z | 0;
        z -= n;
        ih = 0;
        if (q0 > 0) {
            const i = iq[jz - 1]! >> (24 - q0);
            n += i;
            iq[jz - 1]! -= i << (24 - q0);
            ih = iq[jz - 1]! >> (23 - q0);
        } else if (q0 === 0) ih = iq[jz - 1]! >> 23;
        else if (z >= 0.5) ih = 2;
        if (ih > 0) {
            n += 1;
            let carry = 0;
            for (let i = 0; i < jz; i++) {
                const j = iq[i]!;
                if (carry === 0) {
                    if (j !== 0) { carry = 1; iq[i] = 0x1000000 - j; }
                } else iq[i] = 0xffffff - j;
            }
            if (q0 === 1) iq[jz - 1]! &= 0x7fffff;
            else if (q0 === 2) iq[jz - 1]! &= 0x3fffff;
            if (ih === 2) {
                z = 1 - z;
                if (carry !== 0) z -= scalbn(1, q0);
            }
        }
        if (z === 0) {
            let j = 0;
            for (let i = jz - 1; i >= jk; i--) j |= iq[i]!;
            if (j === 0) {
                let k = 1;
                while (iq[jk - k] === 0) k++;
                for (let i = jz + 1; i <= jz + k; i++) {
                    fr[jx + i] = TWO_OVER_PI[jv + i]!;
                    let f = 0;
                    for (let jj = 0; jj <= jx; jj++) f += tx[jj]! * fr[jx + i - jj]!;
                    qr[i] = f;
                }
                jz += k;
                continue;
            }
        }
        break;
    }
    // chop off zero terms
    if (z === 0) {
        jz -= 1; q0 -= 24;
        while (iq[jz] === 0) { jz--; q0 -= 24; }
    } else {
        z = scalbn(z, -q0);
        if (z >= TWO24) {
            fw = (TWON24 * z) | 0;
            iq[jz] = (z - TWO24 * fw) | 0;
            jz += 1; q0 += 24;
            iq[jz] = fw;
        } else iq[jz] = z | 0;
    }
    fw = scalbn(1, q0);
    for (let i = jz; i >= 0; i--) { qr[i] = fw * iq[i]!; fw *= TWON24; }
    for (let i = jz; i >= 0; i--) {
        fw = 0;
        for (let k = 0; k <= jp && k <= jz - i; k++) fw += PIO2[k]! * qr[i + k]!;
        fq[jz - i] = fw;
    }
    fw = 0;
    for (let i = jz; i >= 0; i--) fw += fq[i]!;
    ry[0] = ih === 0 ? fw : -fw;
    fw = fq[0]! - fw;
    for (let i = 1; i <= jz; i++) fw += fq[i]!;
    ry[1] = ih === 0 ? fw : -fw;
    return n & 7;
}

const INVPIO2 = 6.36619772367581382433e-01;   /* 0x3FE45F30, 0x6DC9C883 */
const PIO2_1 = 1.57079632673412561417e+00;    /* 0x3FF921FB, 0x54400000 */
const PIO2_1T = 6.07710050650619224932e-11;   /* 0x3DD0B461, 0x1A626331 */
const PIO2_2 = 6.07710050630396597660e-11;    /* 0x3DD0B461, 0x1A600000 */
const PIO2_2T = 2.02226624879595063154e-21;   /* 0x3BA3198A, 0x2E037073 */
const PIO2_3 = 2.02226624871116645580e-21;    /* 0x3BA3198A, 0x2E000000 */
const PIO2_3T = 8.47842766036889956997e-32;   /* 0x397B839A, 0x252049C1 */
const NPIO2_HW = [
    0x3FF921FB, 0x400921FB, 0x4012D97C, 0x401921FB, 0x401F6A7A, 0x4022D97C, 0x4025FDBB, 0x402921FB, 0x402C463A,
    0x402F6A7A, 0x4031475C, 0x4032D97C, 0x40346B9C, 0x4035FDBB, 0x40378FDB, 0x403921FB, 0x403AB41B, 0x403C463A,
    0x403DD85A, 0x403F6A7A, 0x40407E4C, 0x4041475C, 0x4042106C, 0x4042D97C, 0x4043A28C, 0x40446B9C, 0x404534AC,
    0x4045FDBB, 0x4046C6CB, 0x40478FDB, 0x404858EB, 0x404921FB,
];

// fdlibm tests a double's high word against thresholds; the same tests as comparisons with the boundary doubles
// skip reading the bits, which is most of the cost in an engine.
const PIO4_MAX = fromWords(0x3fe921fb, 0xffffffff);     // |x| <= this: high word <= 0x3fe921fb
const THREE_PIO4 = fromWords(0x4002d97c, 0);            // |x| < this: high word < 0x4002d97c
const PIO2_WORD_LO = fromWords(0x3ff921fb, 0), PIO2_WORD_HI = fromWords(0x3ff921fc, 0); // high word === 0x3ff921fb
const MEDIUM_MAX = fromWords(0x413921fb, 0xffffffff);   // |x| <= 2^19 * pi/2
const TWOM27 = fromWords(0x3e400000, 0), TWOM28 = fromWords(0x3e300000, 0);

/** n, with x - n*pi/2 = ry[0] + ry[1] and |ry[0] + ry[1]| <= pi/4 (fdlibm's __ieee754_rem_pio2). */
function remPio2(x: number): number {
    const ax = abs(x);
    if (ax <= PIO4_MAX) { ry[0] = x; ry[1] = 0; return 0; }
    if (ax < THREE_PIO4) { // n = +-1
        const nearPio2 = ax >= PIO2_WORD_LO && ax < PIO2_WORD_HI;
        if (x > 0) {
            let z = x - PIO2_1;
            if (!nearPio2) { ry[0] = z - PIO2_1T; ry[1] = (z - ry[0]!) - PIO2_1T; }
            else { z -= PIO2_2; ry[0] = z - PIO2_2T; ry[1] = (z - ry[0]!) - PIO2_2T; }
            return 1;
        }
        let z = x + PIO2_1;
        if (!nearPio2) { ry[0] = z + PIO2_1T; ry[1] = (z - ry[0]!) + PIO2_1T; }
        else { z += PIO2_2; ry[0] = z + PIO2_2T; ry[1] = (z - ry[0]!) + PIO2_2T; }
        return -1;
    }
    const hx = hiWord(x), ix = hx & 0x7fffffff;
    if (ax <= MEDIUM_MAX) {
        let t = ax;
        const n = (t * INVPIO2 + 0.5) | 0, fn = n;
        let r = t - fn * PIO2_1, w = fn * PIO2_1T;
        if (n < 32 && ix !== NPIO2_HW[n - 1]) ry[0] = r - w;
        else {
            const j = ix >> 20;
            ry[0] = r - w;
            let i = j - ((hiWord(ry[0]!) >> 20) & 0x7ff);
            if (i > 16) { // 2nd iteration, good to 118 bits
                t = r; w = fn * PIO2_2; r = t - w; w = fn * PIO2_2T - ((t - r) - w); ry[0] = r - w;
                i = j - ((hiWord(ry[0]!) >> 20) & 0x7ff);
                if (i > 49) { // 3rd iteration, 151 bits
                    t = r; w = fn * PIO2_3; r = t - w; w = fn * PIO2_3T - ((t - r) - w); ry[0] = r - w;
                }
            }
        }
        ry[1] = (r - ry[0]!) - w;
        if (hx < 0) { ry[0] = -ry[0]!; ry[1] = -ry[1]!; return -n; }
        return n;
    }
    if (ix >= 0x7ff00000) { ry[0] = NaN; ry[1] = NaN; return 0; }
    // large: z = scalbn(|x|, ilogb(x) - 23), split into 24-bit pieces
    const e0 = (ix >> 20) - 1046;
    let z = fromWords(ix - (e0 << 20), loWord(x));
    for (let i = 0; i < 2; i++) { tx[i] = z | 0; z = (z - tx[i]!) * TWO24; }
    tx[2] = z;
    let nx = 3;
    while (tx[nx - 1] === 0) nx--;
    const n = kernelRemPio2(e0, nx);
    if (hx < 0) { ry[0] = -ry[0]!; ry[1] = -ry[1]!; return -n; }
    return n;
}

const S1 = -1.66666666666666324348e-01;  /* 0xBFC55555, 0x55555549 */
const S2 = 8.33333333332248946124e-03;   /* 0x3F811111, 0x1110F8A6 */
const S3 = -1.98412698298579493134e-04;  /* 0xBF2A01A0, 0x19C161D5 */
const S4 = 2.75573137070700676789e-06;   /* 0x3EC71DE3, 0x57B1FE7D */
const S5 = -2.50507602534068634195e-08;  /* 0xBE5AE5E6, 0x8A2B9CEB */
const S6 = 1.58969099521155010221e-10;   /* 0x3DE5D93A, 0x5ACFD57C */
/** sin(x + y) on [-pi/4, pi/4]; iy says whether y is 0 (fdlibm's __kernel_sin). */
function kSin(x: number, y: number, iy: number): number {
    if (abs(x) < TWOM27) return x;
    const z = x * x, v = z * x, r = S2 + z * (S3 + z * (S4 + z * (S5 + z * S6)));
    return iy === 0 ? x + v * (S1 + z * r) : x - ((z * (0.5 * y - v * r) - y) - v * S1);
}

const C1 = 4.16666666666666019037e-02;   /* 0x3FA55555, 0x5555554C */
const C2 = -1.38888888888741095749e-03;  /* 0xBF56C16C, 0x16C15177 */
const C3 = 2.48015872894767294178e-05;   /* 0x3EFA01A0, 0x19CB1590 */
const C4 = -2.75573143513906633035e-07;  /* 0xBE927E4F, 0x809C52AD */
const C5 = 2.08757232129817482790e-09;   /* 0x3E21EE9E, 0xBDB4B1C4 */
const C6 = -1.13596475577881948265e-11;  /* 0xBDA8FAE9, 0xBE8838D4 */
/** cos(x + y) on [-pi/4, pi/4] (fdlibm's __kernel_cos). */
const COS_SMALL = fromWords(0x3fd33333, 0), COS_BIG = fromWords(0x3fe90001, 0); // 0.3, past 0.78125
function kCos(x: number, y: number): number {
    const ax = abs(x);
    if (ax < TWOM27) return 1;
    const z = x * x, r = z * (C1 + z * (C2 + z * (C3 + z * (C4 + z * (C5 + z * C6)))));
    if (ax < COS_SMALL) return 1 - (0.5 * z - (z * r - x * y));
    const qx = ax >= COS_BIG ? 0.28125 : fromWords((hiWord(x) & 0x7fffffff) - 0x00200000, 0); // x/4
    const hz = 0.5 * z - qx, a = 1 - qx;
    return a - (hz - (z * r - x * y));
}

const T = [
    3.33333333333334091986e-01,  /* 0x3FD55555, 0x55555563 */
    1.33333333333201242699e-01,  /* 0x3FC11111, 0x1110FE7A */
    5.39682539762260521377e-02,  /* 0x3FABA1BA, 0x1BB341FE */
    2.18694882948595424599e-02,  /* 0x3F9664F4, 0x8406D637 */
    8.86323982359930005737e-03,  /* 0x3F8226E3, 0xE96E8493 */
    3.59207910759131235356e-03,  /* 0x3F6D6D22, 0xC9560328 */
    1.45620945432529025516e-03,  /* 0x3F57DBC8, 0xFEE08315 */
    5.88041240820264096874e-04,  /* 0x3F4344D8, 0xF2F26501 */
    2.46463134818469906812e-04,  /* 0x3F3026F7, 0x1A8D1068 */
    7.81794442939557092300e-05,  /* 0x3F147E88, 0xA03792A6 */
    7.14072491382608190305e-05,  /* 0x3F12B80F, 0x32F0A7E9 */
    -1.85586374855275456654e-05, /* 0xBEF375CB, 0xDB605373 */
    2.59073051863633712884e-05,  /* 0x3EFB2A70, 0x74BF7AD4 */
];
const PIO4 = 7.85398163397448278999e-01;   /* 0x3FE921FB, 0x54442D18 */
const PIO4LO = 3.06161699786838301793e-17; /* 0x3C81A626, 0x33145C07 */
/** tan(x + y) on [-pi/4, pi/4] when iy is 1, -1/tan when iy is -1 (fdlibm's __kernel_tan). */
const TAN_BIG = fromWords(0x3fe59428, 0); // 0.6744
function kTan(x: number, y: number, iy: number): number {
    const ax = abs(x), neg = x < 0, big = ax >= TAN_BIG;
    if (ax < TWOM28) {
        if (x === 0 && iy === -1) return 1 / ax;
        if (iy === 1) return x;
        const w = x + y, z = withLo(w, 0), v = y - (z - x), a = -1 / w, t = withLo(a, 0), s = 1 + t * z;
        return t + a * (s + t * v);
    }
    if (big) {
        if (neg) { x = -x; y = -y; }
        const z = PIO4 - x, w = PIO4LO - y;
        x = z + w; y = 0;
    }
    const z = x * x, w = z * z;
    let r = T[1]! + w * (T[3]! + w * (T[5]! + w * (T[7]! + w * (T[9]! + w * T[11]!))));
    let v = z * (T[2]! + w * (T[4]! + w * (T[6]! + w * (T[8]! + w * (T[10]! + w * T[12]!)))));
    const s = z * x;
    r = y + z * (s * (r + v) + y);
    r += T[0]! * s;
    const sum = x + r;
    if (big) {
        v = iy;
        return (neg ? -1 : 1) * (v - 2 * (x - (sum * sum / (sum + v) - r)));
    }
    if (iy === 1) return sum;
    // -1/(x + r), computed accurately
    const zz = withLo(sum, 0), vv = r - (zz - x), a = -1 / sum, t = withLo(a, 0), ss = 1 + t * zz;
    return t + a * (ss + t * vv);
}

function sin(x: number): number {
    x = +x;
    const ax = abs(x);
    if (ax <= PIO4_MAX) return kSin(x, 0, 0);
    if (!(ax < Infinity)) return NaN;
    switch (remPio2(x) & 3) {
        case 0: return kSin(ry[0]!, ry[1]!, 1);
        case 1: return kCos(ry[0]!, ry[1]!);
        case 2: return -kSin(ry[0]!, ry[1]!, 1);
        default: return -kCos(ry[0]!, ry[1]!);
    }
}

function cos(x: number): number {
    x = +x;
    const ax = abs(x);
    if (ax <= PIO4_MAX) return kCos(x, 0);
    if (!(ax < Infinity)) return NaN;
    switch (remPio2(x) & 3) {
        case 0: return kCos(ry[0]!, ry[1]!);
        case 1: return -kSin(ry[0]!, ry[1]!, 1);
        case 2: return -kCos(ry[0]!, ry[1]!);
        default: return kSin(ry[0]!, ry[1]!, 1);
    }
}

function tan(x: number): number {
    x = +x;
    const ax = abs(x);
    if (ax <= PIO4_MAX) return kTan(x, 0, 1);
    if (!(ax < Infinity)) return NaN;
    const n = remPio2(x);
    return kTan(ry[0]!, ry[1]!, 1 - ((n & 1) << 1));
}

// ───────────────────────────────────────────── inverse trigonometry

const ATANHI = [
    4.63647609000806093515e-01, /* atan(0.5)hi 0x3FDDAC67, 0x0561BB4F */
    7.85398163397448278999e-01, /* atan(1.0)hi 0x3FE921FB, 0x54442D18 */
    9.82793723247329054082e-01, /* atan(1.5)hi 0x3FEF730B, 0xD281F69B */
    1.57079632679489655800e+00, /* atan(inf)hi 0x3FF921FB, 0x54442D18 */
];
const ATANLO = [
    2.26987774529616870924e-17, /* atan(0.5)lo 0x3C7A2B7F, 0x222F65E2 */
    3.06161699786838301793e-17, /* atan(1.0)lo 0x3C81A626, 0x33145C07 */
    1.39033110312309984516e-17, /* atan(1.5)lo 0x3C700788, 0x7AF0CBBD */
    6.12323399573676603587e-17, /* atan(inf)lo 0x3C91A626, 0x33145C07 */
];
const AT = [
    3.33333333333329318027e-01,  /* 0x3FD55555, 0x5555550D */
    -1.99999999998764832476e-01, /* 0xBFC99999, 0x9998EBC4 */
    1.42857142725034663711e-01,  /* 0x3FC24924, 0x920083FF */
    -1.11111104054623557880e-01, /* 0xBFBC71C6, 0xFE231671 */
    9.09088713343650656196e-02,  /* 0x3FB745CD, 0xC54C206E */
    -7.69187620504482999495e-02, /* 0xBFB3B0F2, 0xAF749A6D */
    6.66107313738753120669e-02,  /* 0x3FB10D66, 0xA0D03D51 */
    -5.83357013379057348645e-02, /* 0xBFADDE2D, 0x52DEFD9A */
    4.97687799461593236017e-02,  /* 0x3FA97B4B, 0x24760DEB */
    -3.65315727442169155270e-02, /* 0xBFA2B444, 0x2C6A6C2F */
    1.62858201153657823623e-02,  /* 0x3F90AD3A, 0xE322DA11 */
];

function atan(x: number): number {
    x = +x;
    const hx = hiWord(x), ix = hx & 0x7fffffff;
    let id: number;
    if (ix >= 0x44100000) { // |x| >= 2^66
        if (x !== x) return NaN;
        return hx > 0 ? ATANHI[3]! + ATANLO[3]! : -ATANHI[3]! - ATANLO[3]!;
    }
    if (ix < 0x3fdc0000) { // |x| < 0.4375
        if (ix < 0x3e200000) return x; // |x| < 2^-29
        id = -1;
    } else {
        x = abs(x);
        if (ix < 0x3ff30000) { // |x| < 1.1875
            if (ix < 0x3fe60000) { id = 0; x = (2 * x - 1) / (2 + x); } // 7/16 <= |x| < 11/16
            else { id = 1; x = (x - 1) / (x + 1); }                       // 11/16 <= |x| < 19/16
        } else if (ix < 0x40038000) { id = 2; x = (x - 1.5) / (1 + 1.5 * x); } // |x| < 2.4375
        else { id = 3; x = -1 / x; }                                            // 2.4375 <= |x| < 2^66
    }
    const z = x * x, w = z * z;
    const s1 = z * (AT[0]! + w * (AT[2]! + w * (AT[4]! + w * (AT[6]! + w * (AT[8]! + w * AT[10]!)))));
    const s2 = w * (AT[1]! + w * (AT[3]! + w * (AT[5]! + w * (AT[7]! + w * AT[9]!))));
    if (id < 0) return x - x * (s1 + s2);
    const r = ATANHI[id]! - ((x * (s1 + s2) - ATANLO[id]!) - x);
    return hx < 0 ? -r : r;
}

const PI = 3.14159265358979311600e+00;       /* 0x400921FB, 0x54442D18 */
const PI_O_2 = 1.57079632679489655800e+00;   /* 0x3FF921FB, 0x54442D18 */
const PI_O_4 = 7.85398163397448278999e-01;   /* 0x3FE921FB, 0x54442D18 */
const PI_LO = 1.22464679914735317720e-16;    /* 0x3CA1A626, 0x33145C07 */

function atan2(y: number, x: number): number {
    y = +y; x = +x;
    if (x !== x || y !== y) return NaN;
    const hx = hiWord(x), ix = hx & 0x7fffffff, lx = loWord(x);
    const hy = hiWord(y), iy = hy & 0x7fffffff, ly = loWord(y);
    if (((hx - 0x3ff00000) | lx) === 0) return atan(y); // x = 1
    const m = ((hy >> 31) & 1) | ((hx >> 30) & 2);    // 2*sign(x) + sign(y)
    if ((iy | ly) === 0) { // y = 0
        switch (m) {
            case 0: case 1: return y;
            case 2: return PI + TINY;
            default: return -PI - TINY;
        }
    }
    if ((ix | lx) === 0) return hy < 0 ? -PI_O_2 - TINY : PI_O_2 + TINY; // x = 0
    if (ix === 0x7ff00000) { // x is infinite
        if (iy === 0x7ff00000) {
            switch (m) {
                case 0: return PI_O_4 + TINY;
                case 1: return -PI_O_4 - TINY;
                case 2: return 3 * PI_O_4 + TINY;
                default: return -3 * PI_O_4 - TINY;
            }
        }
        switch (m) {
            case 0: return 0;
            case 1: return -0;
            case 2: return PI + TINY;
            default: return -PI - TINY;
        }
    }
    if (iy === 0x7ff00000) return hy < 0 ? -PI_O_2 - TINY : PI_O_2 + TINY; // y is infinite
    const k = (iy - ix) >> 20;
    let z: number;
    if (k > 60) z = PI_O_2 + 0.5 * PI_LO;      // |y/x| > 2^60
    else if (hx < 0 && k < -60) z = 0;         // |y|/x < -2^60
    else z = atan(abs(y / x));
    switch (m) {
        case 0: return z;
        case 1: return -z;
        case 2: return PI - (z - PI_LO);
        default: return (z - PI_LO) - PI;
    }
}

const PIO2_HI = 1.57079632679489655800e+00;  /* 0x3FF921FB, 0x54442D18 */
const PIO2_LO = 6.12323399573676603587e-17;  /* 0x3C91A626, 0x33145C07 */
const PIO4_HI = 7.85398163397448278999e-01;  /* 0x3FE921FB, 0x54442D18 */
const PS0 = 1.66666666666666657415e-01;      /* 0x3FC55555, 0x55555555 */
const PS1 = -3.25565818622400915405e-01;     /* 0xBFD4D612, 0x03EB6F7D */
const PS2 = 2.01212532134862925881e-01;      /* 0x3FC9C155, 0x0E884455 */
const PS3 = -4.00555345006794114027e-02;     /* 0xBFA48228, 0xB5688F3B */
const PS4 = 7.91534994289814532176e-04;      /* 0x3F49EFE0, 0x7501B288 */
const PS5 = 3.47933107596021167570e-05;      /* 0x3F023DE1, 0x0DFDF709 */
const QS1 = -2.40339491173441421878e+00;     /* 0xC0033A27, 0x1C8A2D4B */
const QS2 = 2.02094576023350569471e+00;      /* 0x40002AE5, 0x9C598AC8 */
const QS3 = -6.88283971605453293030e-01;     /* 0xBFE6066C, 0x1B8D0159 */
const QS4 = 7.70381505559019352791e-02;      /* 0x3FB3B8C5, 0xB12E9282 */
const asinP = (t: number): number => t * (PS0 + t * (PS1 + t * (PS2 + t * (PS3 + t * (PS4 + t * PS5)))));
const asinQ = (t: number): number => 1 + t * (QS1 + t * (QS2 + t * (QS3 + t * QS4)));

function asin(x: number): number {
    x = +x;
    const hx = hiWord(x), ix = hx & 0x7fffffff;
    if (ix >= 0x3ff00000) { // |x| >= 1
        if (((ix - 0x3ff00000) | loWord(x)) === 0) return x * PIO2_HI + x * PIO2_LO;
        return NaN;
    }
    if (ix < 0x3fe00000) { // |x| < 0.5
        if (ix < 0x3e400000) return x; // |x| < 2^-27
        const t = x * x;
        return x + x * (asinP(t) / asinQ(t));
    }
    const w = 1 - abs(x), t = w * 0.5, p = asinP(t), q = asinQ(t), s = sqrt(t);
    let r: number;
    if (ix >= 0x3fef3333) r = PIO2_HI - (2 * (s + s * (p / q)) - PIO2_LO); // |x| > 0.975
    else {
        const ws = withLo(s, 0), c = (t - ws * ws) / (s + ws);
        r = PIO4_HI - ((2 * s * (p / q) - (PIO2_LO - 2 * c)) - (PIO4_HI - 2 * ws));
    }
    return hx > 0 ? r : -r;
}

function acos(x: number): number {
    x = +x;
    const hx = hiWord(x), ix = hx & 0x7fffffff;
    if (ix >= 0x3ff00000) { // |x| >= 1
        if (((ix - 0x3ff00000) | loWord(x)) === 0) return hx > 0 ? 0 : PI + 2 * PIO2_LO;
        return NaN;
    }
    if (ix < 0x3fe00000) { // |x| < 0.5
        if (ix <= 0x3c600000) return PIO2_HI + PIO2_LO; // |x| < 2^-57
        const z = x * x;
        return PIO2_HI - (x - (PIO2_LO - x * (asinP(z) / asinQ(z))));
    }
    if (hx < 0) { // x < -0.5
        const z = (1 + x) * 0.5, s = sqrt(z), w = (asinP(z) / asinQ(z)) * s - PIO2_LO;
        return PI - 2 * (s + w);
    }
    const z = (1 - x) * 0.5, s = sqrt(z), df = withLo(s, 0), c = (z - df * df) / (s + df);
    return 2 * (df + ((asinP(z) / asinQ(z)) * s + c));
}

// ───────────────────────────────────────────── exponentials and logarithms

const O_THRESHOLD = 7.09782712893383973096e+02;  /* 0x40862E42, 0xFEFA39EF */
const U_THRESHOLD = -7.45133219101941108420e+02; /* 0xC0874910, 0xD52D3051 */
const TWOM1000 = 9.33263618503218878990e-302;    /* 0x01700000, 0x00000000 */
const LN2_HI = 6.93147180369123816490e-01;       /* 0x3FE62E42, 0xFEE00000 */
const LN2_LO = 1.90821492927058770002e-10;       /* 0x3DEA39EF, 0x35793C76 */
const INVLN2 = 1.44269504088896338700e+00;       /* 0x3FF71547, 0x652B82FE */
const P1 = 1.66666666666666019037e-01;           /* 0x3FC55555, 0x5555553E */
const P2 = -2.77777777770155933842e-03;          /* 0xBF66C16C, 0x16BEBD93 */
const P3 = 6.61375632143793436117e-05;           /* 0x3F11566A, 0xAF25DE2C */
const P4 = -1.65339022054652515390e-06;          /* 0xBEBBBD41, 0xC5D26BF1 */
const P5 = 4.13813679705723846039e-08;           /* 0x3E663769, 0x72BEA4D0 */

function exp(x: number): number {
    x = +x;
    let hx = hiWord(x);
    const xsb = (hx >>> 31) & 1;
    hx &= 0x7fffffff;
    if (hx >= 0x40862e42) { // |x| >= 709.78...
        if (hx >= 0x7ff00000) {
            if (((hx & 0xfffff) | loWord(x)) !== 0) return NaN;
            return xsb === 0 ? x : 0;
        }
        if (x > O_THRESHOLD) return Infinity;
        if (x < U_THRESHOLD) return 0;
    }
    let hi = 0, lo = 0, k = 0;
    if (hx > 0x3fd62e42) { // |x| > 0.5 ln2
        if (hx < 0x3ff0a2b2) { // and |x| < 1.5 ln2
            hi = xsb === 0 ? x - LN2_HI : x + LN2_HI; lo = xsb === 0 ? LN2_LO : -LN2_LO; k = 1 - xsb - xsb;
        } else {
            k = (INVLN2 * x + (xsb === 0 ? 0.5 : -0.5)) | 0;
            hi = x - k * LN2_HI; lo = k * LN2_LO;
        }
        x = hi - lo;
    } else if (hx < 0x3e300000) return 1 + x; // |x| < 2^-28
    const t = x * x, c = x - t * (P1 + t * (P2 + t * (P3 + t * (P4 + t * P5))));
    if (k === 0) return 1 - ((x * c) / (c - 2) - x);
    const y = 1 - ((lo - (x * c) / (2 - c)) - hi);
    if (k >= -1021) return withHi(y, hiWord(y) + (k << 20));
    return withHi(y, hiWord(y) + ((k + 1000) << 20)) * TWOM1000;
}

const Q1 = -3.33333333333331316428e-02; /* 0xBFA11111, 0x111110F4 */
const Q2 = 1.58730158725481460165e-03;  /* 0x3F5A01A0, 0x19FE5585 */
const Q3 = -7.93650757867487942473e-05; /* 0xBF14CE19, 0x9EAADBB7 */
const Q4 = 4.00821782732936239552e-06;  /* 0x3ED0CFCA, 0x86E65239 */
const Q5 = -2.01099218183624371326e-07; /* 0xBE8AFDB7, 0x6E09C32D */

function expm1(x: number): number {
    x = +x;
    let hx = hiWord(x);
    const xsb = hx & 0x80000000;
    hx &= 0x7fffffff;
    if (hx >= 0x4043687a) { // |x| >= 56 ln2
        if (hx >= 0x40862e42) { // |x| >= 709.78...
            if (hx >= 0x7ff00000) {
                if (((hx & 0xfffff) | loWord(x)) !== 0) return NaN;
                return xsb === 0 ? x : -1;
            }
            if (x > O_THRESHOLD) return Infinity;
        }
        if (xsb !== 0) return -1; // x < -56 ln2
    }
    let hi: number, lo: number, k: number, c = 0;
    if (hx > 0x3fd62e42) { // |x| > 0.5 ln2
        if (hx < 0x3ff0a2b2) { // and |x| < 1.5 ln2
            if (xsb === 0) { hi = x - LN2_HI; lo = LN2_LO; k = 1; }
            else { hi = x + LN2_HI; lo = -LN2_LO; k = -1; }
        } else {
            k = (INVLN2 * x + (xsb === 0 ? 0.5 : -0.5)) | 0;
            hi = x - k * LN2_HI; lo = k * LN2_LO;
        }
        x = hi - lo;
        c = (hi - x) - lo;
    } else if (hx < 0x3c900000) return x; // |x| < 2^-54
    else k = 0;
    const hfx = 0.5 * x, hxs = x * hfx;
    const r1 = 1 + hxs * (Q1 + hxs * (Q2 + hxs * (Q3 + hxs * (Q4 + hxs * Q5))));
    let t = 3 - r1 * hfx;
    let e = hxs * ((r1 - t) / (6 - x * t));
    if (k === 0) return x - (x * e - hxs);
    e = x * (e - c) - c;
    e -= hxs;
    if (k === -1) return 0.5 * (x - e) - 0.5;
    if (k === 1) return x < -0.25 ? -2 * (e - (x + 0.5)) : 1 + 2 * (x - e);
    let y: number;
    if (k <= -2 || k > 56) { // exp(x) - 1 is enough
        y = 1 - (e - x);
        return withHi(y, hiWord(y) + (k << 20)) - 1;
    }
    if (k < 20) {
        t = fromWords(0x3ff00000 - (0x200000 >> k), 0); // 1 - 2^-k
        y = t - (e - x);
    } else {
        t = fromWords((0x3ff - k) << 20, 0); // 2^-k
        y = x - (e + t);
        y += 1;
    }
    return withHi(y, hiWord(y) + (k << 20));
}

const LG1 = 6.666666666666735130e-01; /* 0x3FE55555, 0x55555593 */
const LG2 = 3.999999999940941908e-01; /* 0x3FD99999, 0x9997FA04 */
const LG3 = 2.857142874366239149e-01; /* 0x3FD24924, 0x94229359 */
const LG4 = 2.222219843214978396e-01; /* 0x3FCC71C5, 0x1D8E78AF */
const LG5 = 1.818357216161805012e-01; /* 0x3FC74664, 0x96CB03DE */
const LG6 = 1.531383769920937332e-01; /* 0x3FC39A09, 0xD078C69F */
const LG7 = 1.479819860511658591e-01; /* 0x3FC2F112, 0xDF3E5244 */

function log(x: number): number {
    x = +x;
    let hx = hiWord(x);
    const lx = loWord(x);
    let k = 0;
    if (hx < 0x00100000) { // x < 2^-1022
        if (((hx & 0x7fffffff) | lx) === 0) return -Infinity;
        if (hx < 0) return NaN;
        k -= 54; x *= TWO54; hx = hiWord(x); // subnormal: scale up
    }
    if (hx >= 0x7ff00000) return x + x;
    k += (hx >> 20) - 1023;
    hx &= 0x000fffff;
    let i = (hx + 0x95f64) & 0x100000;
    x = withHi(x, hx | (i ^ 0x3ff00000)); // normalize x or x/2
    k += i >> 20;
    const f = x - 1;
    if ((0x000fffff & (2 + hx)) < 3) { // |f| < 2^-20
        if (f === 0) return k === 0 ? 0 : k * LN2_HI + k * LN2_LO;
        const r = f * f * (0.5 - 0.33333333333333333 * f);
        return k === 0 ? f - r : k * LN2_HI - ((r - k * LN2_LO) - f);
    }
    const s = f / (2 + f), dk = k, z = s * s;
    i = hx - 0x6147a;
    const w = z * z, j = 0x6b851 - hx;
    const t1 = w * (LG2 + w * (LG4 + w * LG6)), t2 = z * (LG1 + w * (LG3 + w * (LG5 + w * LG7)));
    i |= j;
    const r = t2 + t1;
    if (i > 0) {
        const hfsq = 0.5 * f * f;
        return k === 0 ? f - (hfsq - s * (hfsq + r)) : dk * LN2_HI - ((hfsq - (s * (hfsq + r) + dk * LN2_LO)) - f);
    }
    return k === 0 ? f - s * (f - r) : dk * LN2_HI - ((s * (f - r) - dk * LN2_LO) - f);
}

function log1p(x: number): number {
    x = +x;
    const hx = hiWord(x), ax = hx & 0x7fffffff;
    let k = 1, f = 0, hu = 0, c = 0;
    if (hx < 0x3fda827a) { // x < 0.41422
        if (ax >= 0x3ff00000) return x === -1 ? -Infinity : NaN; // x <= -1
        if (ax < 0x3e200000) { // |x| < 2^-29
            if (ax < 0x3c900000) return x; // |x| < 2^-54
            return x - x * x * 0.5;
        }
        if (hx > 0 || hx <= (0xbfd2bec3 | 0)) { k = 0; f = x; hu = 1; } // -0.2929 < x < 0.41422
    }
    if (hx >= 0x7ff00000) return x + x;
    if (k !== 0) {
        let u: number;
        if (hx < 0x43400000) {
            u = 1 + x;
            hu = hiWord(u);
            k = (hu >> 20) - 1023;
            c = k > 0 ? 1 - (u - x) : x - (u - 1); // correction term
            c /= u;
        } else {
            u = x;
            hu = hiWord(u);
            k = (hu >> 20) - 1023;
            c = 0;
        }
        hu &= 0x000fffff;
        if (hu < 0x6a09e) u = withHi(u, hu | 0x3ff00000); // normalize u
        else {
            k += 1;
            u = withHi(u, hu | 0x3fe00000); // normalize u/2
            hu = (0x00100000 - hu) >> 2;
        }
        f = u - 1;
    }
    const hfsq = 0.5 * f * f;
    if (hu === 0) { // |f| < 2^-20
        if (f === 0) return k === 0 ? 0 : k * LN2_HI + (c + k * LN2_LO);
        const r = hfsq * (1 - 0.66666666666666666 * f);
        return k === 0 ? f - r : k * LN2_HI - ((r - (k * LN2_LO + c)) - f);
    }
    const s = f / (2 + f), z = s * s;
    const r = z * (LG1 + z * (LG2 + z * (LG3 + z * (LG4 + z * (LG5 + z * (LG6 + z * LG7))))));
    return k === 0 ? f - (hfsq - s * (hfsq + r)) : k * LN2_HI - ((hfsq - (s * (hfsq + r) + (k * LN2_LO + c))) - f);
}

const IVLN10 = 4.34294481903251816668e-01;    /* 0x3FDBCB7B, 0x1526E50E */
const LOG10_2HI = 3.01029995663611771306e-01; /* 0x3FD34413, 0x509F6000 */
const LOG10_2LO = 3.69423907715893078616e-13; /* 0x3D59FEF3, 0x11F12B36 */

function log10(x: number): number {
    x = +x;
    let hx = hiWord(x);
    const lx = loWord(x);
    let k = 0;
    if (hx < 0x00100000) { // x < 2^-1022
        if (((hx & 0x7fffffff) | lx) === 0) return -Infinity;
        if (hx < 0) return NaN;
        k -= 54; x *= TWO54; hx = hiWord(x);
    }
    if (hx >= 0x7ff00000) return x + x;
    k += (hx >> 20) - 1023;
    const i = (k >>> 31) & 1;
    x = withHi(x, (hx & 0x000fffff) | ((0x3ff - i) << 20));
    const y = k + i;
    return (y * LOG10_2LO + IVLN10 * log(x)) + y * LOG10_2HI;
}

/** Not in fdlibm: the exponent, plus log of the mantissa normalized to [sqrt(2)/2, sqrt(2)) over ln 2. Exact on powers of two. */
function log2(x: number): number {
    x = +x;
    let hx = hiWord(x);
    const lx = loWord(x);
    let k = 0;
    if (hx < 0x00100000) {
        if (((hx & 0x7fffffff) | lx) === 0) return -Infinity;
        if (hx < 0) return NaN;
        k -= 54; x *= TWO54; hx = hiWord(x);
    }
    if (hx >= 0x7ff00000) return x + x;
    k += (hx >> 20) - 1023;
    hx &= 0x000fffff;
    const i = (hx + 0x95f64) & 0x100000;
    x = withHi(x, hx | (i ^ 0x3ff00000));
    k += i >> 20;
    return x === 1 ? k : k + log(x) * INVLN2;
}

// ───────────────────────────────────────────── pow

const BP = [1.0, 1.5];
const DP_H = [0.0, 5.84962487220764160156e-01]; /* 0x3FE2B803, 0x40000000 */
const DP_L = [0.0, 1.35003920212974897128e-08]; /* 0x3E4CFDEB, 0x43CFD006 */
const TWO53 = 9007199254740992.0;               /* 0x43400000, 0x00000000 */
const L1 = 5.99999999999994648725e-01;          /* 0x3FE33333, 0x33333303 */
const L2 = 4.28571428578550184252e-01;          /* 0x3FDB6DB6, 0xDB6FABFF */
const L3 = 3.33333329818377432918e-01;          /* 0x3FD55555, 0x518F264D */
const L4 = 2.72728123808534006489e-01;          /* 0x3FD17460, 0xA91D4101 */
const L5 = 2.30660745775561754067e-01;          /* 0x3FCD864A, 0x93C9DB65 */
const L6 = 2.06975017800338417784e-01;          /* 0x3FCA7E28, 0x4A454EEF */
const LG2C = 6.93147180559945286227e-01;        /* 0x3FE62E42, 0xFEFA39EF */
const LG2_H = 6.93147182464599609375e-01;       /* 0x3FE62E43, 0x00000000 */
const LG2_L = -1.90465429995776804525e-09;      /* 0xBE205C61, 0x0CA86C39 */
const OVT = 8.0085662595372944372e-17;          /* -(1024-log2(ovfl+.5ulp)) */
const CP = 9.61796693925975554329e-01;          /* 0x3FEEC709, 0xDC3A03FD =2/(3ln2) */
const CP_H = 9.61796700954437255859e-01;        /* 0x3FEEC709, 0xE0000000 =(float)cp */
const CP_L = -7.02846165095275826516e-09;       /* 0xBE3E2FE0, 0x145B01F5 =tail of cp_h */
const IVLN2_H = 1.44269502162933349609e+00;     /* 0x3FF71547, 0x60000000 =24b 1/ln2 */
const IVLN2_L = 1.92596299112661746887e-08;     /* 0x3E54AE0B, 0xF85DDF44 =1/ln2 tail */

/**
 * BigInt powers, for `a ** b` on BigInts: the bakery turns every `**` into `Math.pow`, which a BigInt would reach as
 * a number and fail (`+x` throws on a BigInt). Exact, by squaring, with no `**` of its own (that would come back here).
 * Mixed operands throw as the operator does.
 */
function powBig(x: unknown, y: unknown): bigint {
    if (typeof x !== 'bigint' || typeof y !== 'bigint') throw new TypeError('Cannot mix BigInt and other types, use explicit conversions');
    if (y < 0n) throw new RangeError('Exponent must be non-negative');
    let r = 1n, b = x, e = y;
    while (e > 0n) { if (e & 1n) r *= b; e >>= 1n; if (e > 0n) b *= b; }
    return r;
}

function pow(x: number, y: number): number {
    if (typeof x === 'bigint' || typeof y === 'bigint') return powBig(x, y) as unknown as number;
    x = +x; y = +y;
    if (y === 2) return x * x; // fdlibm's own answers for these, before reading any bits: x ** 2 is common
    if (y === 1) return x;
    const hx = hiWord(x), lx = loWord(x), hy = hiWord(y), ly = loWord(y);
    let ix = hx & 0x7fffffff;
    const iy = hy & 0x7fffffff;
    if ((iy | ly) === 0) return 1; // x ** 0 = 1, even for NaN
    if (x !== x || y !== y) return NaN;
    // yisint: 0 not an integer, 1 odd, 2 even (only needed when x < 0)
    let yisint = 0;
    if (hx < 0) {
        if (iy >= 0x43400000) yisint = 2;
        else if (iy >= 0x3ff00000) {
            const k = (iy >> 20) - 0x3ff;
            if (k > 20) {
                const j = ly >>> (52 - k);
                if (((j << (52 - k)) >>> 0) === ly) yisint = 2 - (j & 1);
            } else if (ly === 0) {
                const j = iy >> (20 - k);
                if ((j << (20 - k)) === iy) yisint = 2 - (j & 1);
            }
        }
    }
    if (ly === 0) {
        if (iy === 0x7ff00000) { // y is +-inf
            if (((ix - 0x3ff00000) | lx) === 0) return NaN; // (+-1) ** +-inf is NaN, as ECMAScript asks
            if (ix >= 0x3ff00000) return hy >= 0 ? y : 0;   // (|x| > 1) ** +-inf = inf, 0
            return hy < 0 ? -y : 0;                          // (|x| < 1) ** -+inf = inf, 0
        }
        if (iy === 0x3ff00000) return hy < 0 ? 1 / x : x; // y is +-1
        if (hy === 0x40000000) return x * x;             // y is 2
        if (hy === 0x3fe00000 && hx >= 0) return sqrt(x); // y is 0.5, x >= +0
    }
    let ax = abs(x);
    if (lx === 0 && (ix === 0x7ff00000 || ix === 0 || ix === 0x3ff00000)) { // x is +-0, +-inf, +-1
        let z = hy < 0 ? 1 / ax : ax;
        if (hx < 0) {
            if (((ix - 0x3ff00000) | yisint) === 0) z = NaN; // (-1) ** non-integer
            else if (yisint === 1) z = -z;
        }
        return z;
    }
    let n = (hx >> 31) + 1;
    if ((n | yisint) === 0) return NaN; // (x < 0) ** non-integer
    const s = (n | (yisint - 1)) === 0 ? -1 : 1; // sign of the result
    let t1: number, t2: number;
    if (iy > 0x41e00000) { // |y| > 2^31
        if (iy > 0x43f00000) { // |y| > 2^64: must over- or underflow
            if (ix <= 0x3fefffff) return hy < 0 ? Infinity : 0;
            if (ix >= 0x3ff00000) return hy > 0 ? Infinity : 0;
        }
        if (ix < 0x3fefffff) return hy < 0 ? s * Infinity : s * 0;
        if (ix > 0x3ff00000) return hy > 0 ? s * Infinity : s * 0;
        // |1 - x| <= 2^-20: log(x) by x - x^2/2 + x^3/3 - x^4/4
        const t = ax - 1;
        const w = (t * t) * (0.5 - t * (0.3333333333333333333333 - t * 0.25));
        const u = IVLN2_H * t, v = t * IVLN2_L - w * INVLN2;
        t1 = withLo(u + v, 0);
        t2 = v - (t1 - u);
    } else {
        n = 0;
        if (ix < 0x00100000) { ax *= TWO53; n -= 53; ix = hiWord(ax); } // subnormal x
        n += (ix >> 20) - 0x3ff;
        const j = ix & 0x000fffff;
        let k: number;
        ix = j | 0x3ff00000; // normalize ix
        if (j <= 0x3988e) k = 0;      // |x| < sqrt(3/2)
        else if (j < 0xbb67a) k = 1;  // |x| < sqrt(3)
        else { k = 0; n += 1; ix -= 0x00100000; }
        ax = withHi(ax, ix);
        // ss = s_h + s_l = (x - 1)/(x + 1) or (x - 1.5)/(x + 1.5)
        let u = ax - BP[k]!, v = 1 / (ax + BP[k]!);
        const ss = u * v, sh = withLo(ss, 0);
        let th = fromWords(((ix >> 1) | 0x20000000) + 0x00080000 + (k << 18), 0);
        let tl = ax - (th - BP[k]!);
        const sl = v * ((u - sh * th) - sh * tl);
        // log(ax)
        let s2 = ss * ss;
        let r = s2 * s2 * (L1 + s2 * (L2 + s2 * (L3 + s2 * (L4 + s2 * (L5 + s2 * L6)))));
        r += sl * (sh + ss);
        s2 = sh * sh;
        th = withLo(3 + s2 + r, 0);
        tl = r - ((th - 3) - s2);
        u = sh * th;
        v = sl * th + tl * ss;
        const ph = withLo(u + v, 0), pl = v - (ph - u);
        const zh = CP_H * ph, zl = CP_L * ph + pl * CP + DP_L[k]!;
        const t = n;
        t1 = withLo(((zh + zl) + DP_H[k]!) + t, 0);
        t2 = zl - (((t1 - t) - DP_H[k]!) - zh);
    }
    // (y1 + y2) * (t1 + t2)
    const y1 = withLo(y, 0);
    const pl = (y - y1) * t1 + y * t2;
    let ph = y1 * t1;
    let z = pl + ph;
    let j = hiWord(z);
    const i = loWord(z);
    if (j >= 0x40900000) { // z >= 1024
        if (((j - 0x40900000) | i) !== 0) return s * Infinity;
        if (pl + OVT > z - ph) return s * Infinity;
    } else if ((j & 0x7fffffff) >= 0x4090cc00) { // z <= -1075
        if (((j - 0xc090cc00) | i) !== 0) return s * 0;
        if (pl <= z - ph) return s * 0;
    }
    // 2 ** (ph + pl)
    const ii = j & 0x7fffffff;
    let k = (ii >> 20) - 0x3ff;
    n = 0;
    if (ii > 0x3fe00000) { // |z| > 0.5: n = [z + 0.5]
        n = j + (0x00100000 >> (k + 1));
        k = ((n & 0x7fffffff) >> 20) - 0x3ff;
        const t = fromWords(n & ~(0x000fffff >> k), 0);
        n = ((n & 0x000fffff) | 0x00100000) >> (20 - k);
        if (j < 0) n = -n;
        ph -= t;
    }
    const t = withLo(pl + ph, 0);
    const u = t * LG2_H, v = (pl - (t - ph)) * LG2C + t * LG2_L;
    z = u + v;
    const w = v - (z - u), tt = z * z;
    const tp = z - tt * (P1 + tt * (P2 + tt * (P3 + tt * (P4 + tt * P5))));
    const r = (z * tp) / (tp - 2) - (w + z * w);
    z = 1 - (r - z);
    j = hiWord(z) + (n << 20);
    if ((j >> 20) <= 0) z = scalbn(z, n); // subnormal output
    else z = withHi(z, j);
    return s * z;
}

// ───────────────────────────────────────────── hyperbolic functions

function sinh(x: number): number {
    x = +x;
    const jx = hiWord(x), ix = jx & 0x7fffffff;
    if (ix >= 0x7ff00000) return x + x;
    const h = jx < 0 ? -0.5 : 0.5;
    if (ix < 0x40360000) { // |x| < 22
        if (ix < 0x3e300000) return x; // |x| < 2^-28
        const t = expm1(abs(x));
        if (ix < 0x3ff00000) return h * (2 * t - t * t / (t + 1));
        return h * (t + t / (t + 1));
    }
    if (ix < 0x40862e42) return h * exp(abs(x)); // |x| in [22, log(maxdouble)]
    if (ix < 0x408633ce || (ix === 0x408633ce && loWord(x) <= 0x8fb9f87d)) { // up to the overflow threshold
        const w = exp(0.5 * abs(x));
        return (h * w) * w;
    }
    return x * Infinity;
}

function cosh(x: number): number {
    x = +x;
    const ix = hiWord(x) & 0x7fffffff;
    if (ix >= 0x7ff00000) return x * x;
    if (ix < 0x3fd62e43) { // |x| < 0.5 ln2
        const t = expm1(abs(x)), w = 1 + t;
        if (ix < 0x3c800000) return w; // cosh(tiny) = 1
        return 1 + (t * t) / (w + w);
    }
    if (ix < 0x40360000) { // |x| < 22
        const t = exp(abs(x));
        return 0.5 * t + 0.5 / t;
    }
    if (ix < 0x40862e42) return 0.5 * exp(abs(x));
    if (ix < 0x408633ce || (ix === 0x408633ce && loWord(x) <= 0x8fb9f87d)) {
        const w = exp(0.5 * abs(x));
        return (0.5 * w) * w;
    }
    return Infinity;
}

function tanh(x: number): number {
    x = +x;
    const jx = hiWord(x), ix = jx & 0x7fffffff;
    if (ix >= 0x7ff00000) {
        if (x !== x) return NaN;
        return jx >= 0 ? 1 : -1;
    }
    let z: number;
    if (ix < 0x40360000) { // |x| < 22
        if (ix < 0x3c800000) return x * (1 + x); // |x| < 2^-55
        if (ix >= 0x3ff00000) { // |x| >= 1
            const t = expm1(2 * abs(x));
            z = 1 - 2 / (t + 2);
        } else {
            const t = expm1(-2 * abs(x));
            z = -t / (t + 2);
        }
    } else z = 1 - TINY; // |x| >= 22
    return jx >= 0 ? z : -z;
}

const LN2 = 6.93147180559945286227e-01; /* 0x3FE62E42, 0xFEFA39EF */

function asinh(x: number): number {
    x = +x;
    const hx = hiWord(x), ix = hx & 0x7fffffff;
    if (ix >= 0x7ff00000) return x + x;
    if (ix < 0x3e300000) return x; // |x| < 2^-28
    let w: number;
    if (ix > 0x41b00000) w = log(abs(x)) + LN2; // |x| > 2^28
    else if (ix > 0x40000000) { // 2^28 > |x| > 2
        const t = abs(x);
        w = log(2 * t + 1 / (sqrt(x * x + 1) + t));
    } else { // 2 > |x| > 2^-28
        const t = x * x;
        w = log1p(abs(x) + t / (1 + sqrt(1 + t)));
    }
    return hx > 0 ? w : -w;
}

function acosh(x: number): number {
    x = +x;
    const hx = hiWord(x);
    if (hx < 0x3ff00000) return NaN; // x < 1
    if (hx >= 0x41b00000) return hx >= 0x7ff00000 ? x + x : log(x) + LN2; // x > 2^28
    if (((hx - 0x3ff00000) | loWord(x)) === 0) return 0; // acosh(1) = 0
    if (hx > 0x40000000) return log(2 * x - 1 / (x + sqrt(x * x - 1))); // 2^28 > x > 2
    const t = x - 1; // 1 < x < 2
    return log1p(t + sqrt(2 * t + t * t));
}

function atanh(x: number): number {
    x = +x;
    const hx = hiWord(x), ix = hx & 0x7fffffff;
    if (x !== x || ix > 0x3ff00000 || (ix === 0x3ff00000 && loWord(x) !== 0)) return NaN; // |x| > 1
    if (ix === 0x3ff00000) return x > 0 ? Infinity : -Infinity;
    if (ix < 0x3e300000) return x; // |x| < 2^-28
    const ax = abs(x);
    const t = ix < 0x3fe00000 ? 0.5 * log1p(ax + ax + (ax + ax) * ax / (1 - ax)) : 0.5 * log1p((ax + ax) / (1 - ax));
    return hx >= 0 ? t : -t;
}

// ───────────────────────────────────────────── roots

const B1 = 715094163; /* B1 = (682-0.03306235651)*2**20 */
const B2 = 696219795; /* B2 = (664-0.03306235651)*2**20 */
const CB_C = 5.42857142857142815906e-01;  /* 19/35     = 0x3FE15F15, 0xF15F15F1 */
const CB_D = -7.05306122448979611050e-01; /* -864/1225 = 0xBFE691DE, 0x2532C834 */
const CB_E = 1.41428571428571436819e+00;  /* 99/70     = 0x3FF6A0EA, 0x0EA0EA0F */
const CB_F = 1.60714285714285720630e+00;  /* 45/28     = 0x3FF9B6DB, 0x6DB6DB6E */
const CB_G = 3.57142857142857150787e-01;  /* 5/14      = 0x3FD6DB6D, 0xB6DB6DB7 */

function cbrt(x: number): number {
    x = +x;
    let hx = hiWord(x);
    const sign = hx & 0x80000000;
    hx ^= sign;
    if (hx >= 0x7ff00000) return x + x;
    if ((hx | loWord(x)) === 0) return x;
    x = withHi(x, hx); // |x|
    let t: number;
    if (hx < 0x00100000) { // subnormal
        t = fromWords(0x43500000, 0) * x;
        t = withHi(t, ((hiWord(t) / 3) | 0) + B2);
    } else t = fromWords(((hx / 3) | 0) + B1, 0);
    // cbrt to 23 bits
    let r = t * t / x;
    let s = CB_C + r * t;
    t *= CB_G + CB_F / (s + CB_E + CB_D / s);
    // chop to 20 bits, larger than cbrt(x)
    t = fromWords(hiWord(t) + 1, 0);
    // one Newton step to 53 bits, error under 0.667 ulp
    s = t * t;
    r = x / s;
    const w = t + t;
    r = (r - t) / (w + r);
    t = t + t * r;
    return sign !== 0 ? -t : t;
}

const TWO500 = fromWords(0x5f300000, 0), TWOM500 = fromWords(0x20b00000, 0);
const TWO600 = fromWords(0x65700000, 0), TWOM600 = fromWords(0x1a700000, 0);

/** sqrt(x*x + y*y) without undue overflow or underflow, error under one ulp (fdlibm's __ieee754_hypot). */
function hypot2(x: number, y: number): number {
    let ha = hiWord(x) & 0x7fffffff, hb = hiWord(y) & 0x7fffffff;
    let a: number, b: number;
    if (hb > ha) { a = y; b = x; const j = ha; ha = hb; hb = j; } else { a = x; b = y; }
    a = withHi(a, ha); b = withHi(b, hb); // |a|, |b|
    if (ha - hb > 0x3c00000) return a + b; // a/b > 2^60
    let k = 0;
    if (ha > 0x5f300000) { // a > 2^500
        if (ha >= 0x7ff00000) { // inf or NaN: an infinity wins over a NaN, as ECMAScript asks
            if (((ha & 0xfffff) | loWord(a)) === 0) return a;
            if (((hb ^ 0x7ff00000) | loWord(b)) === 0) return b;
            return NaN;
        }
        ha -= 0x25800000; hb -= 0x25800000; k += 600; // scale by 2^-600
        a = withHi(a, ha); b = withHi(b, hb);
    }
    if (hb < 0x20b00000) { // b < 2^-500
        if (hb <= 0x000fffff) { // subnormal b or 0
            if ((hb | loWord(b)) === 0) return a;
            const t1 = fromWords(0x7fd00000, 0); // 2^1022
            b *= t1; a *= t1; k -= 1022;
        } else { // scale by 2^600
            ha += 0x25800000; hb += 0x25800000; k -= 600;
            a = withHi(a, ha); b = withHi(b, hb);
        }
    }
    let w = a - b;
    if (w > b) {
        const t1 = fromWords(ha, 0), t2 = a - t1;
        w = sqrt(t1 * t1 - (b * (-b) - t2 * (a + t1)));
    } else {
        a = a + a;
        const y1 = fromWords(hb, 0), y2 = b - y1, t1 = fromWords(ha + 0x00100000, 0), t2 = a - t1;
        w = sqrt(t1 * y1 - (w * (-w) - (t1 * y2 + t2 * b)));
    }
    return k !== 0 ? fromWords(0x3ff00000 + (k << 20), 0) * w : w;
}

function hypot(x?: number, y?: number): number {
    const n = arguments.length;
    if (n === 2) return hypot2(+x!, +y!);
    if (n === 0) return 0;
    const values: number[] = [];
    for (let i = 0; i < n; i++) values.push(+(arguments[i] as number));
    if (n === 1) return abs(values[0]!);
    let max = 0, nan = false;
    for (const v of values) {
        const a = abs(v);
        if (a === Infinity) return Infinity;
        if (a !== a) nan = true;
        else if (a > max) max = a;
    }
    if (nan) return NaN;
    if (max === 0) return 0;
    const scale = max > TWO500 ? TWOM600 : max < TWOM500 ? TWO600 : 1;
    let sum = 0, carry = 0; // Kahan summation
    for (const v of values) {
        const a = v * scale, term = a * a - carry, next = sum + term;
        carry = (next - sum) - term;
        sum = next;
    }
    return sqrt(sum) / scale;
}

// ───────────────────────────────────────────── the deterministic Math

const FUNCTIONS = {
    acos, acosh, asin, asinh, atan, atan2, atanh, cbrt, cos, cosh, exp, expm1, hypot, log, log10, log1p, log2, pow,
    sin, sinh, tan, tanh,
};

/**
 * The names of the `Math` functions ECMAScript leaves implementation-approximated, which `deterministicMath` and
 * `installDeterministicMath` replace. `Math.random` is not among them: chance comes from `game.rng` (Law 4).
 */
export const DETERMINISTIC_MATH_FUNCTIONS: ReadonlyArray<string> = Object.freeze(Object.keys(FUNCTIONS));

/**
 * A complete `Math` whose transcendental functions return the same bits on every engine. Everything else (the
 * constants, `abs`, `sqrt`, `floor`, `min`, `max`, `imul`, `fround`, `random` …) is the host's own, which ECMAScript
 * already specifies exactly. The bakery makes this the `Math` of every bundle it builds.
 */
export const deterministicMath: Math = (() => {
    const m = Object.create(Object.getPrototypeOf(host)) as Record<PropertyKey, unknown>;
    for (const key of Reflect.ownKeys(host)) Object.defineProperty(m, key, Object.getOwnPropertyDescriptor(host, key)!);
    for (const [name, fn] of Object.entries(FUNCTIONS)) {
        Object.defineProperty(fn, 'length', { value: name === 'atan2' || name === 'pow' || name === 'hypot' ? 2 : 1 });
        Object.defineProperty(m, name, { value: fn, writable: true, enumerable: false, configurable: true });
    }
    return m as unknown as Math;
})();

/**
 * Replace the transcendental functions on a host's own global `Math` with the deterministic ones, for code that no
 * bundle reaches: a Node test, a game server running rule packs. Returns a function that puts the host's back. Never
 * call it in a page: the page around the game would change too.
 */
export function installDeterministicMath(): () => void {
    const saved = DETERMINISTIC_MATH_FUNCTIONS.map(name => [name, Object.getOwnPropertyDescriptor(host, name)!] as const);
    for (const name of DETERMINISTIC_MATH_FUNCTIONS) {
        Object.defineProperty(host, name, { value: (deterministicMath as unknown as Record<string, unknown>)[name], writable: true, enumerable: false, configurable: true });
    }
    return () => { for (const [name, descriptor] of saved) Object.defineProperty(host, name, descriptor); };
}
