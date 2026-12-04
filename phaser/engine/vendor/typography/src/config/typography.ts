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
import type { Font } from '../font.js';
import type { FontFaceRasterOf, FontFaceSelection } from '../font-face.js';
import type { BorrowedGlyphLayout, TypographyLayoutInspection, ParagraphLayoutSummary } from '../layout.js';
import type { FontSelection } from '../loaded-font.js';
import type { RasterFormatMetadata } from './raster-format.js';
import type { Constraints, ParagraphLayout, TextFlow, TextStyle } from '../text-properties.js';
import type { PortableResource } from './resources.js';
import type { CodecBuffer, CodecDescriptor, CodecIdFactory, CodecProgram } from './codec.js';
import type {
  BatchIdentity,
  ClipIdentity,
  InstanceIdentity,
  InstanceSpanIdentity,
  SemanticIdentity,
} from '../internal/typed-command-identity.js';

export type {
  BatchIdentity,
  ClipIdentity,
  InstanceIdentity,
  InstanceSpanIdentity,
  SemanticIdentity,
} from '../internal/typed-command-identity.js';

/** One lazily projected borrowed sequence. Values expire with their command buffer. */
export interface BorrowedCommandSequence<Value> extends Iterable<Value> {
  readonly length: number;
  at(index: number): Value | undefined;
}

/** Ordered display-list record kinds emitted by the built-in Codec projection. */
export type TypographyInstanceKind = 'glyph' | 'decoration' | 'inline-object' | 'clip' | 'codec';

/** Renderer binding vocabulary selected by one TypographyConfig. */
export interface TypographyBindingSet {
  readonly resource: object;
  readonly buffer: object;
  readonly program: object;
  readonly material: object;
  readonly transform: object;
  readonly batch: object;
  readonly instance: object;
  readonly instanceSpan: object;
  /** Adapter-authored material value accepted by root Text state. */
  readonly materialInput: unknown;
  /** Adapter-authored transform value accepted by root Text state. */
  readonly transformInput: unknown;
}

export type TypographyBufferDeclaration = Readonly<{ kind: 'codec'; value: CodecBuffer }> | Readonly<{ kind: 'placement' }>;

export interface TypographyBufferBindingInput<Program extends object> {
  readonly program: Program | undefined;
  readonly declaration: TypographyBufferDeclaration;
}

export interface TypographyInstanceSpanBindingInput<Resource extends object, Buffer extends object, Program extends object> {
  readonly identity: InstanceSpanIdentity;
  readonly kind: TypographyInstanceKind;
  readonly program: Program;
  readonly programVariant: number;
  readonly resource: Resource | undefined;
  readonly buffer: Buffer | undefined;
  readonly recordIndex: number;
  readonly recordCount: number;
  readonly logicalOrder: number;
  readonly clip: ClipIdentity | undefined;
  readonly semantic: SemanticIdentity | undefined;
  readonly inlineStart: number;
  readonly blockStart: number;
  readonly inlineExtent: number;
  readonly blockExtent: number;
}

export interface TypographyDrawBindingInput<
  Resource extends object,
  Buffer extends object,
  Program extends object,
  Material extends object,
> {
  readonly program: Program;
  readonly programVariant: number;
  readonly material: Material | undefined;
  readonly buffers: BorrowedCommandSequence<Buffer>;
  readonly resources: BorrowedCommandSequence<Resource>;
  readonly flags: number;
  readonly clip: ClipIdentity | undefined;
  readonly depthKey: number;
  readonly order: number;
}

export interface TypographyBatchBindingInput<
  Resource extends object,
  Buffer extends object,
  Program extends object,
  Material extends object,
  InstanceSpan extends object,
> extends TypographyDrawBindingInput<Resource, Buffer, Program, Material> {
  readonly identity: BatchIdentity;
  readonly instances: BorrowedCommandSequence<DisplayListInstanceSpan<InstanceSpan>>;
}

