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
/** Renderer-neutral construction helpers, schemas, and codecs for custom integrations. */
export * from './config/typography.js';
export * from './config/codec.js';
export * from './config/codec-program.js';
export * from './config/schema.js';
export * from './config/resources.js';
export * from './config/raster.js';
export * from './config/raster-format.js';
export { bitmapSchema, bitmapCodec, selectBitmapStrikePpem } from './raster/bitmap.js';
export { msdfSchema, msdfCodec, MSDF_EM_SIZE, MSDF_PIXEL_RANGE, MSDF_GLYPH_RECORD_STRIDE } from './raster/msdf.js';
export { slugSchema, slugCodec, SLUG_GLYPH_RECORD_STRIDE, SLUG_PLANE_UNITS_PER_EM } from './raster/slug.js';
