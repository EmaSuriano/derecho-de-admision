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
// Three normalizes these records before the configured-controller seam. Marking
// package-owned snapshots lets that seam retain them without a second deep clone.
const ownedTextPropertySnapshots = new WeakSet<object>();

/** @internal Snapshot one text-property record or retain an equal owned snapshot. */
export function reuseOrCreateTextPropertySnapshot<Value extends object>(
  previous: Value | undefined,
  value: Value,
  label: string,
): Value {
  if (previous === value || ownedTextPropertySnapshots.has(value)) return value;
  if (previous !== undefined && equalTextProperty(previous, value)) return previous;
  let snapshot: Value;
  try {
    snapshot = structuredClone(value);
  } catch (cause) {
    throw new TypeError(`${label} must contain cloneable data`, { cause });
  }
  deepFreeze(snapshot);
  ownedTextPropertySnapshots.add(snapshot);
  return snapshot;
}

function equalTextProperty(previous: unknown, next: unknown): boolean {
  if (Object.is(previous, next)) return true;
  if (typeof previous !== 'object' || previous === null || typeof next !== 'object' || next === null) return false;
  return equalTextPropertyObjects(previous, next, new WeakMap(), new WeakMap());
}

function equalTextPropertyObjects(
  previous: object,
  next: object,
  previousToNext: WeakMap<object, object>,
  nextToPrevious: WeakMap<object, object>,
): boolean {
  const matchedNext = previousToNext.get(previous);
  if (matchedNext !== undefined) return matchedNext === next;
  const matchedPrevious = nextToPrevious.get(next);
  if (matchedPrevious !== undefined) return matchedPrevious === previous;
  previousToNext.set(previous, next);
  nextToPrevious.set(next, previous);
  const previousKeys = Reflect.ownKeys(previous);
  const nextKeys = Reflect.ownKeys(next);
  if (previousKeys.length !== nextKeys.length) return false;
  return previousKeys.every((key) => {
    if (!Object.hasOwn(next, key)) return false;
    const previousValue = Reflect.get(previous, key);
    const nextValue = Reflect.get(next, key);
    if (Object.is(previousValue, nextValue)) return true;
    if (
      typeof previousValue !== 'object' ||
      previousValue === null ||
      typeof nextValue !== 'object' ||
      nextValue === null
    ) {
      return false;
    }
    return equalTextPropertyObjects(previousValue, nextValue, previousToNext, nextToPrevious);
  });
}

function deepFreeze<Value>(value: Value, seen = new WeakSet<object>()): Value {
  if (typeof value !== 'object' || value === null || seen.has(value)) return value;
  seen.add(value);
  for (const key of Reflect.ownKeys(value)) deepFreeze(Reflect.get(value, key), seen);
  return Object.freeze(value);
}
