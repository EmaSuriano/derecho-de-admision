import { createFontBaker } from './font-baker/index.js';
import { fontBakerWasmUrl } from './font-baker/wasm-url.js';
import { bakeFontPipeline } from './internal/font-bake-pipeline.js';
import { resolveRasters } from './runtime-raster-plans.js';
import type { RuntimeFontBake } from './loader.js';
/** The same deterministic baker used by Workers, for headless engine execution. */
export const bakeFontInNode: RuntimeFontBake = async request => {
 const moduleName='node:fs/promises';
 const { readFile } = await import(moduleName) as typeof import('node:fs/promises');
 request.signal?.throwIfAborted();
 const core=await createFontBaker(await readFile(new URL(fontBakerWasmUrl)));
 const result=await bakeFontPipeline({fontBaker:core,source:request.source,fontFaceIndex:0,rasters:await resolveRasters(request.rasters??[]),...(request.unicodeRanges?{unicodeRanges:request.unicodeRanges}:{}),...(request.onProgress?{onProgress:request.onProgress}:{})});
 request.signal?.throwIfAborted();
 return result.composed.artifacts[0]!.bytes;
};