export interface TypographyRootInstanceBindingInput<
  Resource extends object,
  Buffer extends object,
  Program extends object,
  Material extends object,
  Transform extends object,
  InstanceSpan extends object,
> extends TypographyDrawBindingInput<Resource, Buffer, Program, Material> {
  readonly identity: InstanceIdentity;
  readonly transform: Transform | undefined;
  readonly instance: DisplayListInstanceSpan<InstanceSpan>;
}

/** Config-owned schema that binds trusted engine meanings to renderer payloads. */
export interface TypographySchema<Bindings extends TypographyBindingSet, Boundary> {
  program(boundary: Boundary, program: CodecProgram): Bindings['program'];
  buffer(boundary: Boundary, input: TypographyBufferBindingInput<Bindings['program']>): Bindings['buffer'];
  material(boundary: Boundary, material: Bindings['materialInput']): Bindings['material'];
  transform(boundary: Boundary, transform: Bindings['transformInput'], recordIndex: number): Bindings['transform'];
  batch(
    boundary: Boundary,
    input: TypographyBatchBindingInput<
      Bindings['resource'],
      Bindings['buffer'],
      Bindings['program'],
      Bindings['material'],
      Bindings['instanceSpan']
    >,
  ): Bindings['batch'];
  instance(
    boundary: Boundary,
    input: TypographyRootInstanceBindingInput<
      Bindings['resource'],
      Bindings['buffer'],
      Bindings['program'],
      Bindings['material'],
      Bindings['transform'],
      Bindings['instanceSpan']
    >,
  ): Bindings['instance'];
  instanceSpan(
    boundary: Boundary,
    input: TypographyInstanceSpanBindingInput<Bindings['resource'], Bindings['buffer'], Bindings['program']>,
  ): Bindings['instanceSpan'];
}

type DefinedGlyphBindings<
  Resource extends object,
  Buffer extends object,
  Program extends object,
  Material extends object,
  Transform extends object,
  Batch extends object,
  Instance extends object,
  InstanceSpan extends object,
  MaterialInput,
  TransformInput,
> = {
  readonly resource: Resource;
  readonly buffer: Buffer;
  readonly program: Program;
  readonly material: Material;
  readonly transform: Transform;
  readonly batch: Batch;
  readonly instance: Instance;
  readonly instanceSpan: InstanceSpan;
  readonly materialInput: MaterialInput;
  readonly transformInput: TransformInput;
};

/** Define one boundary schema while inferring its complete binding vocabulary from the callbacks. */
export function defineGlyphSchema<
  Resource extends object,
  Buffer extends object,
  Program extends object,
  Material extends object,
  Transform extends object,
  Batch extends object,
  Instance extends object,
  InstanceSpan extends object,
  MaterialInput = Material,
  TransformInput = Transform,
  Boundary = unknown,
>(
  schema: TypographySchema<
    DefinedGlyphBindings<
      Resource,
      Buffer,
      Program,
      Material,
      Transform,
      Batch,
      Instance,
      InstanceSpan,
      MaterialInput,
      TransformInput
    >,
    Boundary
  >,
): Readonly<typeof schema> {
  if (typeof schema !== 'object' || schema === null || Array.isArray(schema)) {
    throw new TypeError('Typography schema must be an object');
  }
  for (const key of ['program', 'buffer', 'material', 'transform', 'batch', 'instance', 'instanceSpan'] as const) {
    if (typeof schema[key] !== 'function') throw new TypeError(`Typography schema ${key} must be a function`);
  }
  return Object.freeze({ ...schema });
}

/** Codec selected by `TypographyConfig.encode`; codec-named values remain an internal ABI detail. */
export interface Codec {
  readonly descriptor: CodecDescriptor;
  /** Selects one descriptor capability set; omission selects the descriptor's first set. */
  readonly capabilitySet?: number;
  /** Releases encode-owned registrations after every root and font lease has stopped. */
  dispose?(): void;
}

