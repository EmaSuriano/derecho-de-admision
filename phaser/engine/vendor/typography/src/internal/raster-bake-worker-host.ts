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
import type { RasterBakeArtifact } from '../bake.js';
import { TypographyError } from '../typography-error.js';
import type { RasterKey } from '../identity.js';
import type { RuntimeRasterBakeRequest, RuntimeRasterBakerModule } from '../raster.js';
import { copyToOwnedArrayBuffer } from './owned-array-buffer.js';
import {
  isRasterBakeWorkerResult,
  type RasterBakeWorkerRequest,
  type RasterBakeWorkerResult,
} from './raster-bake-worker-protocol.js';
import { SerialWorkerHost } from './serial-worker-host.js';
import { isBakeProgressMessage, type BakeProgressMessage } from './bake-progress-protocol.js';
import { isFingerprint } from './fingerprint.js';

class RuntimeRasterBakeError extends TypographyError<'bake-failed'> {
  readonly reason: string;
  readonly path: string | undefined;

  constructor(error: { readonly code: string; readonly message: string; readonly path?: string }) {
    super('bake-failed', error.message);
    this.name = 'RuntimeRasterBakeError';
    this.reason = error.code;
    this.path = error.path;
  }
}

export function createRasterBakeWorkerHost<Kind extends string, Options>(options: {
  readonly kind: Kind;
  readonly name: string;
  readonly workerUrl: URL;
}): RuntimeRasterBakerModule<Kind, Options> {
  const host = new SerialWorkerHost<
    RuntimeRasterBakeRequest<Options>,
    RasterBakeWorkerRequest,
    RasterBakeWorkerResult,
    RasterBakeArtifact<Kind>,
    BakeProgressMessage
  >({
    name: options.name,
    workerUrl: options.workerUrl,
    prepare(request, id) {
      const source = copyToOwnedArrayBuffer(request.source);
      return {
        message: {
          type: 'bake-raster-v0',
          id,
          source,
          sourceFingerprint: request.sourceFingerprint,
          fontFaceIndex: request.fontFaceIndex,
          glyphCount: request.font.glyphCount,
          shapingFingerprint: request.font.shapingFingerprint,
          rasterKey: rasterKey(request.rasterKey),
          options: 'options' in request ? request.options : undefined,
        },
        transfer: [source],
      };
    },
    isResponse: isRasterBakeWorkerResult,
    responseId: (response) => response.id,
    resolve(response) {
      if (!response.ok) throw new RuntimeRasterBakeError(response.error);
      if (response.kind !== options.kind) {
        throw new TypeError(`${options.name} returned ${response.kind} instead of ${options.kind}`);
      }
      return {
        rasterKey: response.rasterKey,
        kind: options.kind,
        extension: response.extension,
        version: response.version,
        artifacts: response.artifacts.map((artifact) => ({
          ...artifact,
          bytes: new Uint8Array(artifact.bytes),
        })),
        report: response.report,
      };
    },
    progress: {
      isProgress: isBakeProgressMessage,
      progressId: (progress) => progress.id,
      report: (request, { stage, phase, completed, total }) => request.onProgress?.({ stage, phase, completed, total }),
    },
  });
  return {
    kind: options.kind,
    bake(request) {
      request.onProgress?.({ stage: 'raster', phase: 'queued', completed: 0, total: 1 });
      return host.run(request, request.signal);
    },
  };
}

function rasterKey(value: string): RasterKey {
  if (!isFingerprint(value)) throw new TypeError('runtime raster key must be a 128-bit fingerprint');
  return value as string as RasterKey;
}
