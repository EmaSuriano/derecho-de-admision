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
import type { BakeProgress, BakeProgressPhase } from '../bake.js';

const PHASES = new Set<BakeProgressPhase>([
  'queued',
  'loading',
  'baking',
  'rasterizing',
  'packaging',
  'transferring',
  'complete',
]);

export interface BakeProgressMessage extends BakeProgress {
  readonly type: 'bake-progress-v0';
  readonly id: number;
}

export function bakeProgressMessage(
  id: number,
  stage: BakeProgress['stage'],
  phase: BakeProgressPhase,
  completed: number,
  total: number,
): BakeProgressMessage {
  return { type: 'bake-progress-v0', id, stage, phase, completed, total };
}

export function isBakeProgressMessage(value: unknown): value is BakeProgressMessage {
  if (!isObject(value)) return false;
  return (
    value.type === 'bake-progress-v0' &&
    isPositiveSafeInteger(value.id) &&
    (value.stage === 'font' || value.stage === 'raster') &&
    typeof value.phase === 'string' &&
    PHASES.has(value.phase as BakeProgressPhase) &&
    isPositiveSafeInteger(value.total) &&
    isNonnegativeSafeInteger(value.completed) &&
    value.completed <= value.total
  );
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPositiveSafeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function isNonnegativeSafeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}