export interface EncodeContext {
  /** Renderer integration identity used only for diagnostics. */
  readonly integration: string;
  /** Collision-checked identities supplied by the handle's engine state. */
  readonly ids: CodecIdFactory;
}

export interface ResourceLease<Value extends object> {
  readonly value: Value;
  readonly disposed: boolean;
  dispose(): void;
}

export interface ResolveContext<Previous extends object = object> {
  readonly format: string;
  readonly resourceKind: string;
  readonly resourceName: string;
  readonly payload: PortableResource;
  /** All singleton companions selected from the same compiled font, keyed by schema name. */
  readonly resources: ReadonlyMap<string, PortableResource>;
  readonly previous: Previous | undefined;
  readonly signal: AbortSignal;
}

export type ResourceUpdate<Resource extends object> =
  | Readonly<{ kind: 'acquire'; resource: Resource }>
  | Readonly<{ kind: 'update'; resource: Resource }>
  | Readonly<{ kind: 'retain'; resource: Resource }>;

export type BufferUpdate<Buffer extends object, Program extends object> = Readonly<{
  kind: 'ensure';
  buffer: Buffer;
  program: Program | undefined;
  scalarType: 'f32' | 'u32' | 'u16';
  vectorWidth: number;
  capacityRecords: number;
  byteLength: number;
}>;

export type BufferPatch<Buffer extends object> =
  | Readonly<{
      kind: 'allocate-or-resize';
      buffer: Buffer;
      destinationOffset: number;
      byteLength: number;
    }>
  | Readonly<{ kind: 'write'; buffer: Buffer; destinationOffset: number; payload: Uint8Array }>
  | Readonly<{
      kind: 'fill';
      buffer: Buffer;
      destinationOffset: number;
      byteLength: number;
      value: number;
    }>
  | Readonly<{
      kind: 'copy';
      source: Buffer;
      sourceOffset: number;
      destination: Buffer;
      destinationOffset: number;
      byteLength: number;
    }>
  | Readonly<{
      kind: 'retire';
      buffer: Buffer;
      destinationOffset: number;
      byteLength: number;
    }>;

export interface DisplayListInstanceSpan<InstanceSpan extends object> {
  readonly value: InstanceSpan;
  readonly kind: TypographyInstanceKind;
  readonly recordIndex: number;
  readonly recordCount: number;
  readonly logicalOrder: number;
}

export interface DisplayListBatch<Batch extends object, InstanceSpan extends object> {
  readonly kind: 'batch';
  readonly value: Batch;
  readonly instances: BorrowedCommandSequence<DisplayListInstanceSpan<InstanceSpan>>;
}

export interface DisplayListRootInstance<Instance extends object, Transform extends object> {
  readonly kind: 'instance';
  readonly value: Instance;
  readonly transform: Transform | undefined;
}

export type DisplayListChild<Bindings extends TypographyBindingSet> =
  | DisplayListBatch<Bindings['batch'], Bindings['instanceSpan']>
  | DisplayListRootInstance<Bindings['instance'], Bindings['transform']>;

export interface DisplayList<Bindings extends TypographyBindingSet> {
  readonly transforms: BorrowedCommandSequence<DisplayListTransform<Bindings['transform']>>;
  readonly children: BorrowedCommandSequence<DisplayListChild<Bindings>>;
}

export interface DisplayListTransform<Transform extends object> {
  readonly value: Transform;
  /** Physical transform-table record selected by the Codec. */
  readonly recordIndex: number;
}

export type DisplayListPhase<Bindings extends TypographyBindingSet> =
  | Readonly<{ kind: 'unchanged' }>
  | Readonly<{ kind: 'replace'; value: DisplayList<Bindings> }>;

