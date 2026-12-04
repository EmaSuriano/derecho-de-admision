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
import { slugBakerAbi } from '../generated/slug-baker-abi.js';
import {
  createDirectRasterBakerFromInstance,
  instantiateWasm,
  type DirectRasterBakerAbi,
} from '../internal/raster-baker-wasm.js';
import {
  SLUG_EXTENSION,
  SLUG_FORMAT_VERSION,
  SLUG_KIND,
  slugDescriptor,
  type SlugOptions,
  type SlugDescriptor,
} from '../internal/slug-contract.js';
import { cacheSuccessfulPromise } from '../internal/successful-promise-cache.js';
import { TypographyError } from '../typography-error.js';
import type { Fingerprint, RasterKey } from '../identity.js';
export type SlugBakerOptions = SlugOptions | undefined;

export interface SlugBakerRequest {
  readonly sourceFingerprint: Fingerprint;
  readonly fontFaceIndex: number;
  readonly glyphCount: number;
  readonly shapingFingerprint: Fingerprint;
  readonly rasterKey: RasterKey;
  readonly packaging: {
    readonly artifact: 'embedded' | 'external';
  };
  readonly descriptor: SlugDescriptor;
}

export interface SlugBakerCoreRequest {
  readonly source: Uint8Array;
  readonly request: SlugBakerRequest;
  readonly onProgress?: BakeProgressListener;
}

export interface SlugBakerCore {
  bake(request: SlugBakerCoreRequest): RasterBakeArtifact<typeof SLUG_KIND>;
}

export type SlugBakerWasmSource = BufferSource | WebAssembly.Module;

export class SlugBakeError extends TypographyError<'bake-failed'> {
  readonly reason: string;
  readonly path: string | undefined;

  constructor(error: SerializedBakeError) {
    super('bake-failed', error.message);
    this.name = 'SlugBakeError';
    this.reason = error.code;
    this.path = error.path;
  }
}

export async function createSlugBaker(source: SlugBakerWasmSource): Promise<SlugBakerCore> {
  let listener: BakeProgressListener | undefined;
  const instance = await instantiateWasm(source, {
    env: {
      gb_typography_bake_progress(completed: number, total: number) {
        listener?.({ stage: 'raster', phase: 'rasterizing', completed, total });
      },
    },
  });
  const core = createSlugBakerFromInstance(instance);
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

export function createSlugBakerFromInstance(instance: WebAssembly.Instance): SlugBakerCore {
  return createDirectRasterBakerFromInstance<SlugBakerRequest, typeof SLUG_KIND>(
    instance,
    slugBakerAbi satisfies DirectRasterBakerAbi,
    {
      label: 'Slug baker',
      kind: SLUG_KIND,
      extension: SLUG_EXTENSION,
      version: SLUG_FORMAT_VERSION,
      pageFormat: 'rgba16float',
      createError: (error) => new SlugBakeError(error),
    },
  );
}

export function slugBakerFromCore(
  core: SlugBakerCore,
): RasterBakerModule<typeof SLUG_KIND, SlugBakerOptions, SlugDescriptor> {
  return {
    kind: SLUG_KIND,
    extension: SLUG_EXTENSION,
    version: SLUG_FORMAT_VERSION,
    descriptor: slugDescriptor,
    async bake(request: RasterBakeRequest<SlugDescriptor>) {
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

async function loadDefaultSlugBaker(): Promise<ReturnType<typeof slugBakerFromCore>> {
  const wasmUrl = typographyAssetUrl('slug-baker.wasm');
  let bytes: BufferSource;
  if (wasmUrl.protocol === 'file:') {
    const moduleName = 'node:fs/promises';
    const { readFile } = await import(moduleName) as typeof import('node:fs/promises');
    bytes = await readFile(wasmUrl);
  } else {
    const response = await fetch(wasmUrl);
    if (!response.ok) throw new Error(`Unable to load Slug baker Wasm (${response.status})`);
    bytes = await response.arrayBuffer();
  }
  return slugBakerFromCore(await createSlugBaker(bytes));
}

const defaultSlugBaker = cacheSuccessfulPromise(loadDefaultSlugBaker);

export const slugBaker: RasterBakerModule<typeof SLUG_KIND, SlugBakerOptions, SlugDescriptor> = {
  kind: SLUG_KIND,
  extension: SLUG_EXTENSION,
  version: SLUG_FORMAT_VERSION,
  descriptor: slugDescriptor,
  async bake(request) {
    return (await defaultSlugBaker()).bake(request);
  },
};

export default slugBaker;
