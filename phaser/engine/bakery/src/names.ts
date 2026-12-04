/**
 * Phaser AE's package names. The engine's own packages and every pack share one scope: the kernel
 * (`@phaser-ae/kernel`, `@phaser-ae/kernel/verbs`), the bakery, typography's core and the CLI; any other
 * `@phaser-ae/` name is a pack, named by its id (`@phaser-ae/paddle-ball`). So no pack may take an engine name.
 */
export const SCOPE = '@phaser-ae/';
export const KERNEL = '@phaser-ae/kernel';
export const ENGINE_PACKAGES: ReadonlySet<string> = new Set(['kernel', 'bakery', 'typography-core', 'cli']);

/** A pack's package name: `paddle-ball` → `@phaser-ae/paddle-ball`. */
export const packageOf = (id: string): string => `${SCOPE}${id}`;

/**
 * The pack a module specifier or package name names, with any subpath (`@phaser-ae/paddle-ball` → `paddle-ball`); null
 * for the engine's own packages and for anything outside the scope.
 */
export function packOf(spec: string): string | null {
    if (!spec.startsWith(SCOPE)) return null;
    const id = spec.slice(SCOPE.length);
    return ENGINE_PACKAGES.has(id.split('/')[0]!) ? null : id;
}
