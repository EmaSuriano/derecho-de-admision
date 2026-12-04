/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { InspectedAsset, InspectedObject, Inspection, InspectorDef } from './inspect.js';
import type { KernelClock } from './clock.impl.js';
import type { KernelRoster } from './roster.impl.js';
import type { KernelAssets } from './assets.impl.js';
import type { KernelInput } from './input.impl.js';
import type { KernelScenes } from './scene.impl.js';
import type { KernelCamera } from './camera.impl.js';
import type { Registry } from './pack.js';
import type { Handle } from './roster.js';
import { KernelHandle } from './roster.impl.js';

/** What the inspector reads: the game's services, handed in so this module never imports the game. */
export interface InspectSource {
    /** The game's clock. */ clock: KernelClock;
    /** The game's roster. */ roster: KernelRoster;
    /** The game's loader and atlas. */ assets: KernelAssets;
    /** The raw input. */ input: KernelInput;
    /** The scene stack. */ scenes: KernelScenes;
    /** The camera record. */ camera: KernelCamera;
    /** The definitions registry, for the packs' `InspectorDef`s. */ registry: Registry;
    /** The logical screen size. */
    screen: { width: number; height: number };
    /** A roster scene index's name ('' for none). */
    sceneName(index: number): string;
    /** What an object is playing, as `game.anim` reports it. */
    anim(h: Handle): { name: string; done: boolean } | null;
    /** Whether the game is ready (`game.isReady`). */
    ready: boolean;
    /** The game's own state reader (`inspect.state`), or null. */
    state: (() => unknown) | null;
}

/** A target: an id, an id prefix, a tag, a layer, an asset key or a pack name; or a point on the screen. */
export type InspectTarget = string | { x: number; y: number };

const round = (n: number): number => Math.round(n * 100) / 100;

/**
 * A copy in plain values, small enough to print: numbers rounded to 2 places, a handle as its id, functions
 * dropped, and nesting, lists and maps cut short with a note of what was left out.
 */
export function plain(v: unknown, depth = 0): unknown {
    if (v === null || v === undefined || typeof v === 'boolean' || typeof v === 'string') return v;
    if (typeof v === 'number') return Number.isFinite(v) ? round(v) : String(v);
    if (typeof v !== 'object') return undefined;
    if (v instanceof KernelHandle) return `#${v.id}`;
    if (ArrayBuffer.isView(v)) return `${v.constructor.name}(${(v as unknown as { length?: number }).length ?? v.byteLength})`;
    if (depth >= 3) return Array.isArray(v) ? `[${v.length} items]` : '{…}';
    const list = (items: unknown[]): unknown[] => { const out = items.slice(0, 16).map(x => plain(x, depth + 1)); if (items.length > 16) out.push(`…${items.length - 16} more`); return out; };
    if (Array.isArray(v)) return list(v);
    if (v instanceof Set) return list([...v]);
    if (v instanceof Map) return plain(Object.fromEntries([...v].slice(0, 16).map(([k, x]) => [String(k), x])), depth);
    const out: Record<string, unknown> = {};
    let n = 0;
    for (const [k, x] of Object.entries(v)) {
        const p = plain(x, depth + 1);
        if (p === undefined) continue;
        if (++n > 24) { out['…'] = `${Object.keys(v).length - 24} more`; break; }
        out[k] = p;
    }
    return out;
}

function inspectors(src: InspectSource): ReadonlyArray<InspectorDef> { return src.registry.list<InspectorDef>('inspect'); }

/** One object in plain values, with what each pack knows about it. A pack's `box` replaces the roster's centre and size. */
function describe(src: InspectSource, h: KernelHandle, defs: ReadonlyArray<InspectorDef>): InspectedObject {
    const r = src.roster, s = h.slotOrNeg1();
    let image = 'white';
    const strip = src.assets.stripOf(h.frame);
    if (strip) image = h.frame === strip.first ? strip.key : `${strip.key}[${h.frame - strip.first}]`;
    const o: InspectedObject = {
        id: h.id, owner: h.owner, tags: [...h.tags], scene: src.sceneName(r.scene[s]!), layer: h.layer,
        x: round(h.x), y: round(h.y), ...(round(h.z) !== 0 ? { z: round(h.z) } : {}), width: round(h.width * Math.abs(h.sx)), height: round(h.height * Math.abs(h.sy)),
        rot: round(h.rot), sx: round(h.sx), sy: round(h.sy),
        shown: r.isVisible(s) && h.alpha > 0, visible: h.visible, alpha: round(h.alpha), tint: h.tint, image,
    };
    const anim = src.anim(h); if (anim) o.anim = anim;
    if (h.frozen) o.frozen = true;
    if (Object.keys(h.data).length) o.data = plain(h.data) as Record<string, unknown>;
    for (const d of defs) {
        let extra: Record<string, unknown> | undefined;
        try { extra = d.object?.(h); } catch (error) { extra = { error: error instanceof Error ? error.message : String(error) }; }
        if (!extra) continue;
        const { box, ...rest } = extra as { box?: { x: number; y: number; width: number; height: number } };
        if (box) { o.x = round(box.x); o.y = round(box.y); o.width = round(box.width); o.height = round(box.height); }
        o[d.name] = plain(rest);
    }
    return o;
}

