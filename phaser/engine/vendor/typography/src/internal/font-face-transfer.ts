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
import type { SerializedFontFace } from '../font-face-transfer.js';

/** Recognize the versioned cross-realm discriminator. */
export function isSerializedFontFace(value: unknown): value is SerializedFontFace {
  return isRecord(value) && value.kind === 'typography-font-face' && value.version === 1;
}

/** Synchronously claim package-produced buffers without copying or revalidating their contents. */
export function claimSerializedFontFace(value: SerializedFontFace): SerializedFontFace {
  const claimed = structuredClone(value, { transfer: serializedFontFaceBuffers(value) });
  return freezeSerializedFontFace(claimed);
}

/** List every unique buffer in wire order for `postMessage` or an equivalent structured clone. */
export function serializedFontFaceBuffers(value: SerializedFontFace): ArrayBuffer[] {
  const buffers = [
    value.data,
    ...value.rasters.flatMap((raster) => (raster.data === undefined ? [] : [raster.data])),
    ...value.resources.map((resource) => resource.data),
  ];
  return [...new Set(buffers)];
}

export function freezeSerializedFontFace(value: SerializedFontFace): SerializedFontFace {
  for (const raster of value.rasters) {
    for (const resource of raster.resources) Object.freeze(resource);
    Object.freeze(raster.resources);
    Object.freeze(raster);
  }
  for (const resource of value.resources) Object.freeze(resource);
  Object.freeze(value.rasters);
  Object.freeze(value.resources);
  return Object.freeze(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
