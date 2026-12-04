import ts from 'typescript';
import { join, relative, isAbsolute } from 'node:path';
import { check } from './check.js';
import type { PackEntry } from './catalogue.js';
import { GAME_COMPILER_OPTIONS, gameResolution } from './bake.js';

/** Repairable release diagnostic; null pack means workspace-wide. */
export interface ReleaseDiagnostic { file: string; line: number; rule: string; pack: string | null; message: string; correction: string }
/** Validation failure before publishing any build output. */
export class ReleaseValidationError extends Error {
    constructor(readonly diagnostics: ReleaseDiagnostic[]) { super(`build: validation failed\n${JSON.stringify(diagnostics, null, 2)}`); this.name = 'ReleaseValidationError'; }
}
/** Check the actual entry graph with strict engine types, including standalone workspaces outside this repository. */
export function validateGame(dir: string, root: string, catalogue: Map<string, PackEntry>, composed: string[]): void {
    const config = ts.readConfigFile(join(root, 'tsconfig.base.json'), ts.sys.readFile);
    const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, root);
    const { paths, typeRoots } = gameResolution(root, Object.fromEntries([...catalogue.values()].map(e => [e.id, join(e.dir, e.typesEntry ?? 'src/index.ts')])));
    const program = ts.createProgram([join(dir, 'main.ts')], { ...parsed.options, ...GAME_COMPILER_OPTIONS, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, paths, typeRoots });
    const diagnostics: ReleaseDiagnostic[] = ts.getPreEmitDiagnostics(program).map(d => ({
        file: d.file ? relative(dir, d.file.fileName).replaceAll('\\', '/') : 'tsconfig.json',
        line: d.file && d.start !== undefined ? d.file.getLineAndCharacterOfPosition(d.start).line + 1 : 1,
        rule: `TS${d.code}`, pack: null, message: ts.flattenDiagnosticMessageText(d.messageText, '\n'), correction: 'Correct the type error against engine.ts and the composed docs pack.',
    }));
    const inside = (base: string, file: string) => { const path = relative(base, file); return !path.startsWith('..') && !isAbsolute(path); };
    const sources = program.getSourceFiles().filter(f => !f.isDeclarationFile).map(f => f.fileName).filter(f => !f.replaceAll('\\', '/').includes('/node_modules/') && !['engine/kernel', 'engine/packs', 'engine/vendor'].some(folder => inside(join(root, folder), f)));
    diagnostics.push(...check(dir, composed, sources, catalogue).map(f => ({ file: f.file, line: f.line, rule: f.rule, pack: null, message: f.text, correction: f.text })));
    if (diagnostics.length) throw new ReleaseValidationError(diagnostics);
}
