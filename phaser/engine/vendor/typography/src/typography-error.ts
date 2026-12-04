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
/** Stable top-level categories for operational failures produced by Typography. */
export type TypographyErrorCode =
  | 'resource-unavailable'
  | 'resource-missing'
  | 'resource-limit'
  | 'artifact-invalid'
  | 'artifact-incompatible'
  | 'integrity-failed'
  | 'format-unavailable'
  | 'bake-failed'
  | 'worker-failed'
  | 'engine-failed'
  | 'frame-rejected'
  | 'internal';

/** Base class for operational and domain failures produced by Typography. */
export class TypographyError<Code extends TypographyErrorCode = TypographyErrorCode> extends Error {
  readonly code: Code;

  constructor(code: Code, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'TypographyError';
    this.code = code;
  }
}
