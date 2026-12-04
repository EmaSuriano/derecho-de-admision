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
import type { CodecCapabilitySet, CodecDescriptor } from '../config/codec.js';
import type { CodecHandle } from './typography-id.js';

declare const codecCapabilitySetSelectionBrand: unique symbol;

export interface CodecCapabilitySetSelection {
  readonly [codecCapabilitySetSelectionBrand]: true;
}

interface CapabilitySetSelectionRecord {
  readonly id: number;
  readonly codecHandle: CodecHandle;
}

const selections = new WeakMap<object, CapabilitySetSelectionRecord>();

export function selectCodecCapabilitySet(
  codecHandle: CodecHandle,
  descriptor: CodecDescriptor,
  selected: CodecCapabilitySet,
): CodecCapabilitySetSelection {
  const selectedIndex = descriptor.capabilitySets.indexOf(selected);
  if (selectedIndex < 0) throw new TypeError('selected capability set does not belong to the installed Codec');
  const selection = Object.freeze({}) as CodecCapabilitySetSelection;
  selections.set(selection, Object.freeze({ id: selectedIndex + 1, codecHandle }));
  return selection;
}

export function codecCapabilitySetSelectionId(
  selection: CodecCapabilitySetSelection,
  codecHandle: CodecHandle,
): number {
  const selected = selections.get(selection);
  if (selected === undefined) throw new TypeError('capability set selection is not package-owned');
  if (selected.codecHandle !== codecHandle) throw new TypeError('capability set selection belongs to another Codec');
  return selected.id;
}
