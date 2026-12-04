/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
/**
 * `@phaser-ae/kernel`: the Phaser AE kernel's public entry. Game code reaches it through the composed `game` a bake
 * writes into `engine.ts`; packs import the types and helpers here. `createGame` is the one constructor; everything
 * else is a type, a pure helper, or a small utility a backend shares.
 *
 * Two other entries exist: `@phaser-ae/kernel/verbs` (the verbs, for game code) and `@phaser-ae/kernel/internal`
 * (the raw roster tables and gathers, for world packs only). The kernel never imports a pack. The kernel's own
 * README maps every module; the units are set in the conventions page.
 */
export type * from './types.js';
export type { Wrap } from './wrap.js';
export { wrapDelta, wrapPos } from './wrap.js';
export type * from './clock.js';
export type * from './hooks.js';
export type * from './frame.js';
export type * from './roster.js';
export type * from './signals.js';
export type * from './workers.js';
export type * from './scheduler.js';
export type * from './rng.js';
export type * from './history.js';
export type * from './input.js';
export type * from './commands.js';
export type * from './cheats.js';
export type * from './screen.js';
export type * from './camera.js';
export type * from './render.js';
export * from './maths3d.js';
export * from './curves.js';
export * from './controls3d.js';
export type * from './scene.js';
export type * from './assets.js';
export type * from './pack.js';
export type * from './inspect.js';
export { createGame } from './game.impl.js';
export { DEFORM_KINDS, DEFORM_CUSTOM_BASE, BLEND_MODES, deformFacing } from './roster.js';
export type { AnimDef } from './game.impl.js';
export { packColor, unpackColor, colorToFloats, colorRgb } from './color.js';
export { createRng } from './rng.impl.js';
export { createHistory } from './history.impl.js';
export { ManualTicker, RafTickSource } from './clock.impl.js';
export { deterministicMath, installDeterministicMath, DETERMINISTIC_MATH_FUNCTIONS } from './math.js';
export { compileGlProgram, glPixelHeight, GlDepthCopy, type WebGl2Bag } from './webgl.js';
