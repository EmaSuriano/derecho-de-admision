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
import type { MsdfBakerOptions } from '../bakers/msdf.js';
import { MSDF_KIND } from '../internal/msdf-contract.js';
import { createRasterBakeWorkerHost } from '../internal/raster-bake-worker-host.js';
import type { RuntimeRasterBakerModule } from '../raster.js';

const msdfRuntimeBaker: RuntimeRasterBakerModule<typeof MSDF_KIND, MsdfBakerOptions> = createRasterBakeWorkerHost({
  kind: MSDF_KIND,
  name: 'gb-typography-mtsdf-baker',
  workerUrl: typographyAssetUrl('runtime-bakers/msdf-worker.js'),
});

export default msdfRuntimeBaker;
