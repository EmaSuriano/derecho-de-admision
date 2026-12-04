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
import { textShaperAbi } from './generated/text-shaper-abi.js';
import { TypographyError } from './typography-error.js';
import type { ParagraphId, StyleId } from './internal/typography-id.js';

/** Request identities used by an integration to map a rejected frame back to authored state. */
export interface TypographyEngineFault {
  readonly paragraphId: ParagraphId | 0;
  readonly styleId: StyleId | 0;
}

const NO_FAULT: TypographyEngineFault = Object.freeze({ paragraphId: 0, styleId: 0 });

/** Stable semantic classification of a typography-engine status. */
export type TypographyEngineStatusCode =
  | 'invalid-handle'
  | 'invalid-font'
  | 'invalid-extents'
  | 'handle-conflict'
  | 'font-missing'
  | 'invalid-request'
  | 'result-too-large'
  | 'codec-conflict'
  | 'codec-missing'
  | 'root-conflict'
  | 'root-missing'
  | 'revision-conflict'
  | 'font-stack-missing'
  | 'font-in-use'
  | 'style-range-invalid'
  | 'style-splits-cluster'
  | 'style-nesting-invalid'
  | 'style-root-invalid'
  | 'font-metrics-missing'
  | 'registration-in-use'
  | 'unknown';

const GLYPH_ENGINE_STATUS_CODES: ReadonlyMap<number, TypographyEngineStatusCode> = new Map([
  [textShaperAbi.status.invalidHandle, 'invalid-handle'],
  [textShaperAbi.status.invalidFont, 'invalid-font'],
  [textShaperAbi.status.invalidExtents, 'invalid-extents'],
  [textShaperAbi.status.handleConflict, 'handle-conflict'],
  [textShaperAbi.status.fontMissing, 'font-missing'],
  [textShaperAbi.status.invalidRequest, 'invalid-request'],
  [textShaperAbi.status.resultTooLarge, 'result-too-large'],
  [textShaperAbi.status.codecConflict, 'codec-conflict'],
  [textShaperAbi.status.codecMissing, 'codec-missing'],
  [textShaperAbi.status.rootConflict, 'root-conflict'],
  [textShaperAbi.status.rootMissing, 'root-missing'],
  [textShaperAbi.status.revisionConflict, 'revision-conflict'],
  [textShaperAbi.status.fontStackMissing, 'font-stack-missing'],
  [textShaperAbi.status.fontInUse, 'font-in-use'],
  [textShaperAbi.status.styleRangeInvalid, 'style-range-invalid'],
  [textShaperAbi.status.styleSplitsCluster, 'style-splits-cluster'],
  [textShaperAbi.status.styleNestingInvalid, 'style-nesting-invalid'],
  [textShaperAbi.status.styleRootInvalid, 'style-root-invalid'],
  [textShaperAbi.status.fontMetricsMissing, 'font-metrics-missing'],
  [textShaperAbi.status.registrationInUse, 'registration-in-use'],
]);

/** A synchronous engine call rejected with a stable code and its raw diagnostic status. */
export class TypographyEngineStatusError extends TypographyError<'engine-failed'> {
  readonly statusCode: TypographyEngineStatusCode;
  readonly status: number;

  constructor(operation: string, status: number) {
    super('engine-failed', `${operation} failed with typography-engine status ${status}`);
    this.name = 'TypographyEngineStatusError';
    this.statusCode = GLYPH_ENGINE_STATUS_CODES.get(status) ?? 'unknown';
    this.status = status;
  }
}

/** Stable diagnostic details associated with a {@link TypographyEngineStatusError}. */
export interface TypographyEngineStatusDetails {
  readonly requiredRequestCapacity: number;
  readonly requiredResultCapacity: number;
  readonly fault: TypographyEngineFault;
}

const glyphEngineStatusDetails = new WeakMap<TypographyEngineStatusError, TypographyEngineStatusDetails>();

/** Reads semantic diagnostic details retained on an engine status error. */
export function glyphEngineStatusErrorDetails(error: TypographyEngineStatusError): TypographyEngineStatusDetails {
  return (
    glyphEngineStatusDetails.get(error) ?? {
      requiredRequestCapacity: 0,
      requiredResultCapacity: 0,
      fault: NO_FAULT,
    }
  );
}

/** @internal Attaches trusted result-header details without exposing mutable fields on the public error. */
export function setGlyphEngineStatusErrorDetails(
  error: TypographyEngineStatusError,
  details: TypographyEngineStatusDetails,
): void {
  glyphEngineStatusDetails.set(error, details);
}
