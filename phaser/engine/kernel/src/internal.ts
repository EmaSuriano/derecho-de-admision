/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
/**
 * `@phaser-ae/kernel/internal`: the raw roster tables and the shared 2D and 3D gathers, for WORLD packs only. A world
 * builds its instance tables over these. Game code never imports this entry: the bakery's game gate refuses it.
 */
export { KernelRoster, KernelHandle } from './roster.impl.js';
export { Game } from './game.impl.js';
export { Gather2d, Table2d, LAYER_SPAN, installCamera2d, lerpAngle } from './world2d.js';
export { Gather3d, Table3d, MESH_COLUMN, view3dFrom, installCamera3d, type View3d } from './world3d.js';
