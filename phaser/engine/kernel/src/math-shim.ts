/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
/**
 * The bakery injects this module into every bundle it builds (esbuild's `inject`): each free `Math` in game code, in
 * packs and in bundled libraries then reads the kernel's `deterministicMath`. Nothing imports it by name.
 */
import { deterministicMath } from './math.js';

export { deterministicMath as Math };
