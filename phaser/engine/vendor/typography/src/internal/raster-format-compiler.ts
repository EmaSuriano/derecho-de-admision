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
import type { CodecIdFactory } from '../config/codec.js';
import type { CompiledRasterFont } from '../config/raster.js';

/** Inputs that remain variable after a concrete raster format and its decoded data are bound. */
export interface RasterFontCompileInput {
  readonly cacheKey: object;
  readonly glyphCount: number;
  readonly identities: CodecIdFactory;
}

export type BoundRasterFontCompiler = (input: RasterFontCompileInput) => CompiledRasterFont | undefined;
export type RasterFormatCompiler<Data> = (input: RasterFontCompileInput, data: Data) => CompiledRasterFont;

export const installRasterFormatCompiler: unique symbol = Symbol('gb.typography.raster-format.install-compiler');
export const bindRasterFormatCompiler: unique symbol = Symbol('gb.typography.raster-format.bind-compiler');

/** Package-private operations carried only by a concrete RasterFormat, never its metadata view. */
export interface RasterFormatCompilerWitness<Data> {
  readonly [installRasterFormatCompiler]: (compiler: RasterFormatCompiler<Data>) => void;
  readonly [bindRasterFormatCompiler]: (data: Data) => BoundRasterFontCompiler;
}
