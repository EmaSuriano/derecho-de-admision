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
import { createTypographyEngine, shapeTypographyEngine, type TypographyEngine, type TypographyEngineOptions } from './typography-engine.js';
import type { Codec, TypographyBindingSet, TypographyConfig, TypographyHandle, TypographyRoot } from './config/typography.js';
import { createConfiguredTypographyHandle } from './internal/configured-handle.js';
import {
  createFontFace,
  FontFaceHandleStore,
  type FontFace,
  type FontFaceConfig,
  type FontFaceDeclaredFormat,
  type FontFaceSource,
} from './font-face.js';
import { typographyFontLibrary as processFontLibrary, type FontLibrary } from './loader.js';

export interface Typography {
  readonly initialized: boolean;
  init(options?: TypographyEngineOptions): Promise<void>;
  shape(): void;
  handle<
    Root extends TypographyRoot,
    Bindings extends TypographyBindingSet,
    RendererResult,
    FontFormats extends object,
    Boundary,
    CodecValue extends Codec,
  >(
    name: string,
    config: TypographyConfig<Root, Bindings, RendererResult, FontFormats, Boundary, CodecValue>,
  ): TypographyHandle<Root>;
  fontFace(source: FontFaceSource): FontFace<never>;
  fontFace(source: FontFaceSource, config: FontFaceConfig<never>): FontFace<never>;
  fontFace<const Declaration>(
    source: FontFaceSource,
    config: FontFaceConfig<Declaration> & { readonly format: Declaration },
  ): FontFace<FontFaceDeclaredFormat<Declaration>>;
}

class TypographyRuntime implements Typography {
  readonly #handles = new Map<string, TypographyHandle>();
  readonly fontLibrary: FontLibrary;
  #engine: TypographyEngine | undefined;
  #initializing: Promise<void> | undefined;

  constructor(fontLibrary: FontLibrary) {
    this.fontLibrary = fontLibrary;
  }

  get initialized(): boolean {
    return this.#engine !== undefined;
  }

  init(options: TypographyEngineOptions = {}): Promise<void> {
    if (this.#initializing !== undefined) return this.#initializing;
    const initializing = createTypographyEngine(options).then((engine) => {
      this.#engine = engine;
    }).catch(error => { this.#initializing = undefined; throw error; });
    this.#initializing = initializing;
    return initializing;
  }

  handle<
    Root extends TypographyRoot,
    Bindings extends TypographyBindingSet,
    RendererResult,
    FontFormats extends object,
    Boundary,
    CodecValue extends Codec,
  >(
    name: string,
    config: TypographyConfig<Root, Bindings, RendererResult, FontFormats, Boundary, CodecValue>,
  ): TypographyHandle<Root> {
    const engine = this.#engine;
    if (engine === undefined) throw new Error('await typography.init() before creating a Typography handle');
    if (typeof name !== 'string' || name.trim().length === 0) {
      throw new TypeError('Typography handle name must be a nonempty string');
    }
    if (typeof config !== 'object' || config === null || Array.isArray(config)) {
      throw new TypeError('Typography handle config must be a TypographyConfig object');
    }
    for (const key of ['encode', 'resolve', 'renderer'] as const) {
      if (typeof config[key] !== 'function') throw new TypeError(`TypographyConfig.${key} must be a function`);
    }
    if (typeof config.root !== 'object' || config.root === null || typeof config.root.create !== 'function') {
      throw new TypeError('TypographyConfig.root must define create');
    }
    if (typeof config.schema !== 'object' || config.schema === null) {
      throw new TypeError('TypographyConfig.schema must be an object');
    }
    for (const key of ['program', 'buffer', 'material', 'transform', 'batch', 'instance', 'instanceSpan'] as const) {
      if (typeof config.schema[key] !== 'function') throw new TypeError(`TypographyConfig.schema must define ${key}`);
    }
    if (config.fonts !== undefined) {
      if (
        typeof config.fonts !== 'object' ||
        config.fonts === null ||
        typeof config.fonts.default !== 'string' ||
        typeof config.fonts.formats !== 'object' ||
        config.fonts.formats === null
      ) {
        throw new TypeError('TypographyConfig.fonts needs a default key and format map');
      }
    }
    if (this.#handles.has(name)) throw new Error(`Typography handle ${JSON.stringify(name)} already exists`);

    const fonts =
      config.fonts === undefined ? undefined : new FontFaceHandleStore(config.fonts.formats, config.fonts.default);
    const context = Object.freeze({
      name,
      engine,
      fonts,
      released: (released: TypographyHandle): void => {
        if (this.#handles.get(name) === released) this.#handles.delete(name);
        fonts?.dispose();
      },
    });

    const handle = (() => {
      try {
        return createConfiguredTypographyHandle(context, config);
      } catch (error) {
        fonts?.dispose();
        throw error;
      }
    })();
    this.#handles.set(name, handle);
    return handle;
  }

  shape(): void {
    const engine = this.#engine;
    if (engine === undefined) throw new Error('await typography.init() before calling typography.shape()');
    shapeTypographyEngine(engine);
  }

  fontFace(source: FontFaceSource): FontFace<never>;
  fontFace(source: FontFaceSource, config: FontFaceConfig<never>): FontFace<never>;
  fontFace<const Declaration>(
    source: FontFaceSource,
    config: FontFaceConfig<Declaration> & { readonly format: Declaration },
  ): FontFace<FontFaceDeclaredFormat<Declaration>>;
  fontFace(source: FontFaceSource, config: FontFaceConfig = {}): FontFace {
    return createFontFace(this.fontLibrary, source, config);
  }
}

interface TypographyHotData {
  typographyRuntime?: TypographyRuntime;
}

interface TypographyHotContext {
  readonly data: TypographyHotData;
  dispose(callback: (data: TypographyHotData) => void): void;
}

/** The process-local Typography runtime. Initialization is attempted at most once per module lifetime. */
const hot = (import.meta as ImportMeta & { readonly hot?: TypographyHotContext }).hot;
const typographyRuntime = hot?.data.typographyRuntime ?? new TypographyRuntime(processFontLibrary());
hot?.dispose((data) => {
  data.typographyRuntime = typographyRuntime;
});
export const typography: Typography = typographyRuntime;