/** Every live object, frozen ones too, back to front as drawn. */
function everyone(r: KernelRoster): KernelHandle[] {
    const out: KernelHandle[] = [];
    for (let s = 0; s < r.used; s++) { const h = r.handleAt(s); if (h && r.isAlive(s)) out.push(h); }
    return out.sort((a, b) => (r.depth[a.slotOrNeg1()]! - r.depth[b.slotOrNeg1()]!) || (r.spawnOrder[a.slotOrNeg1()]! - r.spawnOrder[b.slotOrNeg1()]!));
}

/**
 * `game.inspect`: the game now, as plain data. A string target is tried in order as an exact id, an id prefix
 * (`frog` for `frog-3`), a tag, a layer, an asset key, an inspector's pack name, then any id that starts with it; a
 * point matches every object whose drawn box holds it, front first. `match` says which hit, or `none`.
 */
export function inspect(src: InspectSource, target?: InspectTarget): Inspection {
    const { clock, scenes, camera, input, assets } = src;
    const defs = inspectors(src);
    const result: Inspection = {
        match: 'scene', target: target === undefined ? null : typeof target === 'string' ? target : `${target.x},${target.y}`,
        clock: { time: round(clock.time), frame: clock.frame, step: round(clock.step * 1000) / 1000, timeScale: clock.timeScale, paused: clock.paused, held: clock.held },
        screen: { width: src.screen.width, height: src.screen.height },
        scenes: { current: scenes.current, stack: [...scenes.stack], suspended: scenes.stack.filter(n => scenes.isSuspended(n)) },
        camera: { x: round(camera.x), y: round(camera.y), zoom: round(camera.zoom), rot: round(camera.rot), ...(camera.z || camera.yaw || camera.pitch || camera.distance ? { z: round(camera.z), yaw: round(camera.yaw), pitch: round(camera.pitch), distance: round(camera.distance) } : {}) },
        input: { keys: [...input.keysDown], pointers: [...input.pointersNow].map(p => ({ x: round(p.x), y: round(p.y), down: p.down })), ignoring: round(input.graceRemaining) },
        assets: { loading: !assets.loaded, progress: round(assets.progress), failed: assets.failedItems() },
        ready: src.ready,
        objects: [], packs: {},
    };
    if (src.state) { try { result.state = plain(src.state()); } catch (error) { result.state = { error: error instanceof Error ? error.message : String(error) }; } }
    const all = everyone(src.roster);
    const packStates = (only?: string): void => {
        for (const d of defs) {
            if (!d.describe || (only && d.name !== only)) continue;
            try { result.packs[d.name] = plain(d.describe()); } catch (error) { result.packs[d.name] = { error: error instanceof Error ? error.message : String(error) }; }
        }
    };
    if (target === undefined) { result.objects = all.map(h => describe(src, h, defs)); packStates(); return result; }
    if (typeof target === 'object') {
        result.match = 'point';
        // Everything whose drawn box holds the point, front first: what a tap there could land on.
        result.objects = all.map(h => describe(src, h, defs)).filter(o => Math.abs(target.x - o.x) <= o.width / 2 && Math.abs(target.y - o.y) <= o.height / 2).reverse();
        return result;
    }
    const t = target.trim();
    const byId = all.filter(h => h.id === t);
    const byPrefix = byId.length ? byId : all.filter(h => h.id.startsWith(`${t}-`) && /^\d+$/.test(h.id.slice(t.length + 1)));
    if (byPrefix.length) { result.match = 'object'; result.objects = byPrefix.map(h => describe(src, h, defs)); return result; }
    const tagged = all.filter(h => h.tags.has(t));
    if (tagged.length) { result.match = 'tag'; result.objects = tagged.map(h => describe(src, h, defs)); return result; }
    const layered = all.filter(h => h.layer === t);
    if (layered.length) { result.match = 'layer'; result.objects = layered.map(h => describe(src, h, defs)); return result; }
    const strip = assets.stripInfo(t);
    const loaded = assets.keys.find(k => k.key === t);
    if (strip || loaded || assets.failure(t)) {
        result.match = 'asset';
        const users = strip ? all.filter(h => h.frame >= strip.first && h.frame < strip.first + strip.count) : [];
        const a: InspectedAsset = { key: t, kind: strip ? 'image' : loaded?.kind ?? 'unknown', users: users.map(h => h.id) };
        if (strip) { const f = assets.frame(t); a.frames = { first: strip.first, count: strip.count, width: f.width, height: f.height }; }
        const why = assets.failure(t); if (why) a.failed = why;
        result.asset = a;
        result.objects = users.map(h => describe(src, h, defs));
        return result;
    }
    if (defs.some(d => d.name === t)) { result.match = 'pack'; packStates(t); return result; }
    // A word that starts ids without being a whole prefix of them, `truck` for truck-semi and truck-delivery.
    const started = all.filter(h => h.id.startsWith(t));
    if (started.length) { result.match = 'object'; result.objects = started.map(h => describe(src, h, defs)); return result; }
    result.match = 'none';
    return result;
}
