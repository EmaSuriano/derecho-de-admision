/*
MIT License

Copyright (c) 2026 Poimandres

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
import { fingerprint128, fingerprintDomain } from './internal/fingerprint.js';

declare const brand: unique symbol;

type Brand<Value, Name extends string> = Value & {
  readonly [brand]: Name;
};

export type FontHandle = Brand<number, 'FontHandle'>;
export type RasterHandle = Brand<number, 'RasterHandle'>;
export type FontKey = Brand<string, 'FontKey'>;
export type RasterKey = Brand<string, 'RasterKey'>;
export type Fingerprint = Brand<string, 'Fingerprint'>;

export const fingerprint: Readonly<{
  /** Calculate the bake-time fingerprint for one complete emitted artifact. */
  artifact(bytes: Uint8Array): Fingerprint;
  /** Calculate the source fingerprint supplied to raster bakers. */
  source(bytes: Uint8Array): Fingerprint;
}> = Object.freeze({
  artifact(bytes) {
    return fingerprint128(bytes, fingerprintDomain.artifact);
  },
  source(bytes) {
    return fingerprint128(bytes, fingerprintDomain.source);
  },
});

export type LocalGlyphId = number;
export type FontSlot = number;
