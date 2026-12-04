import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { loadCatalogueWithArtifacts, type PackEntry } from './catalogue.js';
import { KERNEL, packOf, SCOPE } from './names.js';

export interface Finding { file: string; line: number; rule: string; text: string }
const PACKS = resolve(fileURLToPath(import.meta.url), '../../../packs');
const kernelHelpers = new Set(['right', 'up', 'forward', 'eulerFromBasis', 'deformFacing', 'lookAtEuler', 'wrapDelta', 'wrapPos', 'createHistory', 'createRng']);
const privateKernel = new Set(['surface', 'backend', 'registerWorld', 'onSpawnData', 'onPlay', 'simulate']);

/**
 * AST gate: comments/strings/types cannot masquerade as runtime access. A pack's documented helpers come from the
 * catalogue the game is baked with: by default the checkout's packs with the workspace's downloaded ones
 * (`node_modules/@phaser-ae`) over them, since an engine release has no packs of its own.
 */
export function check(dir: string, composed: string[], sources?: string[], catalogue: Map<string, PackEntry> = loadCatalogueWithArtifacts(PACKS, join(dir, 'node_modules/@phaser-ae'))): Finding[] {
    const out: Finding[] = [];
    for (const file of (sources ?? walk(dir)).filter(f => f.endsWith('.ts') && !f.endsWith('engine.ts') && !f.endsWith('.d.ts'))) {
        const ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
        const rel = relative(dir, file), unique = new Set<string>();
        const add = (node: ts.Node, rule: string, text: string) => {
            const line = ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1;
            const key = `${line}:${rule}`; if (unique.has(key)) return; unique.add(key); out.push({ file: rel, line, rule, text });
        };
        const path = (n: ts.Node): string => {
            if (ts.isIdentifier(n)) return n.text;
            if (ts.isPropertyAccessExpression(n)) return `${path(n.expression)}.${n.name.text}`;
            if (ts.isElementAccessExpression(n) && n.argumentExpression && ts.isStringLiteral(n.argumentExpression)) return `${path(n.expression)}.${n.argumentExpression.text}`;
            return '';
        };
        const visit = (node: ts.Node): void => {
            if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
                const spec = node.moduleSpecifier.text, clause = node.importClause;
                if (clause && !clause.isTypeOnly && spec.startsWith(SCOPE)) {
                    const bindings = clause.namedBindings;
                    const names = bindings && ts.isNamedImports(bindings) ? bindings.elements.filter(e => !e.isTypeOnly).map(e => (e.propertyName ?? e.name).text) : [];
                    const id = packOf(spec);
                    if (id !== null) {
                        const allowed = new Set(catalogue.get(id)?.helpers ?? []);
                        if (clause.name || !bindings || ts.isNamespaceImport(bindings) || names.some(n => !allowed.has(n))) add(node, 'imports', `import only documented helpers/types from ${spec}; compose the factory through manifest.json${composed.includes(id) ? '' : ` ("${id}" is not composed)`}`);
                    } else if (spec !== `${KERNEL}/verbs` && (spec !== KERNEL || clause.name || !bindings || ts.isNamespaceImport(bindings) || names.some(n => !kernelHelpers.has(n)))) add(node, 'imports', `kernel internals/factories are for generated composition; import documented math helpers or types only`);
                }
            }
            if (node.kind === ts.SyntaxKind.AnyKeyword) add(node, 'any', 'no any in game code; retain the composed API types');
            if (ts.isCallExpression(node)) {
                const call = path(node.expression);
                if (call === 'Math.random') add(node, 'chance', 'use game.rng for replayable randomness');
                if (['performance.now', 'Date.now', 'setTimeout', 'setInterval', 'requestAnimationFrame', 'window.setTimeout', 'window.requestAnimationFrame'].includes(call)) add(node, 'time', 'use simulation dt/game.after/game.every; host diagnostics belong outside game logic');
                if (node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments[0] && ts.isStringLiteral(node.arguments[0]) && node.arguments[0].text.startsWith(SCOPE)) add(node, 'imports', 'dynamic engine imports bypass composition; use a declared helper import');
            }
            if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
                const p = path(node);
                if (p.startsWith('game.kernel.') && privateKernel.has(p.split('.')[2]!)) add(node, 'surface', 'backend/composition internals are not game services');
                if (p.startsWith('document.') || p.startsWith('window.')) {
                    // Detached artwork canvases and read-only host URL configuration are supported.
                    const canvas = p === 'document.createElement' && ts.isCallExpression(node.parent) && !!node.parent.arguments[0] && ts.isStringLiteral(node.parent.arguments[0]) && node.parent.arguments[0]!.text === 'canvas';
                    const location = p === 'window.location' || p.startsWith('window.location.');
                    if (!canvas && !location) add(node, 'surface', 'host DOM/surface access belongs in the host adapter; detached canvas art is allowed');
                }
            }
            ts.forEachChild(node, visit);
        };
        visit(ast);
    }
    return out;
}
function walk(dir: string): string[] {
    return readdirSync(dir).filter(n => !['node_modules', 'docs', 'dist', 'test', 'tests'].includes(n)).flatMap(n => {
        const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p];
    });
}