export type Retirement<Resource extends object, Buffer extends object> =
  | Readonly<{ kind: 'resource'; resource: Resource }>
  | Readonly<{ kind: 'buffer'; buffer: Buffer }>
  | Readonly<{ kind: 'slot-range'; byteOffset: number; byteLength: number }>
  | Readonly<{ kind: 'output-bytes'; byteOffset: number; byteLength: number }>;

export interface DisplayListChanges<Bindings extends TypographyBindingSet> {
  readonly resources: BorrowedCommandSequence<ResourceUpdate<Bindings['resource']>>;
  readonly buffers: BorrowedCommandSequence<BufferUpdate<Bindings['buffer'], Bindings['program']>>;
  readonly patches: BorrowedCommandSequence<BufferPatch<Bindings['buffer']>>;
  readonly retirements: BorrowedCommandSequence<Retirement<Bindings['resource'], Bindings['buffer']>>;
}

/** One phase-structured retained display-list update; references are typed bindings — numeric engine IDs and the wire representation stay private. */
export interface CommandBufferView<Bindings extends TypographyBindingSet> {
  readonly delivery: 'borrowed-command-buffer';
  readonly engineRevision: number;
  /** Monotonic revision of this root's Codec-produced command state. */
  readonly revision: number;
  readonly publicationGeneration: number;
  readonly checkpoint: boolean;
  readonly updates: DisplayListChanges<Bindings>;
  readonly displayList: DisplayListPhase<Bindings>;
}

export interface PreparedRendererCommit<Result> {
  readonly result: Result;
  commit(): void;
  discard(): void;
}

export interface TransformUpdate<Transform extends object> {
  readonly transform: Transform;
}

/** Adapter-side decoder: stages retained host objects; it does not submit a host render pass. */
export interface TypographyRenderer<Bindings extends TypographyBindingSet, Result> {
  decode(view: CommandBufferView<Bindings>): PreparedRendererCommit<Result>;
  syncTransforms(updates: readonly TransformUpdate<Bindings['transform']>[]): void;
  dispose(): void;
}

export interface RendererContext<
  Bindings extends TypographyBindingSet,
  Result = unknown,
  CodecValue extends Codec = Codec,
  Boundary = unknown,
> {
  /** Adapter-owned publication boundary captured by this root's renderer. */
  readonly boundary: Boundary;
  readonly signal: AbortSignal;
  readonly codec: CodecValue;
  /** Built-in renderer selected by an adapter before a config wrapper is applied. */
  readonly defaultRenderer?: TypographyRenderer<Bindings, Result>;
}

/** Renderer-defined publication root selected through one configured handle. */
export interface TypographyRoot {
  /** Stable customization label. `undefined` denotes the handle's anonymous root. */
  readonly name: string | undefined;
  /** Owning configured handle. The anonymous root returns the handle itself. */
  readonly handle: TypographyHandle;
  readonly disposed: boolean;
  dispose(): void;
}

/** Terminal named root selected from a configured handle. */
export type TypographyNamedRoot<Root extends TypographyRoot> = Root & {
  readonly name: string;
  readonly handle: TypographyHandle<Root>;
};

/** Root-owned lifecycle of one named adapter handle and its idempotent publication roots. */
export type TypographyHandle<Root extends TypographyRoot = TypographyRoot> = ((name: string) => TypographyNamedRoot<Root>) &
  Root & {
    /** Returns the idempotent named root. The handle itself fronts its anonymous default root. */
    readonly name: undefined;
    /** The anonymous root is already the handle, so ownership is reflexive here. */
    readonly handle: TypographyHandle<Root>;
    readonly disposed: boolean;
    dispose(): void;
  };

/** One adapter-authored formatted span before core interns its renderer identities. */
export interface TypographyTextSpan<Format extends RasterFormatMetadata, MaterialInput> {
  readonly start: number;
  readonly end: number;
  readonly font?: FontSelection<Format>;
  readonly material?: MaterialInput;
  readonly style?: TextStyle;
}

