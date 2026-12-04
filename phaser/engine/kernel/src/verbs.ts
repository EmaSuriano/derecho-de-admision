/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { Handle } from './roster.js';

/**
 * What every verb acts on: one handle, or any iterable of handles. A roster query is iterable, so it goes in directly
 * (`tint(game.roster.tagged('enemy'), '#f44')`): the query is the list.
 */
export type Targets = Handle | Iterable<Handle>;
/**
 * `@phaser-ae/kernel/verbs`: one import that serves one object and ten thousand alike. These verbs act on the
 * transform and appearance columns, which are kernel data; a verb that needs another pack's data (velocity, a body)
 * ships with that pack. Every verb skips dead handles.
 */
export { move, moveTo, teleport, rotate, scale, tint, show, hide, kill, tag, untag, play } from './verbs.impl.js';
