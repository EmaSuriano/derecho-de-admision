/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
/**
 * The safe-area insets in the canvas's logical pixels: how far notches, rounded corners (`env` from CSS
 * `safe-area-inset-*`) and a shrunken visual viewport (a software keyboard) reach into the canvas. A canvas smaller
 * than the viewport (letterboxed) absorbs them first. Each inset is clamped to the logical size.
 */
export function safeInsets(canvas: { left: number; top: number; width: number; height: number }, viewport: { left: number; top: number; width: number; height: number }, env: { top: number; right: number; bottom: number; left: number }, logical: { width: number; height: number }): { top: number; right: number; bottom: number; left: number } {
    const sx = logical.width / Math.max(1, canvas.width), sy = logical.height / Math.max(1, canvas.height);
    const clamp = (n: number, max: number) => Math.max(0, Math.min(n, max));
    return {
        left: clamp((viewport.left + env.left - canvas.left) * sx, logical.width),
        right: clamp((canvas.left + canvas.width - viewport.left - viewport.width + env.right) * sx, logical.width),
        top: clamp((viewport.top + env.top - canvas.top) * sy, logical.height),
        bottom: clamp((canvas.top + canvas.height - viewport.top - viewport.height + env.bottom) * sy, logical.height),
    };
}
