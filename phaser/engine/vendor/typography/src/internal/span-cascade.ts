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
/** Authoring half of the span cascade — a span states only what it changes. The fold is the engine's (last-wins by `cascadeOrder`); the host's job is separating a stated property from an absent one so explicit `undefined` never shadows an enclosing value. */

/** A source that may hold an explicit `undefined` for any property it does not state. */
export type StatedSource<Properties extends object> = {
  readonly [Key in keyof Properties]?: Properties[Key] | undefined;
};

/** Copy the keys a caller states, so an explicit `undefined` cannot shadow an enclosing value. */
export function statedProperties<Properties extends object>(
  ...sources: readonly (StatedSource<Properties> | undefined)[]
): Properties {
  const stated: Record<string, unknown> = {};
  for (const source of sources) {
    if (source === undefined) continue;
    for (const [key, value] of Object.entries(source)) if (value !== undefined) stated[key] = value;
  }
  return stated as Properties;
}
