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

export async function resolveRasters(rasters: readonly RuntimeBakeRaster[]): Promise<readonly ResolvedRasterBakePlan[]> {
  return Promise.all(rasters.map(resolveRaster));
}

async function resolveRaster(raster: RuntimeBakeRaster): Promise<ResolvedRasterBakePlan> {
  const packaging = { artifact: 'embedded' } as const;
  const rasterKey = deriveRasterKey({
    descriptor: raster.descriptor,
    extension: raster.extension,
    kind: raster.kind,
    version: raster.version,
  });
  if (rasterKey !== raster.rasterKey) {
    throw new Error(`runtime ${raster.kind} descriptor does not match its raster key`);
  }
  switch (raster.kind) {
    case 'bitmap': {
      const baker = (await import('./bakers/bitmap.js')).default;
      assertRuntimeBakerIdentity(baker, raster);
      return createResolvedRasterBakePlan(baker, packaging, runtimeBitmapDescriptor(raster.descriptor), rasterKey);
    }
    case 'msdf': {
      const baker = (await import('./bakers/msdf.js')).default;
      assertRuntimeBakerIdentity(baker, raster);
      return createResolvedRasterBakePlan(baker, packaging, runtimeMsdfDescriptor(raster.descriptor), rasterKey);
    }
    case 'slug': {
      const baker = (await import('./bakers/slug.js')).default;
      assertRuntimeBakerIdentity(baker, raster);
      return createResolvedRasterBakePlan(baker, packaging, runtimeSlugDescriptor(raster.descriptor), rasterKey);
    }
    default:
      throw new Error(`runtime font baker does not support raster kind ${raster.kind}`);
  }
}

function assertRuntimeBakerIdentity(
  baker: { readonly extension: string; readonly version: number },
  raster: RuntimeBakeRaster,
): void {
  if (baker.extension !== raster.extension || baker.version !== raster.version) {
    throw new Error(`runtime ${raster.kind} baker identity does not match the requested technique`);
  }
}

function runtimeBitmapDescriptor(value: JsonValue): BitmapDescriptor {
  const record = jsonRecord(value, 'bitmap');
  if (record.generatorVersion !== BITMAP_GENERATOR_VERSION) throw new TypeError('invalid runtime bitmap descriptor');
  const strikes = numberTuple(record.strikes, 'bitmap strikes');
  const descriptor = canonicalizeBitmapDescriptor(strikes, record.coverage);
  assertCanonicalDescriptor(value, descriptor, 'bitmap');
  return descriptor;
}

function runtimeMsdfDescriptor(value: JsonValue): MsdfDescriptor {
  const record = jsonRecord(value, 'MTSDF');
  if (record.generatorVersion !== MSDF_GENERATOR_VERSION) throw new TypeError('invalid runtime MTSDF descriptor');
  const emSize = optionalNumber(record.emSize, 'MTSDF emSize');
  const pixelRange = optionalNumber(record.pixelRange, 'MTSDF pixel range');
  const coverage = record.coverage === undefined ? undefined : normalizeRasterCoverage(record.coverage);
  const descriptor = msdfDescriptor(
    emSize === undefined && pixelRange === undefined && coverage === undefined
      ? undefined
      : {
          ...(emSize === undefined ? {} : { emSize }),
          ...(pixelRange === undefined ? {} : { pixelRange }),
          ...(coverage === undefined ? {} : { coverage }),
        },
  );
  assertCanonicalDescriptor(value, descriptor, 'MTSDF');
  return descriptor;
}

function runtimeSlugDescriptor(value: JsonValue): SlugDescriptor {
  const record = jsonRecord(value, 'Slug');
  if (record.generatorVersion !== SLUG_GENERATOR_VERSION) throw new TypeError('invalid runtime Slug descriptor');
  const cubicSubdivisions = optionalNumber(record.cubicSubdivisions, 'Slug cubic subdivisions');
  const descriptor = slugDescriptor(cubicSubdivisions === undefined ? undefined : { cubicSubdivisions });
  assertCanonicalDescriptor(value, descriptor, 'Slug');
  return descriptor;
}

function jsonRecord(value: JsonValue, label: string): { readonly [key: string]: JsonValue } {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new TypeError(`invalid runtime ${label} descriptor`);
  }
  const record: Record<string, JsonValue> = {};
  for (const [key, entry] of Object.entries(value)) record[key] = entry;
  return record;
}

function numberTuple(value: JsonValue | undefined, label: string): readonly [number, ...number[]] {
  if (!Array.isArray(value)) throw new TypeError(`invalid runtime ${label}`);
  const numbers: number[] = [];
  for (const entry of value) {
    if (typeof entry !== 'number') throw new TypeError(`invalid runtime ${label}`);
    numbers.push(entry);
  }
  const [first, ...rest] = numbers;
  if (first === undefined) throw new TypeError(`invalid runtime ${label}`);
  return [first, ...rest];
}

function optionalNumber(value: JsonValue | undefined, label: string): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'number') throw new TypeError(`invalid runtime ${label}`);
  return value;
}

function assertCanonicalDescriptor(value: JsonValue, descriptor: JsonValue, label: string): void {
  if (canonicalJson(value) !== canonicalJson(descriptor)) {
    throw new TypeError(`invalid runtime ${label} descriptor`);
  }
}
