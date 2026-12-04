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
/// <reference lib="webworker" />

import { createFontBaker, type FontBakeCore, type SerializedBakeError } from './font-baker/index.js';
import { fontBakerWasmUrl } from './font-baker/wasm-url.js';

import {
  BITMAP_GENERATOR_VERSION,
  canonicalizeBitmapDescriptor,
  type BitmapDescriptor,
} from './internal/bitmap-contract.js';
import { copyToOwnedArrayBuffer } from './internal/owned-array-buffer.js';
import { bakeFontPipeline } from './internal/font-bake-pipeline.js';
import { MSDF_GENERATOR_VERSION, msdfDescriptor, type MsdfDescriptor } from './internal/msdf-contract.js';
import { createResolvedRasterBakePlan, type ResolvedRasterBakePlan } from './internal/raster-bake-plan.js';
import { canonicalJson, deriveRasterKey } from './internal/raster-identity.js';
import { fingerprint128, fingerprintDomain } from './internal/fingerprint.js';
import { createRuntimeFontCache, type CachedFontArtifact } from './internal/runtime-font-cache.js';
import {
  isRuntimeBakeRequest,
  type RuntimeBakeRaster,
  type RuntimeBakeRequest,
  type RuntimeBakeFailure,
  type RuntimeBakeSuccess,
} from './internal/runtime-bake-protocol.js';
import { cacheSuccessfulPromise } from './internal/successful-promise-cache.js';
import { bakeProgressMessage } from './internal/bake-progress-protocol.js';
import { SLUG_GENERATOR_VERSION, slugDescriptor, type SlugDescriptor } from './internal/slug-contract.js';
import { normalizeRasterCoverage } from './raster-coverage.js';
import type { JsonValue } from './raster.js';

import { resolveRasters } from './runtime-raster-plans.js';

type RuntimeBakeWorkerScope = Pick<DedicatedWorkerGlobalScope, 'addEventListener' | 'postMessage'>;

const scope: RuntimeBakeWorkerScope = globalThis;
const loadCore = cacheSuccessfulPromise<FontBakeCore>(async () => {
  const response = await fetch(fontBakerWasmUrl);
  if (!response.ok) {
    throw new Error(`font baker Wasm request failed with HTTP ${response.status}`);
  }
  return createFontBaker(await response.arrayBuffer());
});
let pending = Promise.resolve();

scope.addEventListener('message', (event: MessageEvent<unknown>) => {
  const value = event.data;
  if (!isRuntimeBakeRequest(value)) return;
  pending = pending.then(() => handleMessage(value));
});

async function handleMessage(value: RuntimeBakeRequest): Promise<void> {
  try {
    const source = new Uint8Array(value.source);
    const cache =
      value.cache === undefined || value.cache.expiresAt <= Date.now() ? undefined : createRuntimeFontCache();
    const cacheKey =
      cache === undefined ? undefined : cache.key(fingerprint128(source, fingerprintDomain.source), value);
    const cached = cacheKey === undefined ? undefined : await cache?.match(cacheKey);
    if (cached !== undefined) {
      scope.postMessage(bakeProgressMessage(value.id, 'font', 'complete', 1, 1));
      postSuccess(value.id, cached, { cache: 'hit' }, []);
      return;
    }
    scope.postMessage(bakeProgressMessage(value.id, 'font', 'loading', 0, 1));
    const [core, rasters] = await Promise.all([loadCore(), resolveRasters(value.rasters ?? [])]);
    scope.postMessage(bakeProgressMessage(value.id, 'font', 'baking', 0, 1));
    const result = await bakeFontPipeline({
      fontBaker: core,
      source,
      fontFaceIndex: value.font.fontFaceIndex,
      ...(value.unicodeRanges === undefined ? {} : { unicodeRanges: value.unicodeRanges }),
      rasters,
      onProgress(progress) {
        scope.postMessage(
          bakeProgressMessage(value.id, progress.stage, progress.phase, progress.completed, progress.total),
        );
      },
    });
    scope.postMessage(bakeProgressMessage(value.id, 'font', 'packaging', 0, 1));
    if (result.composed.artifacts.length !== 1 || result.composed.artifacts[0]?.role !== 'font') {
      throw new Error('runtime bake must produce exactly one embedded font artifact');
    }
    const artifact = result.composed.artifacts[0];
    if (cacheKey !== undefined) await cache?.put(cacheKey, artifact, value.cache!.expiresAt);
    scope.postMessage(bakeProgressMessage(value.id, 'font', 'transferring', 0, 1));
    scope.postMessage(bakeProgressMessage(value.id, 'font', 'complete', 1, 1));
    postSuccess(value.id, artifact, result.composed.report, result.composed.warnings);
  } catch (error) {
    const response: RuntimeBakeFailure = {
      type: 'bake-font-result-v0',
      id: value.id,
      ok: false,
      error: serializeError(error),
    };
    scope.postMessage(response);
  }
}

function postSuccess(id: number, artifact: CachedFontArtifact, report: unknown, warnings: readonly unknown[]): void {
  const artifacts: RuntimeBakeSuccess['artifacts'] = [
    {
      role: 'font',
      id: artifact.id,
      bytes: copyToOwnedArrayBuffer(artifact.bytes),
      fingerprint: artifact.fingerprint,
    },
  ];
  const response: RuntimeBakeSuccess = {
    type: 'bake-font-result-v0',
    id,
    ok: true,
    artifacts,
    report,
    warnings,
  };
  scope.postMessage(
    response,
    artifacts.map(({ bytes }) => bytes),
  );
}

function serializeError(error: unknown): SerializedBakeError {
  if (error instanceof Error) {
    const value = error as Error & { readonly code?: unknown; readonly path?: unknown };
    return {
      code: typeof value.code === 'string' ? value.code : 'RUNTIME_BAKE_FAILED',
      message: value.message,
      ...(typeof value.path === 'string' ? { path: value.path } : {}),
    };
  }
  return { code: 'RUNTIME_BAKE_FAILED', message: String(error) };
}
