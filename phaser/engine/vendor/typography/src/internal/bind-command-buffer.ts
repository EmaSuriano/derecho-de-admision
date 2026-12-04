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
import type { BufferPatch, Retirement } from '../config/typography.js';
import type { TypedPatchCommand, TypedRetirementCommand } from './typed-command-tree.js';
import type { TypedBuffer, TypedResource } from './typed-command-identity.js';

/** @internal Explicitly constructs a renderer-bound patch from one trusted decoded view. */
export function bindPatch<Buffer extends object>(
  patch: TypedPatchCommand,
  buffer: (identity: TypedBuffer) => Buffer,
): BufferPatch<Buffer> {
  switch (patch.kind) {
    case 'allocate-or-resize':
    case 'retire':
      return Object.freeze({
        kind: patch.kind,
        buffer: buffer(patch.buffer),
        destinationOffset: patch.destinationOffset,
        byteLength: patch.byteLength,
      });
    case 'write':
      return Object.freeze({
        kind: patch.kind,
        buffer: buffer(patch.buffer),
        destinationOffset: patch.destinationOffset,
        payload: patch.payload,
      });
    case 'fill':
      return Object.freeze({
        kind: patch.kind,
        buffer: buffer(patch.buffer),
        destinationOffset: patch.destinationOffset,
        byteLength: patch.byteLength,
        value: patch.value,
      });
    case 'copy':
      return Object.freeze({
        kind: patch.kind,
        source: buffer(patch.source),
        sourceOffset: patch.sourceOffset,
        destination: buffer(patch.destination),
        destinationOffset: patch.destinationOffset,
        byteLength: patch.byteLength,
      });
  }
}

interface RetirementBindings<Resource extends object, Buffer extends object> {
  resource(identity: TypedResource): Resource | undefined;
  buffer(identity: TypedBuffer): Buffer | undefined;
}

/** @internal Explicitly constructs one bound retirement; absent superseded state is omitted. */
export function bindRetirement<Resource extends object, Buffer extends object>(
  retirement: TypedRetirementCommand,
  bindings: RetirementBindings<Resource, Buffer>,
): Retirement<Resource, Buffer> | undefined {
  switch (retirement.kind) {
    case 'resource': {
      const resource = bindings.resource(retirement.resource);
      return resource === undefined ? undefined : Object.freeze({ kind: retirement.kind, resource });
    }
    case 'buffer': {
      const buffer = bindings.buffer(retirement.buffer);
      return buffer === undefined ? undefined : Object.freeze({ kind: retirement.kind, buffer });
    }
    case 'slot-range':
    case 'output-bytes':
      return Object.freeze({
        kind: retirement.kind,
        byteOffset: retirement.byteOffset,
        byteLength: retirement.byteLength,
      });
  }
}
