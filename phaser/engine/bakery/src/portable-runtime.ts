import type { Plugin } from 'esbuild';
import { join, sep } from 'node:path';

/** The standalone game is one browser module, plus the text shaper's Wasm
 * beside it (build-game.ts copies it there; the game fetches its bytes, so no
 * Wasm MIME mapping is needed). Development builds retain their lazy sibling
 * modules, but a downloaded game must not depend on .mjs MIME mappings. */
export function portableRuntime(root: string, options: { node?: boolean } = {}): Plugin {
    const cores = new Map([
        [`physics${sep}physics-3d${sep}src${sep}core.ts`, { file: 'box3d-core.mjs', name: 'loadCore' }],
        [`physics${sep}physics-box2d${sep}src${sep}core.ts`, { file: 'physics2d-core.mjs', name: 'loadBox2d' }],
        [`logic${sep}nav-mesh${sep}src${sep}core.ts`, { file: 'agents-nav-core.mjs', name: 'loadNavCore' }],
    ]);

    return {
        name: 'phaser-ae-portable-runtime',
        setup(build) {
            build.onLoad({ filter: /core\.ts$/ }, (args) => {
                for (const [suffix, core] of cores) {
                    if (!args.path.endsWith(`${sep}packs${sep}${suffix}`)) continue;
                    const file = join(root, 'engine/vendor', core.file);
                    return {
                        contents: `import createCore from ${JSON.stringify(file)};\nlet instance;\nexport function ${core.name}() { return instance ??= createCore(); }\n`,
                        loader: 'js',
                    };
                }
                return null;
            });

            build.onLoad({ filter: /portable-wasm\.ts$/ }, (args) => {
                if (!args.path.includes(`${sep}packs${sep}look${sep}typography${sep}src${sep}`)) return null;
                return {
                    contents: `export const shaperWasm = undefined;\nexport const shaperUrl = new URL('./text-shaper.wasm', import.meta.url).href;\nexport const portableBuild = true;\n`,
                    loader: 'js',
                };
            });

            // Emscripten's browser modules contain a Node-only dynamic import.
            // Resolve that unreachable branch locally so game.js has no import
            // pointing at a host-specific module name. Acquired pack packages also run
            // in Node, so their guarded native branch retains the real builtin import.
            build.onResolve({ filter: /^(node:module|module)$/ }, () => options.node ? { path: 'node:module', external: true } : { path: 'node-module', namespace: 'portable-runtime' });
            build.onLoad({ filter: /^node-module$/, namespace: 'portable-runtime' }, () => ({
                contents: `export function createRequire() { throw new Error('Node require is unavailable in a browser game'); }`,
                loader: 'js',
            }));
        },
    };
}
