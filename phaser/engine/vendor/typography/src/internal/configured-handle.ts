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
import {
  createGlyphHandleState,
  registerGlyphShapeParticipant,
  type TypographyEngine,
  type TypographyShapeRegistration,
} from '../typography-engine.js';
import { createFontStack, immutableFontSelectionFonts, type FontSelection } from '../loaded-font.js';
import type { RasterFormatMetadata } from '../config/raster-format.js';
import {
  TypographyHandleState,
  type HandleMaterialBinding,
  type CodecRegistration,
  type HandleTransformBinding,
} from './handle-state.js';
import { createGlyphPlanTarget, type TypographyPlanTarget } from './typography-plan-target.js';
import type {
  TypographyBindingSet,
  Codec,
  TypographyCommandLimits,
  TypographyConfig,
  TypographyCopy,
  TypographyCopyDestination,
  TypographyCopyRequest,
  TypographyFormattedText,
  TypographyHandle,
  TypographyHandleFonts,
  TypographyRoot,
  TypographyRootCreateOptions,
  TypographyRootServices,
  TypographyRenderer,
  TypographySchema,
  RendererContext,
  ResolveContext,
  ResourceLease,
  TypographyTextController,
  TypographyTextState,
} from '../config/typography.js';
import type { HandleFontStackBinding } from './handle-state.js';
import type {
  RenderPlanner,
  RetainedFormattedText,
  RetainedText,
  RetainedTextFlowInput,
  RetainedTextOptions,
  RetainedTextUpdate,
  StagedRenderPlanner,
} from './render-planner.js';
import { observeRenderPlannerDirty, stageRenderPlanner } from './render-planner.js';
import { reuseOrCreateTextPropertySnapshot } from '../config/text-property.js';
import type { BorrowedGlyphLayout } from '../layout.js';
import { normalizeTextFlow, type TextFlow, type TextFlowBounds, type TextFlowShape } from '../text-properties.js';

const DEFAULT_LIMITS: TypographyCommandLimits = Object.freeze({
  maxParagraphs: 4_096,
  maxClusters: 65_536,
  maxLines: 65_536,
  maxRegions: 65_536,
  maxExclusions: 65_536,
  maxInlineObjects: 65_536,
  maxSlotsPerBand: 32,
  maxOutputBytes: 64 * 1024 * 1024,
});

export interface ConfiguredGlyphHandleInput {
  readonly name: string;
  readonly engine: TypographyEngine;
  readonly fonts: TypographyHandleFonts | undefined;
  readonly released: (handle: TypographyHandle) => void;
}

/** Package-private constructor used by the root Typography runtime. */
export function createConfiguredTypographyHandle<
  Root extends TypographyRoot,
  Bindings extends TypographyBindingSet,
  RendererResult,
  FontFormats extends object,
  Boundary,
  CodecValue extends Codec,
>(
  input: ConfiguredGlyphHandleInput,
  config: TypographyConfig<Root, Bindings, RendererResult, FontFormats, Boundary, CodecValue>,
): TypographyHandle<Root> {
  return new ConfiguredHandleDomain<Root, Bindings, RendererResult, FontFormats, Boundary, CodecValue>(input, config)
    .handle;
}

class ConfiguredHandleDomain<
  Root extends TypographyRoot,
  Bindings extends TypographyBindingSet,
  RendererResult,
  FontFormats extends object,
  Boundary,
  CodecValue extends Codec,