/** Adapter-authored formatted content accepted by a root Text controller. */
export interface TypographyFormattedText<Format extends RasterFormatMetadata, MaterialInput> {
  readonly text: string;
  readonly spans: readonly TypographyTextSpan<Format, MaterialInput>[];
}

/** Complete desired Text state; adapters own partial-update and inheritance semantics above it. */
export interface TypographyTextState<Format extends RasterFormatMetadata, MaterialInput, TransformInput> {
  readonly font: FontSelection<Format>;
  readonly text: string | TypographyFormattedText<Format, MaterialInput>;
  readonly transform: TransformInput;
  readonly material?: MaterialInput;
  readonly order?: number;
  readonly rasterPixelRatio?: number;
  readonly style?: TextStyle;
  readonly layout?: ParagraphLayout;
  readonly constraints?: Constraints;
  /** Paragraph-local 2D flow regions and exclusions. */
  readonly flow?: TextFlow;
}

/** Narrow integration controller held privately by an adapter's Text object. */
export interface TypographyTextController<Format extends RasterFormatMetadata, MaterialInput, TransformInput> {
  readonly disposed: boolean;
  update(state: TypographyTextState<Format, MaterialInput, TransformInput>): void;
  /** Changes only this paragraph's root slot and scoped rank; shaping, layout, and measurement remain reusable. */
  updateParagraphOrder(order: number, scope: object | undefined, rank: number): void;
  measure(): ParagraphLayoutSummary;
  /** Returns aggregate metrics after positioning glyphs so ink bounds are authoritative. */
  measureInk(): ParagraphLayoutSummary;
  inspect(): TypographyLayoutInspection;
  /** Reads indexed glyph data through a callback-scoped view; repeated unchanged reads may retain one private canonical snapshot. */
  withGlyphs<Result>(read: (glyphs: BorrowedGlyphLayout) => Result): Result;
  dispose(): void;
}

/** Optional semantic products for the next `shape()` publication. */
export interface TypographyShapeOptions {
  readonly semanticViews?: 'none' | 'measurement' | 'layout-inspection' | 'all';
}

/** Core-owned shaping/publication services scoped to exactly one anonymous or named root. */
export interface TypographyRootServices<Bindings extends TypographyBindingSet, RendererResult, Boundary = unknown> {
  createText<Format extends RasterFormatMetadata>(
    state: TypographyTextState<Format, Bindings['materialInput'], Bindings['transformInput']>,
  ): TypographyTextController<Format, Bindings['materialInput'], Bindings['transformInput']>;
  /** Schedules root-owned semantic or presentation state for the next top-level `typography.shape()`. */
  invalidate(): void;
  syncTransforms(): void;
  copy<Format extends RasterFormatMetadata>(
    text: TypographyTextController<Format, Bindings['materialInput'], Bindings['transformInput']>,
    request: TypographyCopyRequest,
    destination: TypographyCopyDestination<Bindings, RendererResult, Boundary>,
  ): TypographyCopy<RendererResult>;
}

/** Renderer-neutral lifecycle hooks surrounding one root's contribution to `typography.shape()`. */
export interface TypographyRootShapeHooks<RendererResult> {
  /** Reconciles retained adapter state. Returning false defers this root until its next invalidation. */
  prepare?(): TypographyShapeOptions | false | undefined;
  /** Runs after the renderer accepted this root and the borrowed command buffer expired. */
  accepted?(result: RendererResult): void;
  /** Runs after this root failed without changing its last accepted renderer state. */
  rejected?(error: unknown): void;
}

export type TypographyCopyRequest =
  | Readonly<{ kind: 'glyphs'; stableIds: ArrayLike<number> }>
  | Readonly<{ kind: 'decorations' }>;

export interface TypographyCopyDestination<Bindings extends TypographyBindingSet, RendererResult, Boundary> {
  readonly boundary: Boundary;
  readonly renderer: TypographyRenderer<Bindings, RendererResult>;
}

