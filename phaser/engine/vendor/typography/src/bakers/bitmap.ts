import { typographyAssetUrl } from '../internal/asset-url.js';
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
import type {
  BakeProgressListener,
  RasterBakeArtifact,
  RasterBakeRequest,
  RasterBakerModule,
  SerializedBakeError,
} from '../bake.js';
import { createDirectRasterBakerFromInstance, instantiateWasm } from '../internal/raster-baker-wasm.js';
import { bitmapBakerAbi } from '../generated/bitmap-baker-abi.js';
import { cacheSuccessfulPromise } from '../internal/successful-promise-cache.js';
import {
  BITMAP_EXTENSION,
  BITMAP_FORMAT_VERSION,
  BITMAP_KIND,
  bitmapDescriptor,
  type BitmapDescriptor,
} from '../internal/bitmap-contract.js';
import type { RasterCoverage } from '../raster-coverage.js';
import { TypographyError } from '../typography-error.js';
import type { Fingerprint, RasterKey } from '../identity.js';

export interface BitmapBakerOptions {
  readonly strikes: readonly [number, ...number[]];
  readonly coverage?: RasterCoverage;
}

export interface BitmapBakerRequest {
  readonly sourceFingerprint: Fingerprint;
  readonly fontFaceIndex: number;
  readonly glyphCount: number;
  readonly shapingFingerprint: Fingerprint;
  readonly rasterKey: RasterKey;
  readonly packaging: {
    readonly artifact: 'embedded' | 'external';
  };
  readonly descriptor: BitmapDescriptor;
}

export interface BitmapBakerCoreRequest {
  readonly source: Uint8Array;
  readonly request: BitmapBakerRequest;
  readonly onProgress?: BakeProgressListener;
}

export interface BitmapBakerCore {
  bake(request: BitmapBakerCoreRequest): RasterBakeArtifact<'bitmap'>;
}

export type BitmapBakerWasmSource = BufferSource | WebAssembly.Module;

export class BitmapBakeError extends TypographyError<'bake-failed'> {
  readonly reason: string;
  readonly path: string | undefined;

  constructor(error: SerializedBakeError) {
    super('bake-failed', error.message);
    this.name = 'BitmapBakeError';
    this.reason = error.code;
    this.path = error.path;
  }
}

export async function createBitmapBaker(source: BitmapBakerWasmSource): Promise<BitmapBakerCore> {
  let listener: BakeProgressListener | undefined;
  const instance = await instantiateWasm(source, {
    env: {
      gb_typography_bake_progress(completed: number, total: number) {
        listener?.({ stage: 'raster', phase: 'rasterizing', completed, total });
      },
    },
  });
  const core = createBitmapBakerFromInstance(instance);
  return {
    bake(request) {
      listener = request.onProgress;
      try {
        return core.bake(request);
      } finally {
        listener = undefined;
      }
    },
  };
}

export function createBitmapBakerFromInstance(instance: WebAssembly.Instance): BitmapBakerCore {
  return createDirectRasterBakerFromInstance<BitmapBakerRequest, 'bitmap'>(instance, bitmapBakerAbi, {
    label: 'bitmap baker',
    kind: BITMAP_KIND,
    extension: BITMAP_EXTENSION,
    version: BITMAP_FORMAT_VERSION,
    pageFormat: 'r8unorm',
    createError: (error) => new BitmapBakeError(error),
  });
}

export function bitmapBakerFromCore(
  core: BitmapBakerCore,
): RasterBakerModule<'bitmap', BitmapBakerOptions, BitmapDescriptor> {
  return {
    kind: BITMAP_KIND,
    extension: BITMAP_EXTENSION,
    version: BITMAP_FORMAT_VERSION,
    descriptor: bitmapDescriptor,
    async bake(request: RasterBakeRequest<BitmapDescriptor>) {
      request.signal?.throwIfAborted();
      const result = core.bake({
        source: request.font.source,
        ...(request.onProgress === undefined ? {} : { onProgress: request.onProgress }),
        request: {
          sourceFingerprint: request.font.sourceFingerprint,
          fontFaceIndex: request.font.fontFaceIndex,
          glyphCount: request.font.glyphCount,
          shapingFingerprint: request.font.shapingFingerprint,
          rasterKey: request.rasterKey,
          packaging: request.packaging,
          descriptor: request.descriptor,
        },
      });
      request.signal?.throwIfAborted();
      return result;
    },
  };
}

async function loadDefaultBitmapBaker(): Promise<ReturnType<typeof bitmapBakerFromCore>> {
  const wasmUrl = typographyAssetUrl('bitmap-baker.wasm');
  let bytes: BufferSource;
  if (wasmUrl.protocol === 'file:') {
    const moduleName = 'node:fs/promises';
    const { readFile } = await import(moduleName) as typeof import('node:fs/promises');
    bytes = await readFile(wasmUrl);
  } else {
    const response = await fetch(wasmUrl);
    if (!response.ok) throw new Error(`Unable to load bitmap baker Wasm (${response.status})`);
    bytes = await response.arrayBuffer();
  }
  return bitmapBakerFromCore(await createBitmapBaker(bytes));
}

const defaultBitmapBaker = cacheSuccessfulPromise(loadDefaultBitmapBaker);

export const bitmapBaker: RasterBakerModule<'bitmap', BitmapBakerOptions, BitmapDescriptor> = {
  kind: BITMAP_KIND,
  extension: BITMAP_EXTENSION,
  version: BITMAP_FORMAT_VERSION,
  descriptor: bitmapDescriptor,
  async bake(request) {
    return (await defaultBitmapBaker()).bake(request);
  },
};

export default bitmapBaker;
