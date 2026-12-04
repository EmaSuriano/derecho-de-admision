import { build } from 'esbuild';
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import type { PackEntry } from './catalogue.js';
import { deterministicMath } from './deterministic-math.js';

/** Bundle exactly the composed worker entries, with deterministic maths as a game's bundle has; no runtime dynamic imports of the pack catalogue. */
export async function buildWorkers(ids: Iterable<string>, catalogue: Map<string, PackEntry>, outdir: string): Promise<string[]> {
    const outputs: string[] = [];
    for (const id of new Set(ids)) {
        const pack = catalogue.get(id); if (!pack) throw new Error(`worker build: unknown pack ${id}`);
        for (const [job, entry] of Object.entries(pack.workers ?? {})) {
            if (!/^[a-z0-9-]+$/.test(job)) throw new Error(`worker build: invalid job ${job}`);
            const source = resolve(pack.dir, entry);
            if (!source.startsWith(resolve(pack.dir) + sep)) throw new Error(`worker build: entry escapes pack ${id}`);
            const outfile = join(outdir, 'workers', `${id}-${job}.js`); mkdirSync(dirname(outfile), { recursive: true });
            if (pack.prebuiltWorkers) { copyFileSync(source, outfile); outputs.push(outfile); continue; }
            await build({ stdin: { contents: `import run from ${JSON.stringify(source)};
self.onmessage = async ({data}) => {
  try { const value = await run(data.input); self.postMessage({id:data.id,value}); }
  catch (error) { self.postMessage({id:data.id,error:error instanceof Error ? error.message : String(error)}); }
};`, resolveDir: pack.dir, sourcefile: `${id}-${job}-entry.ts`, loader: 'ts' }, outfile, bundle: true, format: 'esm', platform: 'browser', target: 'es2022', ...deterministicMath() });
            outputs.push(outfile);
        }
    }
    return outputs;
}