/** Retained destination produced by copying one committed Text subset. */
export interface TypographyCopy<RendererResult> {
  readonly result: RendererResult;
  syncTransforms(): void;
  dispose(): void;
}

/** Fixed safety and capacity limits for one configured root's command publication. */
export interface TypographyCommandLimits {
  readonly maxParagraphs: number;
  readonly maxClusters: number;
  readonly maxLines: number;
  readonly maxRegions: number;
  readonly maxExclusions: number;
  readonly maxInlineObjects: number;
  readonly maxSlotsPerBand: number;
  readonly maxOutputBytes: number;
}

/** Initial capacities for one configured root's command publication. */
export interface TypographyCommandCapacity {
  readonly limits: TypographyCommandLimits;
  readonly requestBytes: number;
  readonly resultBytes: number;
  readonly textUnits: number;
}

/** Adapter-provided host boundary used to finish one core-owned publication root. */
export interface TypographyRootCreateOptions<Bindings extends TypographyBindingSet, RendererResult, Boundary> {
  readonly boundary: Boundary;
  readonly defaultRenderer?: TypographyRenderer<Bindings, RendererResult>;
  readonly shape?: TypographyRootShapeHooks<RendererResult>;
  readonly dispose?: () => void;
}

/** Exact immutable config surface visible while one adapter root is constructed. */
export type SelectedGlyphConfig<
  Bindings extends TypographyBindingSet,
  RendererResult,
  Boundary,
  CodecValue extends Codec,
  FontFormats extends object = object,
> = {
  readonly schema: TypographySchema<Bindings, Boundary>;
  readonly fonts?: TypographyFontConfigValue<FontFormats>;
  readonly commands?: Partial<TypographyCommandCapacity>;
  encode(context: EncodeContext): CodecValue;
  resolve(context: ResolveContext<Bindings['resource']>): ResourceLease<Bindings['resource']>;
  renderer(
    context: RendererContext<Bindings, RendererResult, CodecValue, Boundary>,
  ): TypographyRenderer<Bindings, RendererResult>;
};

/** Two-phase root construction breaks the services/root/boundary cycle without exposing internals. */
export interface TypographyRootRecipeContext<
  Bindings extends TypographyBindingSet,
  RendererResult,
  Boundary,
  CodecValue extends Codec = Codec,
> {
  readonly name: string | undefined;
  readonly codec: CodecValue;
  readonly config: SelectedGlyphConfig<Bindings, RendererResult, Boundary, CodecValue>;
  readonly fonts: TypographyHandleFonts | undefined;
  readonly services: TypographyRootServices<Bindings, RendererResult, Boundary>;
  create<Extension extends object>(
    extension: Extension,
    options: TypographyRootCreateOptions<Bindings, RendererResult, Boundary>,
  ): Extension & TypographyRoot;
}

/** Config recipe for the anonymous root and every idempotent named root. */
export interface TypographyRootRecipe<
  Root extends TypographyRoot,
  Bindings extends TypographyBindingSet,
  RendererResult,
  Boundary,
  CodecValue extends Codec = Codec,
> {
  create(context: TypographyRootRecipeContext<Bindings, RendererResult, Boundary, CodecValue>): Root;
}

/** Runtime-owned FontFace state made available to one configured renderer handle. */
export interface TypographyHandleFonts {
  isLoaded<const Selection extends FontFaceSelection>(selection: Selection): boolean;
  load<const Selection extends FontFaceSelection>(selection: Selection): Promise<Selection>;
  acquire<const Selection extends FontFaceSelection>(selection: Selection): Font<FontFaceRasterOf<Selection>>;
  /** Borrow the store-owned immutable source. Callers must not dispose this value. */
  peek<const Selection extends FontFaceSelection>(selection: Selection): Font<FontFaceRasterOf<Selection>>;
}

