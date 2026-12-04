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
import type { RasterDecodeFont, RegisteredFont } from './font.js';
import type { FontHandle, RasterHandle, RasterKey, Fingerprint } from './identity.js';
import type { BakeProgressListener, RasterBakeArtifact } from './bake.js';

export type RasterKind = string;

export type JsonValue = null | boolean | number | string | readonly JsonValue[] | { readonly [key: string]: JsonValue };

export type RasterOptionsArgument<Options> = Options | ([Options] extends [never] ? undefined : never);

export type StaticNumberTuple<Values extends readonly [number, ...number[]]> = number extends Values[number]
  ? never
  : Values;

export type RasterSource =
  | { readonly type: 'embedded' }
  | { readonly type: 'external'; readonly uri: string }
  | { readonly type: 'external'; readonly uri?: never };

export interface RasterReference<Kind extends string = string> {
  readonly rasterKey: RasterKey;
  readonly kind: Kind;
  readonly extension: string;
  readonly version: number;
  readonly source: RasterSource;
}

/** Page payloads always travel inside the artifact that declares them. */
export type RasterResourceSource = { readonly type: 'bufferView'; readonly bufferView: number };

export interface RasterSelection<Kind extends string = string> {
  readonly rasterKey: RasterKey | string;
  readonly kind?: Kind;
}

/** Immutable artifact reader exposed to a raster format during decode. */
export interface RasterDecodeArtifact<Kind extends string = string> {
  readonly rasterKey: RasterKey;
  readonly kind: Kind;
  readonly extension: string;
  readonly version: number;
  /** Validated companion-extension JSON owned semantically by the raster module. */
  readonly extensionData: JsonValue;
  /** Borrow a bounds-checked view of immutable artifact storage. Technique providers must not mutate it. */
  view(bufferView: number): Uint8Array;
  /** Resolve an embedded or fingerprint-addressed external extension resource. */
  resource(source: RasterResourceSource, signal?: AbortSignal): Promise<Uint8Array>;
}

export interface RegisteredRaster<Kind extends string = string> extends RasterDecodeArtifact<Kind> {
  readonly handle: RasterHandle;
  readonly font: FontHandle;
  dispose(): void;
}

export interface RasterLoadOptions {
  readonly resolve?: RasterResolver;
  readonly resolveResource?: RasterResourceResolver;
  readonly signal?: AbortSignal;
}

export interface RasterResolverContext {
  readonly font: RegisteredFont;
  readonly reference: RasterReference;
  readonly signal?: AbortSignal;
}

export type RasterResolver = (context: RasterResolverContext) => Promise<ArrayBufferView | undefined>;

export interface RasterResourceResolverContext {
  readonly font: RegisteredFont;
  readonly reference: RasterReference;
  readonly source: Extract<RasterResourceSource, { readonly type: 'external' }>;
  readonly signal?: AbortSignal;
}

export type RasterResourceResolver = (context: RasterResourceResolverContext) => Promise<ArrayBufferView | undefined>;

interface RuntimeRasterBakeRequestBase {
  readonly source: Uint8Array;
  readonly sourceFingerprint: Fingerprint;
  readonly font: RasterDecodeFont;
  readonly fontFaceIndex: number;
  readonly rasterKey: RasterKey | string;
  readonly signal?: AbortSignal;
  readonly onProgress?: BakeProgressListener;
}

export type RuntimeRasterBakeRequest<Options> = RuntimeRasterBakeRequestBase &
  ([Options] extends [never]
    ? { readonly options?: never }
    : undefined extends Options
      ? { readonly options?: Options }
      : { readonly options: Options });

export interface RuntimeRasterBakerModule<Kind extends string, Options> {
  readonly kind: Kind;
  bake(request: RuntimeRasterBakeRequest<Options>): Promise<RasterBakeArtifact<Kind>>;
}

export type RuntimeRasterBakerLoader<Kind extends string, Options> = () => Promise<
  RuntimeRasterBakerModule<Kind, Options> | { readonly default: RuntimeRasterBakerModule<Kind, Options> }
>;

export type RasterKindOf<Raster extends { readonly kind: string }> = Raster['kind'];
