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
import type { UnicodeRange } from '../font-baker/index.js';

const MAX_UNICODE_RANGES = 4_096;
const MAX_UNICODE = 0x10ffff;

export function normalizeUnicodeRanges(ranges: readonly UnicodeRange[]): readonly UnicodeRange[] {
  if (!Array.isArray(ranges) || ranges.length === 0) {
    throw new TypeError('font selection requires at least one Unicode range');
  }
  if (ranges.length > MAX_UNICODE_RANGES) {
    throw new RangeError(`font selection exceeds ${MAX_UNICODE_RANGES} Unicode ranges`);
  }
  const normalized = ranges.map((range, index) => {
    if (typeof range !== 'object' || range === null || Array.isArray(range)) {
      throw new TypeError(`Unicode range ${index} must be an object`);
    }
    const { start, end } = range;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start > end || end > MAX_UNICODE) {
      throw new RangeError(`Unicode range ${index} must contain ordered integers from U+0000 through U+10FFFF`);
    }
    return { start, end };
  });
  normalized.sort((left, right) => left.start - right.start || left.end - right.end);
  const merged: UnicodeRange[] = [];
  for (const range of normalized) {
    const previous = merged.at(-1);
    if (previous !== undefined && range.start <= previous.end + 1) {
      merged[merged.length - 1] = { start: previous.start, end: Math.max(previous.end, range.end) };
    } else {
      merged.push(range);
    }
  }
  return merged;
}