type TypographyFontFormats<Formats extends object> = Readonly<{
  [Key in keyof Formats]: Formats[Key] extends RasterFormatMetadata ? Formats[Key] : never;
}>;

/** Handle-relative format keys used to resolve FontFace format declarations. */
type TypographyFontFormatKey<Formats extends object> = [keyof Formats] extends [never]
  ? string
  : Extract<keyof Formats, string>;
export interface TypographyFontConfig<Formats extends object> {
  readonly default: TypographyFontFormatKey<Formats>;
  readonly formats: TypographyFontFormats<Formats>;
}

interface TypographyFontConfigValue<Formats extends object> {
  readonly default: string;
  readonly formats: TypographyFontFormats<Formats>;
}

interface TypographyConfigContract<
  Root extends TypographyRoot,
  Bindings extends TypographyBindingSet,
  RendererResult,
  FontFormats extends object = object,
  Boundary = unknown,
  CodecValue extends Codec = Codec,
> {
  readonly schema: TypographySchema<Bindings, Boundary>;
  readonly fonts?: TypographyFontConfig<FontFormats>;
  readonly commands?: Partial<TypographyCommandCapacity>;
  readonly root: TypographyRootRecipe<Root, Bindings, RendererResult, Boundary, CodecValue>;
  encode(context: EncodeContext): CodecValue;
  resolve(context: ResolveContext<Bindings['resource']>): ResourceLease<Bindings['resource']>;
  renderer(
    context: RendererContext<Bindings, RendererResult, CodecValue, Boundary>,
  ): TypographyRenderer<Bindings, RendererResult>;
}

export type TypographyConfig<
  Root extends TypographyRoot,
  Bindings extends TypographyBindingSet,
  RendererResult,
  FontFormats extends object = object,
  Boundary = unknown,
  CodecValue extends Codec = Codec,
> = TypographyConfigContract<Root, Bindings, RendererResult, FontFormats, Boundary, CodecValue>;

export type TypographyConfigHandle<Config> = Config extends {
  readonly root: { create(...args: never[]): infer Root extends TypographyRoot };
}
  ? TypographyHandle<Root>
  : never;

/** Complete renderer binding vocabulary projected from one inferred TypographyConfig declaration. */
export type TypographyConfigBindings<Config> = Config extends {
  readonly schema: TypographySchema<infer Bindings, infer _Boundary>;
}
  ? Bindings
  : never;

/** Nameable config contract derived from a schema for isolated declaration boundaries. */
export type TypographyConfigFor<
  Schema extends object,
  Root extends TypographyRoot,
  RendererResult,
  CodecValue extends Codec = Codec,
  FontFormats extends object = object,
> =
  Schema extends TypographySchema<infer Bindings, infer Boundary>
    ? TypographyConfig<Root, Bindings, RendererResult, FontFormats, Boundary, CodecValue>
    : never;

export function defineTypographyConfig<
  Root extends TypographyRoot,
  Bindings extends TypographyBindingSet,
  RendererResult,
  FontFormats extends object,
  Boundary,
  CodecValue extends Codec,
>(
  config: TypographyConfigContract<Root, Bindings, RendererResult, FontFormats, Boundary, CodecValue>,
): TypographyConfig<Root, Bindings, RendererResult, FontFormats, Boundary, CodecValue> {
  return config;
}

/** Creates an idempotent, exactly-once resource lease. */
export function resourceLease<Value extends object>(value: Value, release: () => void): ResourceLease<Value> {
  if ((typeof value !== 'object' && typeof value !== 'function') || value === null) {
    throw new TypeError('Typography resource lease value must be an object');
  }
  if (typeof release !== 'function') throw new TypeError('Typography resource lease release must be a function');
  let disposed = false;
  return Object.freeze({
    value,
    get disposed(): boolean {
      return disposed;
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      release();
    },
  });
}
