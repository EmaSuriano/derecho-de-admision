import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PackEntry } from './catalogue.js';

/** Persisted JSON Schema subset emitted by generate-schemas; no compiler runs during baking. */
export type OptionSchema = boolean | {
    $schema?: string; $ref?: string; $defs?: Record<string, OptionSchema>;
    type?: 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null';
    minimum?: number; maximum?: number; exclusiveMinimum?: number; minLength?: number; uniqueItems?: boolean;
    pattern?: string; patternProperties?: Record<string, OptionSchema>;
    enum?: unknown[]; const?: unknown; anyOf?: OptionSchema[]; allOf?: OptionSchema[];
    properties?: Record<string, OptionSchema>; required?: string[]; additionalProperties?: OptionSchema;
    items?: OptionSchema; prefixItems?: OptionSchema[]; minItems?: number; maxItems?: number;
    description?: string; 'x-packId'?: string; 'x-packVersion'?: string; 'x-schemaVersion'?: number;
};

/** Return useful JSON paths, including the closest matching arm of a union. */
export function optionErrors(value: unknown, schema: OptionSchema, path = 'options', root = schema): string[] {
    if (schema === true) return [];
    if (schema === false) return [`${path}: not representable as a manifest JSON value`];
    if (schema.$ref) {
        const key = schema.$ref.slice('#/$defs/'.length);
        const target = typeof root === 'object' ? root.$defs?.[key] : undefined;
        if (target === undefined) throw new Error(`schema: unresolved reference ${schema.$ref}`);
        return optionErrors(value, target, path, root);
    }
    if (schema.anyOf) {
        const arms = schema.anyOf.map(s => optionErrors(value, s, path, root));
        if (arms.some(e => !e.length)) return [];
        const nested = arms.filter(errors => errors.some(e => e.startsWith(`${path}.`) || e.startsWith(`${path}[`)));
        return (nested.length ? nested : arms).sort((a, b) => a.length - b.length)[0]!;
    }
    if (schema.allOf) return schema.allOf.flatMap(s => optionErrors(value, s, path, root));
    if (schema.enum && !schema.enum.some(v => v === value)) return [`${path}: expected one of ${schema.enum.map(v => JSON.stringify(v)).join(', ')}, got ${JSON.stringify(value)}`];
    if ('const' in schema && schema.const !== value) return [`${path}: expected ${JSON.stringify(schema.const)}, got ${JSON.stringify(value)}`];
    if (schema.pattern && typeof value === 'string' && !new RegExp(schema.pattern).test(value)) return [`${path}: expected string matching ${schema.pattern}`];
    const isObject = value !== null && typeof value === 'object' && !Array.isArray(value);
    if (schema.type && !(schema.type === 'object' ? isObject : schema.type === 'array' ? Array.isArray(value) : schema.type === 'null' ? value === null : typeof value === schema.type)) return [`${path}: expected ${schema.type}, got ${value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value}`];
    if (schema.type === 'number' && !Number.isFinite(value)) return [`${path}: expected a finite number`];
    if (typeof value === 'number' && schema.minimum !== undefined && value < schema.minimum) return [`${path}: expected at least ${schema.minimum}`];
    if (typeof value === 'number' && schema.maximum !== undefined && value > schema.maximum) return [`${path}: expected at most ${schema.maximum}`];
    if (typeof value === 'number' && schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum) return [`${path}: expected greater than ${schema.exclusiveMinimum}`];
    if (typeof value === 'string' && schema.minLength !== undefined && value.length < schema.minLength) return [`${path}: expected a nonempty string`];
    if (Array.isArray(value)) {
        const errors: string[] = [];
        if (schema.uniqueItems && new Set(value.map(v => JSON.stringify(v))).size !== value.length) errors.push(`${path}: items must be unique`);
        if (schema.minItems !== undefined && value.length < schema.minItems) errors.push(`${path}: expected at least ${schema.minItems} items`);
        if (schema.maxItems !== undefined && value.length > schema.maxItems) errors.push(`${path}: expected at most ${schema.maxItems} items`);
        value.forEach((v, i) => { const sub = schema.prefixItems?.[i] ?? schema.items; if (sub !== undefined) errors.push(...optionErrors(v, sub, `${path}[${i}]`, root)); });
        return errors;
    }
    if (isObject) {
        const object = value as Record<string, unknown>, errors: string[] = [];
        for (const key of schema.required ?? []) if (!Object.hasOwn(object, key)) errors.push(`${path}.${key}: required`);
        for (const [key, v] of Object.entries(object)) {
            const matching = Object.entries(schema.patternProperties ?? {}).filter(([pattern]) => new RegExp(pattern).test(key));
            if (matching.length) { for (const [, sub] of matching) errors.push(...optionErrors(v, sub, `${path}.${key}`, root)); continue; }
            const sub = Object.hasOwn(schema.properties ?? {}, key) ? schema.properties![key]! : schema.additionalProperties;
            if (sub === false) errors.push(...(Object.hasOwn(schema.properties ?? {}, key) ? optionErrors(v, false, `${path}.${key}`, root) : [`${path}.${key}: unknown option`]));
            else if (sub !== undefined) errors.push(...optionErrors(v, sub, `${path}.${key}`, root));
        }
        return errors;
    }
    return [];
}

