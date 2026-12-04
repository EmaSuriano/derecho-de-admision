import { typographyAssetUrl } from './internal/asset-url.js';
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
import { FontBakeError } from './font-baker/index.js';

import type { RuntimeFontBake, RuntimeFontBakeRequest } from './loader.js';
import { fontBakeDescriptor } from './internal/core-bake-policy.js';
import { copyToOwnedArrayBuffer } from './internal/owned-array-buffer.js';
import { normalizeUnicodeRanges } from './internal/font-selection.js';
import {
  isRuntimeBakeResult,
  type RuntimeBakeRequest,
  type RuntimeBakeResult,
} from './internal/runtime-bake-protocol.js';
import { SerialWorkerHost } from './internal/serial-worker-host.js';
import { isBakeProgressMessage, type BakeProgressMessage } from './internal/bake-progress-protocol.js';

const host = new SerialWorkerHost<
  RuntimeFontBakeRequest,
  RuntimeBakeRequest,
  RuntimeBakeResult,
  Uint8Array,
  BakeProgressMessage
>({
  name: 'gb-typography-font-baker',
  workerUrl: typographyAssetUrl('runtime-bake-worker.js'),
  prepare(request, id) {
    const source = copyToOwnedArrayBuffer(request.source);
    return {
      message: {
        type: 'bake-font-v0',
        id,
        source,
        font: fontBakeDescriptor(0),
        ...(request.cache === undefined ? {} : { cache: request.cache }),
        ...(request.unicodeRanges === undefined
          ? {}
          : { unicodeRanges: normalizeUnicodeRanges(request.unicodeRanges) }),
        ...(request.rasters === undefined ? {} : { rasters: request.rasters }),
      },
      transfer: [source],
    };
  },
  isResponse: isRuntimeBakeResult,
  responseId: (response) => response.id,
  resolve(response) {
    if (!response.ok) throw new FontBakeError(response.error);
    return new Uint8Array(response.artifacts[0]!.bytes);
  },
  progress: {
    isProgress: isBakeProgressMessage,
    progressId: (progress) => progress.id,
    report: (request, { stage, phase, completed, total }) => request.onProgress?.({ stage, phase, completed, total }),
  },
});

export const bakeFontInWorker: RuntimeFontBake = async (request) => {
  if (typeof Worker === 'undefined' && typeof process !== 'undefined' && process.versions?.node) {
    const nodeBakerModule = './runtime-bake-node.js';
    const { bakeFontInNode } = await import(nodeBakerModule) as typeof import('./runtime-bake-node.js');
    return bakeFontInNode(request);
  }
  request.onProgress?.({ stage: 'font', phase: 'queued', completed: 0, total: 1 });
  return host.run(request, request.signal);
};