> {
  readonly handle: TypographyHandle<Root>;
  readonly #input: ConfiguredGlyphHandleInput;
  readonly #config: TypographyConfig<Root, Bindings, RendererResult, FontFormats, Boundary, CodecValue>;
  readonly #handleState: TypographyHandleState;
  readonly #codecRegistration;
  readonly #codec: CodecValue;
  readonly #roots = new Map<string | undefined, Root>();
  #copyLeases = 0;
  #infrastructureDisposed = false;
  #disposed = false;

  constructor(
    input: ConfiguredGlyphHandleInput,
    config: TypographyConfig<Root, Bindings, RendererResult, FontFormats, Boundary, CodecValue>,
  ) {
    this.#input = input;
    this.#config = config;
    this.#handleState = createGlyphHandleState(input.engine, { integration: input.name });
    let codec: CodecValue | undefined;
    try {
      this.#codecRegistration = this.#handleState.installCodec((ids) => {
        const encoded = config.encode({ integration: input.name, ids });
        codec = encoded;
        return encoded.descriptor;
      });
    } catch (error) {
      this.#handleState.dispose();
      throw error;
    }
    if (codec === undefined) {
      this.#codecRegistration.dispose();
      this.#handleState.dispose();
      throw new Error('TypographyConfig.encode() did not produce a Codec');
    }
    this.#codec = codec;
    let anonymous: Root;
    try {
      anonymous = this.#root(undefined);
    } catch (error) {
      try {
        this.#codecRegistration.dispose();
      } catch {
        // Preserve the root-construction failure.
      }
      try {
        this.#codec.dispose?.();
      } catch {
        // Preserve the root-construction failure.
      }
      try {
        this.#handleState.dispose();
      } catch {
        // Preserve the root-construction failure.
      }
      throw error;
    }
    this.handle = this.#createHandleProxy(anonymous);
  }

  #root(name: string | undefined): Root {
    this.#assertActive();
    const existing = this.#roots.get(name);
    if (existing !== undefined) return existing;
    const services = new ConfiguredRootServices<Bindings, RendererResult, Boundary, CodecValue>(
      this.#input.engine,
      this.#handleState,
      this.#codecRegistration,
      this.#codec,
      this.#config,
      () => this.#retainCopy(),
    );
    let created: TypographyRoot | undefined;
    let finalized = false;
    const context = Object.freeze({
      name,
      codec: this.#codec,
      config: this.#config,
      fonts: this.#input.fonts,
      services,
      create: <Extension extends object>(
        extension: Extension,
        options: TypographyRootCreateOptions<Bindings, RendererResult, Boundary>,
      ): Extension & TypographyRoot => {
        if (finalized) throw new Error('Typography root recipe may call context.create() only once');
        finalized = true;
        services.activate(options);
        const root = this.#createRootProxy(name, extension, services, options.dispose);
        created = root;
        return root;
      },
    });
    try {
      const selected = this.#config.root.create(context);
      if (!finalized || selected !== created || selected.name !== name || typeof selected.dispose !== 'function') {
        throw new TypeError('TypographyConfig.root.create() must return context.create(...)');
      }
      this.#roots.set(name, selected);
      return selected;
    } catch (error) {
      try {
        created?.dispose();
      } catch {
        // Preserve the root recipe failure.
      }
      services.dispose();
      throw error;
    }
  }

  #createRootProxy<Extension extends object>(
    name: string | undefined,
    extension: Extension,
    services: ConfiguredRootServices<Bindings, RendererResult, Boundary, CodecValue>,
    disposeHost: (() => void) | undefined,
  ): Extension & TypographyRoot {
    let disposed = false;
    const bound = new Map<PropertyKey, Function>();
    const dispose = (): void => {
      if (disposed) return;
      disposed = true;
      this.#roots.delete(name);
      let failure: unknown;
      try {
        services.dispose();
      } catch (error) {
        failure = error;
      }
      try {
        disposeHost?.();
      } catch (error) {
        failure ??= error;
      }
      if (failure !== undefined) throw failure;
    };
    return new Proxy(extension, {
      has: (target, property) =>
        property === 'name' ||
        property === 'handle' ||
        property === 'disposed' ||
        property === 'dispose' ||
        Reflect.has(target, property),
      get: (target, property) => {
        if (property === 'name') return name;
        if (property === 'handle') return this.handle;
        if (property === 'disposed') return disposed;
        if (property === 'dispose') return dispose;
        const value = Reflect.get(target, property, target);
        if (typeof value !== 'function') return value;
        let method = bound.get(property);
        if (method === undefined) {
          const next = value.bind(target);
          bound.set(property, next);
          method = next;
        }
        return method;
      },
      set: (target, property, value) => {
        if (property === 'name' || property === 'handle' || property === 'disposed' || property === 'dispose') {
          return false;
        }
        return Reflect.set(target, property, value, target);
      },
    }) as Extension & TypographyRoot;
  }

  #createHandleProxy(anonymous: Root): TypographyHandle<Root> {
    const select = (name: string): Root => {
      if (typeof name !== 'string' || name.trim().length === 0) {
        throw new TypeError('Typography named-root selection requires a nonempty string');
      }
      return this.#root(name);
    };
    const bound = new Map<PropertyKey, Function>();
    const dispose = (): void => this.#dispose();
    return new Proxy(select, {
      has: (_target, property) =>
        property === 'name' ||
        property === 'handle' ||
        property === 'disposed' ||
        property === 'dispose' ||
        Reflect.has(anonymous, property),
      get: (_target, property) => {
        if (property === 'name') return undefined;
        if (property === 'handle') return this.handle;
        if (property === 'disposed') return this.#disposed;
        if (property === 'dispose') return dispose;
        const value = Reflect.get(anonymous, property, anonymous);
        if (typeof value !== 'function') return value;
        let method = bound.get(property);
        if (method === undefined) {
          const next = value.bind(anonymous);
          bound.set(property, next);
          method = next;
        }
        return method;
      },
      set: (_target, property, value) => {
        if (property === 'name' || property === 'handle' || property === 'disposed' || property === 'dispose') {
          return false;
        }
        return Reflect.set(anonymous, property, value, anonymous);
      },
    }) as TypographyHandle<Root>;
  }

  #dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    let failure: unknown;
    for (const root of [...this.#roots.values()]) {
      try {
        root.dispose();
      } catch (error) {
        failure ??= error;
      }
    }
    this.#roots.clear();
    try {
      this.#input.released(this.handle);
    } catch (error) {
      failure ??= error;
    }
    if (this.#copyLeases === 0) {
      try {
        this.#disposeInfrastructure();
      } catch (error) {
        failure ??= error;
      }
    }
    if (failure !== undefined) throw failure;
  }

  #retainCopy(): () => void {
    this.#assertActive();
    this.#copyLeases += 1;
    let released = false;
    return (): void => {
      if (released) return;
      released = true;
      if (this.#copyLeases <= 0) throw new Error('Typography handle copy lease underflow');
      this.#copyLeases -= 1;
      if (this.#disposed && this.#copyLeases === 0) this.#disposeInfrastructure();
    };
  }

  #disposeInfrastructure(): void {
    if (this.#infrastructureDisposed) return;
    this.#infrastructureDisposed = true;
    let failure: unknown;
    try {
      this.#codecRegistration.dispose();
    } catch (error) {
      failure = error;
    }
    try {
      this.#codec.dispose?.();
    } catch (error) {
      failure ??= error;
    }
    try {
      this.#handleState.dispose();
    } catch (error) {
      failure ??= error;
    }
    if (failure !== undefined) throw failure;
  }

  #assertActive(): void {
    if (this.#disposed) throw new Error(`Typography handle ${JSON.stringify(this.#input.name)} has been disposed`);
  }
}