const cache = new Map<string, OptionSchema>();
export function validatePackOptions(entry: PackEntry, options: unknown, path: string): void {
    if (!entry.optionSchema) return; // External/test catalogues may supply their own validation.
    const file = join(entry.dir, entry.optionSchema.file);
    let schema = cache.get(file);
    if (schema === undefined) {
        schema = JSON.parse(readFileSync(file, 'utf8')) as OptionSchema;
        cache.set(file, schema);
    }
    if (typeof schema !== 'object' || schema['x-packId'] !== entry.id || schema['x-packVersion'] !== entry.version || schema['x-schemaVersion'] !== entry.optionSchema.version) throw new Error(`bake: stale option schema for ${entry.id}; regenerate pack schemas`);
    const errors = optionErrors(options, schema, path);
    if (errors.length) throw new Error(`bake: invalid options for ${entry.id}\n${errors.map(e => `  ${e}`).join('\n')}`);
}


/** Manifest structure is independent of any selected pack factory. */
const MANIFEST_SCHEMA: OptionSchema = {
    type: 'object', required: ['name', 'screen', 'packs'], additionalProperties: false,
    properties: {
        name: { type: 'string', minLength: 1 },
        screen: {
            type: 'object', required: ['width', 'height', 'fit'], additionalProperties: false,
            properties: {
                width: { type: 'number', exclusiveMinimum: 0 }, height: { type: 'number', exclusiveMinimum: 0 },
                fit: { enum: ['letterbox', 'height', 'fill', 'fixed'] }, pixelArt: { type: 'boolean' },
                dprCap: { type: 'number', exclusiveMinimum: 0 }, background: { type: 'string' },
            },
        },
        seed: { type: 'number' }, step: { type: 'number', exclusiveMinimum: 0 },
        backgroundPolicy: { enum: ['continue', 'pause'] },
        inputGrace: { type: 'number', minimum: 0 }, atlas: { type: 'number', exclusiveMinimum: 0 },
        assets: { type: 'array', items: { type: 'string', minLength: 1 } },
        packs: { type: 'array', items: { type: 'object', required: ['id'], additionalProperties: false,
            properties: { id: { type: 'string', minLength: 1 }, version: { type: 'string', minLength: 1 }, options: { type: 'object' } } } },
    },
};

export function validateManifest(manifest: unknown): void {
    const errors = optionErrors(manifest, MANIFEST_SCHEMA, 'manifest');
    if (errors.length) throw new Error(`bake: invalid manifest\n${errors.map(e => `  ${e}`).join('\n')}`);
}
