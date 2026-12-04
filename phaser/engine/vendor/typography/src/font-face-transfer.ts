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
/** One content-addressed external resource carried with a serialized raster. */
export interface SerializedFontFaceResource {
  readonly artifactFingerprint: string;
  readonly byteLength: number;
  readonly data: ArrayBuffer;
}

/** Content identity of one external resource used by a serialized raster. */
export interface SerializedFontFaceResourceIdentity {
  readonly artifactFingerprint: string;
  readonly byteLength: number;
}

/** One exact raster selection and the data needed to reconstruct it without network access. */
export interface SerializedFontFaceRaster {
  readonly rasterKey: string;
  readonly kind: string;
  readonly extension: string;
  readonly version: number;
  /** Complete sidecar GLB. Omitted only when this raster is embedded in the main font GLB. */
  readonly data?: ArrayBuffer;
  readonly artifactFingerprint?: string;
  /** Exact external resource dependencies resolved while loading this raster. */
  readonly resources: readonly SerializedFontFaceResourceIdentity[];
}

/** Versioned inert FontFace state accepted by `typography.fontFace()` in another JavaScript realm. */
export interface SerializedFontFace {
  readonly kind: 'typography-font-face';
  readonly version: 1;
  /** Complete main font GLB. This buffer is transferable. */
  readonly data: ArrayBuffer;
  readonly artifactFingerprint: string;
  readonly rasters: readonly SerializedFontFaceRaster[];
  /** External resources deduplicated across every carried raster by content identity. */
  readonly resources: readonly SerializedFontFaceResource[];
}

/** A structured-clone payload paired with every buffer that should be transferred with it. */
export type FontFaceTransfer = readonly [fontFace: SerializedFontFace, transfer: Transferable[]];