interface RootRuntimeConfig<Bindings extends TypographyBindingSet, RendererResult, Boundary, CodecValue extends Codec> {
  readonly schema: TypographySchema<Bindings, Boundary>;
  readonly commands?: Partial<import('../config/typography.js').TypographyCommandCapacity>;
  resolve(context: ResolveContext<Bindings['resource']>): ResourceLease<Bindings['resource']>;
  renderer(
    context: RendererContext<Bindings, RendererResult, CodecValue, Boundary>,
  ): TypographyRenderer<Bindings, RendererResult>;
}

class ConfiguredRootServices<
  Bindings extends TypographyBindingSet,
  RendererResult,
  Boundary,
  CodecValue extends Codec,
> implements TypographyRootServices<Bindings, RendererResult, Boundary> {
  readonly #engine: TypographyEngine;
  readonly #handleState: TypographyHandleState;
  readonly #codecRegistration: CodecRegistration;
  readonly #codec: CodecValue;
  readonly #config: RootRuntimeConfig<Bindings, RendererResult, Boundary, CodecValue>;
  readonly #retainCopy: () => () => void;
  readonly #singleFontStackBindings = new WeakMap<Font<RasterFormatMetadata>, () => HandleFontStackBinding>();
  readonly #materials = new WeakMap<HandleMaterialBinding, Bindings['materialInput']>();
  readonly #materialBindings = new Map<
    Bindings['materialInput'],
    { readonly canonical: HandleMaterialBinding; references: number }
  >();
  readonly #transforms = new WeakMap<HandleTransformBinding, Bindings['transformInput']>();
  readonly #transformBindings = new Map<
    Bindings['transformInput'],
    { readonly canonical: HandleTransformBinding; references: number }
  >();
  readonly #paragraphOrderScopes = new WeakMap<object, number>();
  #nextParagraphOrderScope = 1;
  #planner: RenderPlanner | undefined;
  #target: TypographyPlanTarget<Bindings, RendererResult> | undefined;
  #shapeRegistration: TypographyShapeRegistration | undefined;
  #stopObservingDirty: (() => void) | undefined;
  #shapeHooks: TypographyRootCreateOptions<Bindings, RendererResult, Boundary>['shape'];
  #forceShape = false;
  #disposed = false;

  constructor(
    engine: TypographyEngine,
    handleState: TypographyHandleState,
    codecRegistration: CodecRegistration,
    codec: CodecValue,
    config: RootRuntimeConfig<Bindings, RendererResult, Boundary, CodecValue>,
    retainCopy: () => () => void,
  ) {
    this.#engine = engine;
    this.#handleState = handleState;
    this.#codecRegistration = codecRegistration;
    this.#codec = codec;
    this.#config = config;
    this.#retainCopy = retainCopy;
  }

  activate(options: TypographyRootCreateOptions<Bindings, RendererResult, Boundary>): void {
    if (this.#planner !== undefined) throw new Error('Typography root services are already active');
    const target = createGlyphPlanTarget({
      config: this.#config,
      codec: this.#codec,
      boundary: options.boundary,
      ...(options.defaultRenderer === undefined ? {} : { defaultRenderer: options.defaultRenderer }),
      materialInput: (binding) => this.#requiredMaterial(binding),
      transformInput: (binding) => this.#requiredTransform(binding),
    });
    let planner: RenderPlanner | undefined;
    let registration: TypographyShapeRegistration | undefined;
    let stopObservingDirty: (() => void) | undefined;
    try {
      const commands = this.#config.commands;
      const capabilitySetIndex = this.#codec.capabilitySet ?? 0;
      planner = this.#handleState.createRootPlanner({
        codec: this.#codecRegistration,
        capabilitySetIndex,
        target: () => target,
        limits: commands?.limits ?? DEFAULT_LIMITS,
        requestCapacity: commands?.requestBytes ?? 64 * 1024,
        resultCapacity: commands?.resultBytes ?? 256 * 1024,
        textCapacity: commands?.textUnits ?? 64,
      });
      registration = registerGlyphShapeParticipant(this.#engine, {
        stage: () => this.#stageShape(),
        accepted: () => this.#acceptShape(),
        rejected: (error) => this.#rejectShape(error),
      });
      const activeRegistration = registration;
      stopObservingDirty = observeRenderPlannerDirty(planner, () => activeRegistration.invalidate());
      this.#planner = planner;
      this.#target = target;
      this.#shapeHooks = options.shape;
      this.#shapeRegistration = registration;
      this.#stopObservingDirty = stopObservingDirty;
    } catch (error) {
      try {
        stopObservingDirty?.();
      } catch {
        // Preserve the activation failure.
      }
      try {
        registration?.dispose();
      } catch {
        // Preserve the activation failure.
      }
      try {
        if (planner === undefined) target.dispose();
        else planner.dispose();
      } catch {
        // Preserve the activation failure.
      }
      throw error;
    }
  }

  createText<Format extends RasterFormatMetadata>(
    state: TypographyTextState<Format, Bindings['materialInput'], Bindings['transformInput']>,
  ): TypographyTextController<Format, Bindings['materialInput'], Bindings['transformInput']> {
    const planner = this.#requiredPlanner();
    return new ConfiguredTextController(planner, this, state);
  }

  invalidate(): void {
    this.#requiredPlanner();
    this.#forceShape = true;
    this.#shapeRegistration!.invalidate();
  }

  syncTransforms(): void {
    this.#requiredPlanner();
    this.#target!.syncTransforms();
  }

  copy<Format extends RasterFormatMetadata>(
    text: TypographyTextController<Format, Bindings['materialInput'], Bindings['transformInput']>,
    request: TypographyCopyRequest,
    destination: TypographyCopyDestination<Bindings, RendererResult, Boundary>,
  ): TypographyCopy<RendererResult> {
    this.#requiredPlanner();
    if (!(text instanceof ConfiguredTextController) || !text.belongsTo(this)) {
      throw new TypeError('Typography copy source must be a live Text controller from this root');
    }
    const releaseCopy = this.#retainCopy();
    let target: TypographyPlanTarget<Bindings, RendererResult>;
    try {
      target = createGlyphPlanTarget({
        config: this.#config,
        codec: this.#codec,
        boundary: destination.boundary,
        defaultRenderer: destination.renderer,
        materialInput: (binding) => this.#requiredMaterial(binding),
        transformInput: (binding) => this.#requiredTransform(binding),
      });
    } catch (error) {
      releaseCopy();
      throw error;
    }
    let accepted;
    try {
      accepted = request.kind === 'glyphs' ? text.copyGlyphs(request.stableIds, target) : text.copyDecorations(target);
    } catch (error) {
      try {
        target.dispose();
      } finally {
        releaseCopy();
      }
      throw error;
    }
    if (!accepted.accepted) {
      try {
        target.dispose();
      } finally {
        releaseCopy();
      }
      throw accepted.error;
    }
    let disposed = false;
    return Object.freeze({
      result: target.lastResult,
      syncTransforms: () => target.syncTransforms(),
      dispose: () => {
        if (disposed) return;
        disposed = true;
        try {
          target.dispose();
        } finally {
          releaseCopy();
        }
      },
    });
  }

  bind<Format extends RasterFormatMetadata>(
    state: TypographyTextState<Format, Bindings['materialInput'], Bindings['transformInput']>,
  ): BoundTextState {
    const leases: Array<{ dispose(): void }> = [];
    try {
      const font = this.#bindFontSelection(state.font);
      leases.push(font);
      const transform = this.#bindTransform(state.transform, leases);
      const material = state.material === undefined ? undefined : this.#bindMaterial(state.material, leases);
      const text = typeof state.text === 'string' ? state.text : this.#bindFormattedText(state.text, leases);
      const flow = state.flow === undefined ? undefined : bindTextFlow(state.flow, transform);
      return {
        options: Object.freeze({
          font,
          text,
          transform,
          ...(material === undefined ? {} : { material }),
          ...(state.order === undefined ? {} : { order: state.order }),
          ...(state.rasterPixelRatio === undefined ? {} : { rasterPixelRatio: state.rasterPixelRatio }),
          ...(state.style === undefined ? {} : { style: state.style }),
          ...(state.layout === undefined ? {} : { layout: state.layout }),
          ...(state.constraints === undefined ? {} : { constraints: state.constraints }),
          ...(flow === undefined ? {} : { flow }),
        }),
        leases,
      };
    } catch (error) {
      for (const lease of leases.reverse()) lease.dispose();
      throw error;
    }
  }

  bindParagraphOrderScope(scopeObject: object | undefined): number {
    if (scopeObject === undefined) return 0;
    if (typeof scopeObject !== 'object' || scopeObject === null) {
      throw new TypeError('paragraph order scope must be an object');
    }
    let scope = this.#paragraphOrderScopes.get(scopeObject);
    if (scope === undefined) {
      if (this.#nextParagraphOrderScope > 0xffff_ffff) {
        throw new RangeError('paragraph order scopes are exhausted');
      }
      scope = this.#nextParagraphOrderScope;
      this.#nextParagraphOrderScope += 1;
      this.#paragraphOrderScopes.set(scopeObject, scope);
    }
    return scope;
  }

  assertTextCall(): void {
    this.#requiredPlanner();
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    this.#stopObservingDirty?.();
    this.#stopObservingDirty = undefined;
    this.#shapeRegistration?.dispose();
    this.#shapeRegistration = undefined;
    this.#shapeHooks = undefined;
    this.#planner?.dispose();
    this.#planner = undefined;
    this.#target = undefined;
    for (const binding of this.#materialBindings.values()) binding.canonical.dispose();
    this.#materialBindings.clear();
    for (const binding of this.#transformBindings.values()) binding.canonical.dispose();
    this.#transformBindings.clear();
  }

  #bindFormattedText<Format extends RasterFormatMetadata>(
    input: TypographyFormattedText<Format, Bindings['materialInput']>,
    leases: Array<{ dispose(): void }>,
  ): RetainedFormattedText {
    return Object.freeze({
      text: input.text,
      spans: Object.freeze(
        input.spans.map((span) => {
          const font = span.font === undefined ? undefined : this.#bindFontSelection(span.font);
          if (font !== undefined) leases.push(font);
          const material = span.material === undefined ? undefined : this.#bindMaterial(span.material, leases);
          return Object.freeze({
            start: span.start,
            end: span.end,
            ...(font === undefined ? {} : { font }),
            ...(material === undefined ? {} : { material }),
            ...(span.style === undefined ? {} : { style: span.style }),
          });
        }),
      ),
    });
  }

  #bindFontSelection<Format extends RasterFormatMetadata>(selection: FontSelection<Format>): HandleFontStackBinding {
    if ('fonts' in selection) return this.#handleState.bindFontStack(selection);
    const font = immutableFontSelectionFonts(selection)[0]!;
    let bind = this.#singleFontStackBindings.get(font);
    if (bind === undefined) {
      const stack = createFontStack(font);
      bind = () => this.#handleState.bindFontStack(stack);
      this.#singleFontStackBindings.set(font, bind);
    }
    return bind();
  }

  #bindMaterial(input: Bindings['materialInput'], leases: Array<{ dispose(): void }>): HandleMaterialBinding {
    let shared = this.#materialBindings.get(input);
    if (shared === undefined || shared.canonical.disposed) {
      const canonical = this.#handleState.createMaterialBinding();
      shared = { canonical, references: 0 };
      this.#materialBindings.set(input, shared);
      this.#materials.set(canonical, input);
    }
    const lease = this.#handleState._retainOpaqueBinding(shared.canonical, 'material');
    shared.references += 1;
    leases.push(this.#sharedMaterialLease(input, shared, lease));
    return lease.binding;
  }

  #requiredMaterial(binding: HandleMaterialBinding): Bindings['materialInput'] {
    const input = this.#materials.get(binding);
    if (input === undefined) throw new Error('command references an unknown adapter material');
    return input;
  }

  #requiredTransform(binding: HandleTransformBinding): Bindings['transformInput'] {
    const input = this.#transforms.get(binding);
    if (input === undefined) throw new Error('command references an unknown adapter transform');
    return input;
  }

  #bindTransform(input: Bindings['transformInput'], leases: Array<{ dispose(): void }>): HandleTransformBinding {
    let shared = this.#transformBindings.get(input);
    if (shared === undefined || shared.canonical.disposed) {
      const canonical = this.#handleState.createTransformBinding();
      shared = { canonical, references: 0 };
      this.#transformBindings.set(input, shared);
      this.#transforms.set(canonical, input);
    }
    const lease = this.#handleState._retainOpaqueBinding(shared.canonical, 'transform');
    shared.references += 1;
    leases.push(this.#sharedTransformLease(input, shared, lease));
    return lease.binding;
  }

  #sharedMaterialLease(
    input: Bindings['materialInput'],
    shared: { readonly canonical: HandleMaterialBinding; references: number },
    lease: { dispose(): void },
  ): { dispose(): void } {
    let disposed = false;
    return {
      dispose: (): void => {
        if (disposed) return;
        disposed = true;
        lease.dispose();
        shared.references -= 1;
        if (shared.references !== 0 || this.#materialBindings.get(input) !== shared) return;
        this.#materialBindings.delete(input);
        shared.canonical.dispose();
      },
    };
  }

  #sharedTransformLease(
    input: Bindings['transformInput'],
    shared: { readonly canonical: HandleTransformBinding; references: number },
    lease: { dispose(): void },
  ): { dispose(): void } {
    let disposed = false;
    return {
      dispose: (): void => {
        if (disposed) return;
        disposed = true;
        lease.dispose();
        shared.references -= 1;
        if (shared.references !== 0 || this.#transformBindings.get(input) !== shared) return;
        this.#transformBindings.delete(input);
        shared.canonical.dispose();
      },
    };
  }

  #requiredPlanner(): RenderPlanner {
    if (this.#disposed) throw new Error('Typography root services have been disposed');
    if (this.#planner === undefined) throw new Error('Typography root services were used before context.create()');
    return this.#planner;
  }

  #stageShape(): StagedRenderPlanner | undefined {
    const planner = this.#requiredPlanner();
    const force = this.#forceShape;
    this.#forceShape = false;
    const prepared = this.#shapeHooks?.prepare?.();
    if (prepared === false) return undefined;
    return stageRenderPlanner(planner, prepared, force);
  }

  #acceptShape(): void {
    const target = this.#target;
    if (target === undefined) throw new Error('Typography root accepted shape after disposal');
    this.#shapeHooks?.accepted?.(target.lastResult);
  }

  #rejectShape(error: unknown): void {
    this.#shapeHooks?.rejected?.(error);
  }
}

