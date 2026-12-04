import type { Plugin } from 'esbuild';
import ts from 'typescript';
import { readFile } from 'node:fs/promises';
import { dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The kernel module whose export becomes each bundle's `Math`, found beside the bakery, where an engine release puts it too. */
const SHIM = fileURLToPath(new URL('../../kernel/src/math-shim.ts', import.meta.url));

/**
 * The esbuild options that give a bundle deterministic maths, so a replay or a lockstep game computes the same bits on
 * every machine. `inject` makes the kernel's `deterministicMath` the `Math` of every module: game code, packs and
 * bundled libraries, `const { sin } = Math` included. The plugin first turns `a ** b` into `Math.pow(a, b)`, since the
 * operator is as loosely specified as the function. Only an explicit `globalThis.Math` escapes; wasm computes its
 * maths inside the wasm. Every bundle the bakery makes uses these: games, workers, and smoke's source map.
 */
export function deterministicMath(): { inject: string[]; plugins: Plugin[] } {
    return { inject: [SHIM], plugins: [exponentToPow] };
}

/** Could this source hold a `**` operator? A JSDoc opener or a closer (`/**`, `*\/`) doesn't count; a false positive costs one parse. */
const MAYBE = /(?<![/*])\*\*(?![/*])/;
const LOADERS: Record<string, 'ts' | 'tsx' | 'js' | 'jsx'> = { '.ts': 'ts', '.mts': 'ts', '.cts': 'ts', '.tsx': 'tsx', '.js': 'js', '.mjs': 'js', '.cjs': 'js', '.jsx': 'jsx' };

const exponentToPow: Plugin = {
    name: 'phaser-ae-deterministic-pow',
    setup(build) {
        build.onLoad({ filter: /\.(?:[cm]?[jt]s|[jt]sx)$/ }, async args => {
            if (args.namespace !== 'file') return undefined;
            const text = await readFile(args.path, 'utf8');
            if (!MAYBE.test(text)) return undefined;
            const { code, kept } = rewriteExponents(text, args.path);
            if (code === text && !kept.length) return undefined;
            return {
                contents: code, loader: LOADERS[extname(args.path)]!, resolveDir: dirname(args.path),
                warnings: kept.map(line => ({ text: '`**=` on a target with side effects keeps the engine\'s own exponent here: write `x = Math.pow(x, y)`', location: { file: args.path, line } })),
            };
        });
    },
};

/** An assignment target that can be read twice without a side effect: `x`, `this.x`, `a.b[i]`, `a[0]`. */
const pure = (n: ts.Node): boolean =>
    ts.isIdentifier(n) || n.kind === ts.SyntaxKind.ThisKeyword
    || ((ts.isParenthesizedExpression(n) || ts.isNonNullExpression(n)) && pure(n.expression))
    || (ts.isPropertyAccessExpression(n) && !n.questionDotToken && pure(n.expression))
    || (ts.isElementAccessExpression(n) && pure(n.expression)
        && (ts.isIdentifier(n.argumentExpression) || ts.isStringLiteral(n.argumentExpression) || ts.isNumericLiteral(n.argumentExpression)));

/**
 * `a ** b` becomes `Math.pow(a, b)` and `x **= y` becomes `x = Math.pow(x, y)`, by editing the text in place: nothing
 * else in the file changes and every line stays where it was, so errors still point at the right line. A `**=` whose
 * target has side effects (`a[i++] **= 2`) is left alone and its line returned in `kept`.
 */
export function rewriteExponents(text: string, file: string): { code: string; kept: number[] } {
    const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : file.endsWith('.jsx') ? ts.ScriptKind.JSX : /\.[cm]?ts$/.test(file) ? ts.ScriptKind.TS : ts.ScriptKind.JS;
    const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, false, kind);
    const edits: { at: number; cut: number; put: string }[] = [], kept: number[] = [];
    const visit = (node: ts.Node): void => {
        if (ts.isBinaryExpression(node)) {
            const op = node.operatorToken, at = op.getStart(sf);
            if (op.kind === ts.SyntaxKind.AsteriskAsteriskToken) {
                edits.push({ at: node.left.getStart(sf), cut: 0, put: 'Math.pow(' }, { at, cut: 2, put: ',' }, { at: node.right.end, cut: 0, put: ')' });
            } else if (op.kind === ts.SyntaxKind.AsteriskAsteriskEqualsToken) {
                const target = text.slice(node.left.getStart(sf), node.left.end);
                if (pure(node.left) && !target.includes('\n')) edits.push({ at, cut: 3, put: `= Math.pow(${target},` }, { at: node.right.end, cut: 0, put: ')' });
                else kept.push(sf.getLineAndCharacterOfPosition(at).line + 1);
            }
        }
        ts.forEachChild(node, visit);
    };
    visit(sf);
    // From the end, so earlier offsets stay valid; at one offset a replacement goes before an insertion.
    edits.sort((a, b) => b.at - a.at || b.cut - a.cut);
    let code = text;
    for (const e of edits) code = code.slice(0, e.at) + e.put + code.slice(e.at + e.cut);
    return { code, kept };
}
