// Developer-time only: bake consumes the persisted result and never imports TypeScript.
import ts from 'typescript';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadCatalogue } from './catalogue.js';
import type { OptionSchema } from './schema.js';

export function generateSchemas(root: string, check = false): string[] {
    const config = ts.readConfigFile(join(root, 'engine/packs/tsconfig.json'), ts.sys.readFile);
    if (config.error) throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, '\n'));
    const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, join(root, 'engine/packs'));
    const program = ts.createProgram(parsed.fileNames, parsed.options), checker = program.getTypeChecker();
    const changed: string[] = [];
    // The checker lists union members in type-creation order, so a pack that mentions 'flat' before terrain-3d does
    // reorders terrain-3d's enum. Members follow the order the declared type node writes them instead, through
    // non-generic aliases, `keyof` and `(typeof list)[number]`; any it does not spell out (mapped or generic types) come
    // after in a fixed order: number then string literals by value, then other types by where they are declared.
    const unwrap = (node: ts.TypeNode | undefined, via = new Set<ts.Node>()): ts.TypeNode | undefined => {
        while (node) {
            if (ts.isParenthesizedTypeNode(node) || (ts.isTypeOperatorNode(node) && node.operator === ts.SyntaxKind.ReadonlyKeyword)) { node = node.type; continue; }
            if (!ts.isTypeReferenceNode(node) || node.typeArguments) return node;
            let symbol = checker.getSymbolAtLocation(node.typeName);
            if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
            const alias = symbol?.declarations?.find(ts.isTypeAliasDeclaration);
            if (!alias || alias.typeParameters || via.has(alias)) return node;
            via.add(alias); node = alias.type;
        }
        return node;
    };
    const elementOf = (node?: ts.TypeNode) => {
        const shape = unwrap(node);
        return shape && ts.isArrayTypeNode(shape) ? shape.elementType : shape && ts.isTypeReferenceNode(shape) && shape.typeArguments?.length === 1 ? shape.typeArguments[0] : undefined;
    };
    const valueOf = (index: ts.IndexInfo, node?: ts.TypeNode) => {
        if (index.declaration) return index.declaration.type;
        const shape = unwrap(node);
        return shape && ts.isTypeReferenceNode(shape) && ts.isIdentifier(shape.typeName) && shape.typeName.text === 'Record' ? shape.typeArguments?.[1] : undefined;
    };
    const identity = (type: ts.Type): unknown => type.isStringLiteral() ? `"${type.value}` : type.isNumberLiteral() ? `#${type.value}` : type.flags & ts.TypeFlags.BooleanLiteral ? checker.typeToString(type) : type;
    const placed = (type: ts.Type): [number, string | number] => {
        if (type.isNumberLiteral()) return [0, type.value];
        if (type.isStringLiteral()) return [1, type.value];
        const declaration = type.symbol?.declarations?.[0];
        return declaration ? [3, `${relative(root, declaration.getSourceFile().fileName)}:${String(declaration.pos).padStart(9, '0')}:${checker.typeToString(type)}`] : [2, checker.typeToString(type)];
    };
    const fixed = (a: ts.Type, b: ts.Type) => { const [ga, va] = placed(a), [gb, vb] = placed(b); return ga - gb || (va < vb ? -1 : va > vb ? 1 : 0); };
    // A mapped type's properties over a key union (`Record<'a' | 'b', T>`) have no declaration and come in that union's
    // internal order too: they keep their places among declared properties but take name order.
    const propertiesOf = (type: ts.Type) => {
        const all = checker.getPropertiesOfType(type), made = all.filter(p => !p.declarations?.length).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
        return all.map(p => p.declarations?.length ? p : made.shift()!);
    };
    const written = (type: ts.UnionType, node?: ts.TypeNode): [ts.Type, ts.TypeNode | undefined][] => {
        const order = new Map<unknown, ts.TypeNode | undefined>(), via = new Set<ts.Node>();
        const add = (key: unknown, at?: ts.TypeNode) => { if (!order.has(key)) order.set(key, at); };
        const walk = (at?: ts.TypeNode): void => {
            const shape = unwrap(at, via);
            if (!shape) return;
            if (ts.isUnionTypeNode(shape)) return shape.types.forEach(walk);
            if (ts.isTypeOperatorNode(shape) && shape.operator === ts.SyntaxKind.KeyOfKeyword) {
                for (const prop of propertiesOf(checker.getTypeFromTypeNode(shape.type))) add(`"${prop.name}`);
            } else if (ts.isIndexedAccessTypeNode(shape) && shape.indexType.kind === ts.SyntaxKind.NumberKeyword) {
                const list = checker.getTypeFromTypeNode(shape.objectType);
                if (checker.isTupleType(list)) for (const element of checker.getTypeArguments(list as ts.TypeReference)) add(identity(element));
            }
            const resolved = checker.getTypeFromTypeNode(shape);
            if (resolved.isUnion()) for (const member of [...resolved.types].sort(fixed)) add(identity(member));
            else add(identity(resolved), shape);
        };
        walk(node);
        const rank = [...order.keys()], at = (t: ts.Type) => { const i = rank.indexOf(identity(t)); return i < 0 ? rank.length : i; };
        return type.types.filter(t => !(t.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Void | ts.TypeFlags.Never)))
            .sort((a, b) => at(a) - at(b) || fixed(a, b)).map(t => [t, order.get(identity(t))]);
    };
    for (const entry of loadCatalogue(join(root, 'engine/packs')).values()) {
        const source = program.getSourceFile(join(entry.dir, 'src/index.ts'));
        if (!source) throw new Error(`schema: missing source for ${entry.id}`);
        const module = checker.getSymbolAtLocation(source);
        const factory = module && checker.getExportsOfModule(module).find(s => s.name === entry.export);
        if (!factory) throw new Error(`schema: missing factory ${entry.export} for ${entry.id}`);
        const signatures = checker.getTypeOfSymbolAtLocation(factory, source).getCallSignatures();
        if (!signatures.length) throw new Error(`schema: ${entry.id} export is not callable`);
        const definitions: Record<string, OptionSchema> = {}, seen = new Map<ts.Type, string>();
        const convert = (type: ts.Type, node?: ts.TypeNode): OptionSchema => {
            const f = type.flags;
            if (f & ts.TypeFlags.Never || f & ts.TypeFlags.Undefined || f & ts.TypeFlags.Void) return false;
            if (f & ts.TypeFlags.Any || f & ts.TypeFlags.Unknown) return { description: `Factory explicitly accepts ${checker.typeToString(type)} JSON data` };
            if (f & ts.TypeFlags.StringLiteral) return { const: (type as ts.StringLiteralType).value };
            if (f & ts.TypeFlags.NumberLiteral) return { const: (type as ts.NumberLiteralType).value };
            if (f & ts.TypeFlags.BooleanLiteral) return { const: checker.typeToString(type) === 'true' };
            if (f & ts.TypeFlags.StringLike) return { type: 'string' };
            if (f & ts.TypeFlags.NumberLike) return { type: 'number' };
            if (f & ts.TypeFlags.Boolean) return { type: 'boolean' };
            if (f & ts.TypeFlags.Null) return { type: 'null' };
            if (type.isUnion()) {
                const choices = written(type, node).map(([member, at]) => convert(member, at));
                if (!choices.length) return false;
                if (choices.every(c => typeof c === 'object' && 'const' in c)) return { enum: choices.map(c => (c as { const: unknown }).const) };
                return choices.length === 1 ? choices[0]! : { anyOf: choices };
            }
            if (checker.isTupleType(type)) {
                const tuple = type as ts.TypeReference, target = tuple.target as ts.TupleType;
                const args = checker.getTypeArguments(tuple), flags = target.elementFlags;
                const rest = flags.findIndex(f => (f & (ts.ElementFlags.Rest | ts.ElementFlags.Variadic)) !== 0);
                const shape = unwrap(node), elements = shape && ts.isTupleTypeNode(shape) ? shape.elements.map(e => {
                    const inner = ts.isNamedTupleMember(e) ? e.type : e;
                    return ts.isOptionalTypeNode(inner) || ts.isRestTypeNode(inner) ? inner.type : inner;
                }) : [];
                const prefix = args.slice(0, rest < 0 ? args.length : rest).map((arg, i) => convert(arg, elements[i]));
                return { type: 'array', prefixItems: prefix, minItems: flags.filter(f => (f & ts.ElementFlags.Required) !== 0).length,
                    ...(rest < 0 ? { maxItems: args.length, items: false } : { items: convert(args[rest]!, elementOf(elements[rest])) }) };
            }
            if (checker.isArrayType(type) || type.symbol?.name === 'ReadonlyArray') return { type: 'array', items: convert(checker.getTypeArguments(type as ts.TypeReference)[0]!, elementOf(node)) };
            if (type.getCallSignatures().length || type.getConstructSignatures().length) return false;
            // Browser/native objects are legal in direct TypeScript composition, but cannot be supplied by JSON.
            if (type.symbol?.declarations?.some(d => ts.isClassDeclaration(d) || (ts.isInterfaceDeclaration(d) && /typescript\/lib\/lib\.(dom|es\d+)/.test(d.getSourceFile().fileName)))) return false;
            if (!(f & ts.TypeFlags.Object) && !type.isIntersection()) throw new Error(`schema: unsupported ${checker.typeToString(type)} in ${entry.id}`);
            const prior = seen.get(type);
            if (prior) return { $ref: `#/$defs/${prior}` };
            const key = `T${seen.size}`; seen.set(type, key);
            const properties: Record<string, OptionSchema> = {}, required: string[] = [];
            for (const prop of propertiesOf(type)) {
                const declaration = prop.valueDeclaration ?? prop.declarations?.[0] ?? source;
                properties[prop.name] = convert(checker.getTypeOfSymbolAtLocation(prop, declaration), ts.isPropertySignature(declaration) || ts.isPropertyDeclaration(declaration) || ts.isParameter(declaration) ? declaration.type : undefined);
                if (!(prop.flags & ts.SymbolFlags.Optional)) required.push(prop.name);
            }
            const index = checker.getIndexInfoOfType(type, ts.IndexKind.String), numericIndex = checker.getIndexInfoOfType(type, ts.IndexKind.Number);
            definitions[key] = { type: 'object', properties, ...(required.length ? { required } : {}), additionalProperties: index ? convert(index.type, valueOf(index, node)) : false,
                ...(!index && numericIndex ? { patternProperties: { '^-?(?:0|[1-9][0-9]*)(?:\\.[0-9]+)?$': convert(numericIndex.type, valueOf(numericIndex, node)) } } : {}) };
            return { $ref: `#/$defs/${key}` };
        };
        const bodies = signatures.map(signature => {
            const parameter = signature.parameters[0];
            const declaration = parameter?.valueDeclaration;
            return parameter ? convert(checker.getTypeOfSymbolAtLocation(parameter, declaration ?? source), declaration && ts.isParameter(declaration) ? declaration.type : undefined) : { type: 'object' as const, properties: {}, additionalProperties: false };
        });
        const inferred = bodies.length === 1 ? bodies[0]! : { anyOf: bodies };
        const constraints = join(entry.dir, 'schema.constraints.json');
        const body = existsSync(constraints) ? { allOf: [inferred, JSON.parse(readFileSync(constraints, 'utf8')) as OptionSchema] } : inferred;
        const schema = { $schema: 'https://json-schema.org/draft/2020-12/schema', 'x-packId': entry.id, 'x-packVersion': entry.version, 'x-schemaVersion': 1,
            ...(typeof body === 'boolean' ? { allOf: [body] } : body), ...(Object.keys(definitions).length ? { $defs: definitions } : {}) };
        const file = join(entry.dir, 'schema.json'), output = JSON.stringify(schema, null, 2) + '\n';
        const metadataFile = join(entry.dir, 'pack.json'), metadata = JSON.parse(readFileSync(metadataFile, 'utf8'));
        metadata.optionSchema = { file: 'schema.json', version: 1 };
        const metadataOutput = JSON.stringify(metadata, null, 2) + '\n';
        const same = (a: string, b: string) => JSON.stringify(JSON.parse(a)) === JSON.stringify(JSON.parse(b));
        const schemaChanged = !existsSync(file) || !same(readFileSync(file, 'utf8'), output), metadataChanged = !same(readFileSync(metadataFile, 'utf8'), metadataOutput);
        if (schemaChanged || metadataChanged) {
            changed.push(entry.id);
            if (!check) { if (schemaChanged) writeFileSync(file, output); if (metadataChanged) writeFileSync(metadataFile, metadataOutput); }
        }
    }
    return changed;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const check = process.argv.includes('--check');
    const changed = generateSchemas(fileURLToPath(new URL('../../..', import.meta.url)), check);
    console.log(`${check ? 'Stale' : 'Updated'} schemas: ${changed.length}${changed.length ? ` (${changed.join(', ')})` : ''}`);
    if (check && changed.length) process.exitCode = 1;
}