interface BoundTextState {
  readonly options: RetainedTextOptions;
  readonly leases: readonly { dispose(): void }[];
}

interface AcceptedTextPropertyInputs {
  style: object | undefined;
  layout: object | undefined;
  constraints: object | undefined;
  flow: object | undefined;
}

function normalizeParagraphOrderRank(rank: number): number {
  if (!Number.isFinite(rank)) throw new RangeError('paragraph order rank must be finite');
  return rank === 0 ? 0 : rank;
}

class ConfiguredTextController<
  Format extends RasterFormatMetadata,
  Bindings extends TypographyBindingSet,
  RendererResult,
  Boundary,
  CodecValue extends Codec,
> implements TypographyTextController<Format, Bindings['materialInput'], Bindings['transformInput']> {
  readonly #services: ConfiguredRootServices<Bindings, RendererResult, Boundary, CodecValue>;
  readonly #text: RetainedText;

  #bound: BoundTextState;
  #state: TypographyTextState<Format, Bindings['materialInput'], Bindings['transformInput']>;
  readonly #acceptedPropertyInputs: AcceptedTextPropertyInputs = {
    style: undefined,
    layout: undefined,
    constraints: undefined,
    flow: undefined,
  };
  #disposed = false;

  constructor(
    planner: RenderPlanner,
    services: ConfiguredRootServices<Bindings, RendererResult, Boundary, CodecValue>,
    state: TypographyTextState<Format, Bindings['materialInput'], Bindings['transformInput']>,
  ) {
    this.#services = services;
    const snapshot = withOwnedTextPropertySnapshots(undefined, this.#acceptedPropertyInputs, state);
    this.#state = snapshot;
    this.#bound = services.bind(snapshot);
    try {
      this.#text = planner.createText(this.#bound.options);
    } catch (error) {
      this.#disposeLeases(this.#bound.leases);
      throw error;
    }
    acceptTextPropertyInputs(this.#acceptedPropertyInputs, state);
  }

  get disposed(): boolean {
    return this.#disposed;
  }

  update(state: TypographyTextState<Format, Bindings['materialInput'], Bindings['transformInput']>): void {
    this.#assertActive();
    this.#services.assertTextCall();
    const snapshot = withOwnedTextPropertySnapshots(this.#state, this.#acceptedPropertyInputs, state);
    const reusableUpdate = reusablePlainTextUpdate(this.#state, snapshot);
    if (reusableUpdate !== undefined) {
      this.#text.update(reusableUpdate);
      this.#state = snapshot;
      acceptTextPropertyInputs(this.#acceptedPropertyInputs, state);
      return;
    }
    const next = this.#services.bind(snapshot);
    try {
      this.#text.update({
        ...next.options,
        material: next.options.material,
        order: next.options.order,
        rasterPixelRatio: next.options.rasterPixelRatio,
        style: next.options.style,
        layout: next.options.layout,
        constraints: next.options.constraints,
        flow: next.options.flow,
      });
    } catch (error) {
      this.#disposeLeases(next.leases);
      throw error;
    }
    const previous = this.#bound;
    this.#bound = next;
    this.#state = snapshot;
    acceptTextPropertyInputs(this.#acceptedPropertyInputs, state);
    this.#disposeLeases(previous.leases);
  }

  updateParagraphOrder(order: number, scope: object | undefined, rank: number): void {
    this.#assertActive();
    this.#services.assertTextCall();
    const orderRank = normalizeParagraphOrderRank(rank);
    this.#text.updateOrder(order, this.#services.bindParagraphOrderScope(scope), orderRank);
  }

  measure() {
    this.#assertActive();
    this.#services.assertTextCall();
    return this.#text.measure();
  }

  measureInk() {
    this.#assertActive();
    this.#services.assertTextCall();
    return this.#text.measureInk();
  }

  inspect() {
    this.#assertActive();
    this.#services.assertTextCall();
    return this.#text.glyphs();
  }

  withGlyphs<Result>(read: (glyphs: BorrowedGlyphLayout) => Result): Result {
    this.#assertActive();
    this.#services.assertTextCall();
    return this.#text.withGlyphs(read);
  }

  belongsTo(services: object): boolean {
    return !this.#disposed && services === this.#services;
  }

  copyGlyphs(stableIds: ArrayLike<number>, target: Parameters<RetainedText['copyGlyphs']>[1]) {
    this.#assertActive();
    return this.#text.copyGlyphs(stableIds, target);
  }

  copyDecorations(target: Parameters<RetainedText['copyDecorations']>[0]) {
    this.#assertActive();
    return this.#text.copyDecorations(target);
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    try {
      this.#text.dispose();
    } finally {
      this.#disposeLeases(this.#bound.leases);
    }
  }

  #disposeLeases(leases: readonly { dispose(): void }[]): void {
    for (const lease of [...leases].reverse()) lease.dispose();
  }

  #assertActive(): void {
    if (this.#disposed) throw new Error('Typography Text controller has been disposed');
  }
}

function withOwnedTextPropertySnapshots<Format extends RasterFormatMetadata, MaterialInput, TransformInput>(
  previous: TypographyTextState<Format, MaterialInput, TransformInput> | undefined,
  previousInputs: AcceptedTextPropertyInputs,
  state: TypographyTextState<Format, MaterialInput, TransformInput>,
): TypographyTextState<Format, MaterialInput, TransformInput> {
  const snapshot: { -readonly [Key in keyof typeof state]: (typeof state)[Key] } = { ...state };
  if (state.style !== undefined) {
    snapshot.style = retainTextPropertySnapshot(previous?.style, previousInputs.style, state.style, 'Typography Text style');
  }
  if (state.layout !== undefined) {
    snapshot.layout = retainTextPropertySnapshot(
      previous?.layout,
      previousInputs.layout,
      state.layout,
      'Typography Text layout',
    );
  }
  if (state.constraints !== undefined) {
    snapshot.constraints = retainTextPropertySnapshot(
      previous?.constraints,
      previousInputs.constraints,
      state.constraints,
      'Typography Text constraints',
    );
  }
  if (state.flow !== undefined) {
    snapshot.flow =
      previous?.flow !== undefined && previousInputs.flow === state.flow
        ? previous.flow
        : normalizeTextFlow(state.flow, 'Typography Text flow');
  }
  return snapshot;
}

function retainTextPropertySnapshot<Value extends object>(
  previous: Value | undefined,
  previousInput: object | undefined,
  input: Value,
  label: string,
): Value {
  if (previous !== undefined && previousInput === input) return previous;
  return reuseOrCreateTextPropertySnapshot(previous, input, label);
}

function acceptTextPropertyInputs<Format extends RasterFormatMetadata, MaterialInput, TransformInput>(
  target: AcceptedTextPropertyInputs,
  state: TypographyTextState<Format, MaterialInput, TransformInput>,
): void {
  target.style = state.style;
  target.layout = state.layout;
  target.constraints = state.constraints;
  target.flow = state.flow;
}

function reusablePlainTextUpdate<Format extends RasterFormatMetadata, MaterialInput, TransformInput>(
  previous: TypographyTextState<Format, MaterialInput, TransformInput>,
  next: TypographyTextState<Format, MaterialInput, TransformInput>,
): RetainedTextUpdate | undefined {
  if (
    typeof previous.text !== 'string' ||
    typeof next.text !== 'string' ||
    previous.font !== next.font ||
    previous.transform !== next.transform ||
    previous.material !== next.material ||
    previous.flow !== next.flow
  ) {
    return undefined;
  }
  const update: { -readonly [Key in keyof RetainedTextUpdate]: RetainedTextUpdate[Key] } = {};
  if (previous.text !== next.text) update.text = next.text;
  if (previous.order !== next.order) update.order = next.order;
  if (previous.rasterPixelRatio !== next.rasterPixelRatio) update.rasterPixelRatio = next.rasterPixelRatio;
  if (previous.style !== next.style) update.style = next.style;
  if (previous.layout !== next.layout) update.layout = next.layout;
  if (previous.constraints !== next.constraints) update.constraints = next.constraints;
  return update;
}

function bindTextFlow(flow: TextFlow, transform: HandleTransformBinding): RetainedTextFlowInput {
  return Object.freeze({
    regions: Object.freeze(
      flow.regions.map((region) => {
        const bounds = textFlowShapeBounds(region.shape);
        const clip = region.clip ?? bounds;
        return Object.freeze({
          region: Object.freeze({
            key: region.key,
            transform,
            shape: region.shape.kind,
            ...(region.shape.kind === 'polygon'
              ? {
                  vertices: Object.freeze(
                    region.shape.vertices.map(([inline, block]) => Object.freeze({ inline, block })),
                  ),
                }
              : {}),
            writingMode: 'horizontal-tb' as const,
            textOrientation: 'mixed' as const,
            inlineStart: bounds[0],
            blockStart: bounds[1],
            inlineEnd: bounds[2],
            blockEnd: bounds[3],
            clipInlineStart: clip[0],
            clipBlockStart: clip[1],
            clipInlineEnd: clip[2],
            clipBlockEnd: clip[3],
          }),
          ...(region.exclusions === undefined
            ? {}
            : {
                exclusions: Object.freeze(
                  region.exclusions.map((exclusion) => {
                    const exclusionBounds = textFlowShapeBounds(exclusion.shape);
                    return Object.freeze({
                      key: exclusion.key,
                      shape: exclusion.shape.kind,
                      ...(exclusion.shape.kind === 'polygon'
                        ? {
                            vertices: Object.freeze(
                              exclusion.shape.vertices.map(([inline, block]) => Object.freeze({ inline, block })),
                            ),
                          }
                        : {}),
                      wrapSide: exclusion.wrapSide ?? ('both' as const),
                      inlineStart: exclusionBounds[0],
                      blockStart: exclusionBounds[1],
                      inlineEnd: exclusionBounds[2],
                      blockEnd: exclusionBounds[3],
                      marginInline: exclusion.marginInline ?? 0,
                      marginBlock: exclusion.marginBlock ?? 0,
                    });
                  }),
                ),
              }),
        });
      }),
    ),
  });
}

function textFlowShapeBounds(shape: TextFlowShape): TextFlowBounds {
  if (shape.kind === 'rectangle') return shape.bounds;
  let inlineStart = Number.POSITIVE_INFINITY;
  let blockStart = Number.POSITIVE_INFINITY;
  let inlineEnd = Number.NEGATIVE_INFINITY;
  let blockEnd = Number.NEGATIVE_INFINITY;
  for (const [inline, block] of shape.vertices) {
    inlineStart = Math.min(inlineStart, inline);
    blockStart = Math.min(blockStart, block);
    inlineEnd = Math.max(inlineEnd, inline);
    blockEnd = Math.max(blockEnd, block);
  }
  return [inlineStart, blockStart, inlineEnd, blockEnd];
}
