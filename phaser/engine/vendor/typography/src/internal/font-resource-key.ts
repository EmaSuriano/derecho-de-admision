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
import type { FontFaceConfig, FontFaceFormat, FontFaceSource } from '../font-face.js';
import { isRasterFormat, rasterFormatDescriptor } from './raster-format-registry.js';
import { canonicalJson } from './raster-identity.js';

const sourceIds = new WeakMap<object, number>();
let nextSourceId = 1;

/** Canonical identity for one adapter-owned FontFace declaration and raster request. */
export function fontResourceKey(source: FontFaceSource, format: FontFaceConfig['format']): string {
  return `${fontFaceSourceKey(source)}:${fontFaceFormatIdentity(format)}`;
}

function fontFaceSourceKey(source: FontFaceSource): string {
  if (typeof source === 'string') return `string:${source}`;
  if (source instanceof URL) return `url:${source.href}`;
  let id = sourceIds.get(source);
  if (id === undefined) {
    id = nextSourceId++;
    sourceIds.set(source, id);
  }
  return `object:${id}`;
}

function fontFaceFormatIdentity(format: FontFaceConfig['format']): string {
  if (format === undefined) return 'default';
  return isFontFaceFormatList(format) ? format.map(singleFormatIdentity).join('|') : singleFormatIdentity(format);
}

function isFontFaceFormatList(
  format: FontFaceConfig['format'],
): format is readonly [FontFaceFormat, ...FontFaceFormat[]] {
  return Array.isArray(format);
}

function singleFormatIdentity(format: FontFaceFormat): string {
  if (typeof format === 'string') return `key:${format}`;
  const raster = isRasterFormat(format) ? format : format.raster;
  return `raster:${raster.id}:${canonicalJson(rasterFormatDescriptor(format))}`;
}
