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
/** Linear RGBA values supplied to raster modules after author paint is resolved. */
export type LinearRgba = readonly [red: number, green: number, blue: number, alpha: number];

export interface ResolvedPaint {
  readonly color: LinearRgba;
  readonly outline?: {
    readonly color: LinearRgba;
    /** Paragraph-local units. */
    readonly width: number;
  };
  readonly shadow?: {
    readonly color: LinearRgba;
    /** Paragraph-local units: positive X is right and positive Y is down. */
    readonly offset: readonly [x: number, y: number];
  };
}

/** Paint attribution parallel to a TypographyLayout's glyph arrays; raster modules map these into their own instance buffers. */
export interface TypographyPaint {
  readonly paintIndices: Uint16Array;
  readonly palette: readonly ResolvedPaint[];
}
