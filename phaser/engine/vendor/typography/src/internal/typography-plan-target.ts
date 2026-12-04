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
import { createEngine, type TypographyDisplayListProjector } from './create-engine.js';
import {
  type TypographyBindingSet,
  type CommandBufferView,
  type TypographyRenderer,
  type TypographySchema,
  type PreparedRendererCommit,
  type RendererContext,
  type ResolveContext,
  type ResourceLease,
  type TransformUpdate,
} from '../config/typography.js';
import type { Codec } from '../config/typography.js';
import type { HandleMaterialBinding, HandleTransformBinding } from './handle-state.js';
import type { PlanAcceptance, PlanCandidate, PlanTarget } from './render-planner.js';
import type { BorrowedTypedCommandTree } from './typed-command-tree.js';

type PlanTargetConfig<Bindings extends TypographyBindingSet, Result, Boundary, CodecValue extends Codec> = Readonly<{
  schema: TypographySchema<Bindings, Boundary>;
  resolve(context: ResolveContext<Bindings['resource']>): ResourceLease<Bindings['resource']>;
  renderer(context: RendererContext<Bindings, Result, CodecValue, Boundary>): TypographyRenderer<Bindings, Result>;
}>;

/** Inputs for one renderer-neutral configured plan target. */
export interface CreateGlyphPlanTargetOptions<
  Bindings extends TypographyBindingSet,
  Result,
  Boundary,
  CodecValue extends Codec,
> {
  readonly config: PlanTargetConfig<Bindings, Result, Boundary, CodecValue>;
  readonly codec: CodecValue;
  readonly boundary: Boundary;
  readonly defaultRenderer?: TypographyRenderer<Bindings, Result>;
  readonly materialInput: (binding: HandleMaterialBinding) => Bindings['materialInput'];
  readonly transformInput: (binding: HandleTransformBinding) => Bindings['transformInput'];
}

/** One configured synchronous plan target and its most recently committed renderer result. */
export interface TypographyPlanTarget<Bindings extends TypographyBindingSet, Result> extends PlanTarget {
  readonly lastResult: Result;
  syncTransforms(updates?: readonly TransformUpdate<Bindings['transform']>[]): void;
  dispose(): void;
}

/** Creates the shared decode/bind/prepare/commit/cleanup boundary for one publication root; the returned target owns the configured renderer, optional built-in renderer, and command binder. */
export function createGlyphPlanTarget<Bindings extends TypographyBindingSet, Result, Boundary, CodecValue extends Codec>(
  options: CreateGlyphPlanTargetOptions<Bindings, Result, Boundary, CodecValue>,
): TypographyPlanTarget<Bindings, Result> {
  return new ConfiguredGlyphPlanTarget(options);
}

function applyGlyphPublication<Bindings extends TypographyBindingSet, Result>(
  candidate: PlanCandidate,
  signal: AbortSignal,
  projector: TypographyDisplayListProjector<Bindings>,
  renderer: TypographyRenderer<Bindings, Result>,
): PlanAcceptance {
  if (signal.aborted) return { accepted: false, error: signal.reason };
  let source: BorrowedTypedCommandTree | undefined;
  let update: CommandBufferView<Bindings> | undefined;
  let prepared: PreparedRendererCommit<Result> | undefined;
  let commitStarted = false;
  try {
    source = projector.source(candidate, signal);
    update = projector.project(source);
    prepared = renderer.decode(update);
    commitStarted = true;
    prepared.commit();
    projector.settle(source, update, true);
    return { accepted: true };
  } catch (error) {
    try {
      prepared?.discard();
    } catch {
      // Preserve the decode, preparation, or commit failure as the target rejection.
    }
    if (source !== undefined) {
      try {
        projector.settle(source, update, commitStarted);
      } catch {
        // Preserve the renderer failure if projection settlement also fails.
      }
    }
    return { accepted: false, error };
  }
}

class ConfiguredGlyphPlanTarget<
  Bindings extends TypographyBindingSet,
  Result,
  Boundary,
  CodecValue extends Codec,
> implements TypographyPlanTarget<Bindings, Result> {
  readonly delivery = 'borrowed' as const;
  readonly #projector;
  readonly #defaultRenderer: TypographyRenderer<Bindings, Result> | undefined;
  readonly #configuredRenderer: TypographyRenderer<Bindings, Result>;
  readonly #renderer: TypographyRenderer<Bindings, Result>;
  readonly #rendererAbort = new AbortController();
  #result: Readonly<{ committed: false }> | Readonly<{ committed: true; value: Result }> = Object.freeze({
    committed: false,
  });
  #transforms: readonly TransformUpdate<Bindings['transform']>[] = Object.freeze([]);
  #disposed = false;

  constructor(options: CreateGlyphPlanTargetOptions<Bindings, Result, Boundary, CodecValue>) {
    this.#projector = createEngine({
      config: options.config,
      codec: options.codec,
      boundary: options.boundary,
      materialInput: options.materialInput,
      transformInput: options.transformInput,
    });
    this.#defaultRenderer = options.defaultRenderer;
    const configured = options.config.renderer(
      Object.freeze({
        boundary: options.boundary,
        signal: this.#rendererAbort.signal,
        codec: options.codec,
        ...(options.defaultRenderer === undefined ? {} : { defaultRenderer: options.defaultRenderer }),
      }),
    );
    this.#configuredRenderer = configured;
    this.#renderer = Object.freeze({
      decode: (view: CommandBufferView<Bindings>) => {
        const prepared = configured.decode(view);
        const transforms =
          view.displayList.kind === 'replace'
            ? Object.freeze(
                Array.from(view.displayList.value.transforms, ({ value }) => Object.freeze({ transform: value })),
              )
            : this.#transforms;
        let settled = false;
        return Object.freeze({
          result: prepared.result,
          commit: () => {
            if (settled) throw new Error('Typography renderer preparation is already settled');
            settled = true;
            prepared.commit();
            this.#result = Object.freeze({ committed: true, value: prepared.result });
            this.#transforms = transforms;
          },
          discard: () => {
            if (settled) return;
            settled = true;
            prepared.discard();
          },
        });
      },
      syncTransforms: (updates: readonly TransformUpdate<Bindings['transform']>[]) =>
        configured.syncTransforms(updates),
      dispose: () => configured.dispose(),
    });
  }

  get lastResult(): Result {
    if (!this.#result.committed) throw new Error('Typography plan target has not committed a renderer result');
    return this.#result.value;
  }

  accept(candidate: PlanCandidate, signal: AbortSignal): PlanAcceptance {
    if (this.#disposed) return { accepted: false, error: new Error('Typography plan target has been disposed') };
    return applyGlyphPublication(candidate, signal, this.#projector, this.#renderer);
  }

  syncTransforms(updates: readonly TransformUpdate<Bindings['transform']>[] = this.#transforms): void {
    if (this.#disposed) throw new Error('Typography plan target has been disposed');
    this.#renderer.syncTransforms(updates);
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    this.#rendererAbort.abort(new DOMException('Typography plan target disposed', 'AbortError'));
    let failure: unknown;
    const release = (dispose: () => void): void => {
      try {
        dispose();
      } catch (error) {
        failure ??= error;
      }
    };
    release(() => this.#renderer.dispose());
    if (this.#defaultRenderer !== undefined && this.#defaultRenderer !== this.#configuredRenderer) {
      release(() => this.#defaultRenderer?.dispose());
    }
    release(() => this.#projector.dispose());
    if (failure !== undefined) throw failure;
  }
}
