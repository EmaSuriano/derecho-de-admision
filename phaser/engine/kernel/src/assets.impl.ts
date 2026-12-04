/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
import type { AssetActivity, Assets, AssetsFile, FrameRef, LoadItem, LoadJob, LoadOptions, PackItem, PaintContext } from './assets.js';
import type { Hooks } from './hooks.js';

/** Where a frame's pixels are: a rect in the atlas when `tex` is 0, else in the texture of its own `tex` names (`ownTexture`). */
export interface AtlasFrame {
    /** Left edge, texture pixels. */ x: number;
    /** Top edge, texture pixels. */ y: number;
    /** Width, texture pixels. */ w: number;
    /** Height, texture pixels. */ h: number;
    /** 0 for the atlas, else the id of the texture of its own (`ownTexture(tex)`): a later atlas page, or a picture. */ tex: number;
}

/**
 * A texture beside the atlas's first page. Most are a PICTURE in a texture of its own: one too big to pack, a sheet
 * no page can hold, or an image loaded with `atlas: false`. Its frames are rects in `image`. A loaded or painted one
 * is an ImageBitmap that backends upload once; the kernel keeps it for the game's life (a lost device uploads it
 * again from here) and closes it on destroy. A live one (`addCanvas`: a render texture too big for the atlas) is a
 * canvas the backends upload again each time `version` moves. Headless, `image` is null.
 *
 * The rest are later ATLAS PAGES (`page`): when the pages before it are full, the kernel opens another canvas the
 * atlas's size and packs frames into it exactly as into the first, so the atlas never runs out. A page is live: its
 * `version` moves whenever frames land on it or are redrawn, and `takeDirtyPages()` names the regions, so a backend
 * can copy just those rather than the whole page.
 */
export interface OwnTexture {
    /** Its id, which frames name in `AtlasFrame.tex`: its position in `ownTextures` plus 1. */ readonly id: number;
    /** The key it was loaded, painted or added under; a page's is `atlas page <n>`. */ readonly key: string;
    /** Width, pixels. */ readonly width: number;
    /** Height, pixels. */ readonly height: number;
    /** The pixels: a bitmap, a live canvas, or null headless and after destroy. */ image: ImageBitmap | OffscreenCanvas | HTMLCanvasElement | null;
    /** A live canvas (`addCanvas`, or an atlas page), uploaded again whenever `version` moves. */ readonly live: boolean;
    /** Moves on every change to a live texture: a `redraw`, or frames landing on a page. */ version: number;
    /** An atlas page after the first: one mip level, frames packed like the atlas's, drawn wherever the atlas is. */ readonly page?: boolean;
}

/** One page's regions drawn since a backend last looked, from `takeDirtyPages()`. */
export interface PageDirt {
    /** The page's texture id. */ readonly tex: number;
    /** The page `version` the regions start from: a backend whose copy is at this version copies them and is then at `version`. Any other copy is uploaded whole. */ readonly since: number;
    /** The page's version once the regions are copied. */ readonly version: number;
    /** The regions, in page pixels. */ readonly rects: ReadonlyArray<AtlasFrame>;
}

/** Shelf-packer state: the free point on the current shelf, and the shelf's height so far. */
interface Shelves { shelfX: number; shelfY: number; shelfH: number }
/** One page of the atlas. Page 0 is `image` itself, texture 0; every later page is a texture of its own flagged `page`. */
interface AtlasPage extends Shelves {
    /** The texture id its frames carry: 0 for the first page. */ readonly tex: number;
    /** Its 2D context; null headless. */ readonly ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
    /** Regions drawn since a backend last looked (later pages only), and the version they start from. */ dirty: AtlasFrame[]; since: number;
}
/** Past this many regions waiting on a later page, the list is dropped and the page goes up whole: nothing is draining it, or a whole upload is cheaper. */
const PAGE_DIRT_MAX = 256;

/** Pixels per unit `paint` draws at by default: sharp on a 2× screen, the density the default `dprCap` allows. */
export const PAINT_RES = 2;
/** The longest side, in pixels, a painting is drawn at: textures stop at 8192 on most devices, and 4096 leaves room. */
const PAINT_MAX_SIDE = 4096;

/**
 * THE RULE for a loaded image: ONE frame wider or taller than this, or one that would take more than a quarter of
 * the atlas, gets a texture of its own. Past it a picture is a background or a title screen — drawn alone, so it
 * gains nothing from sharing a texture — and on the shelf packer it would open a shelf more than half a 2048 atlas
 * tall, with no room left under it for another. The quarter catches the same picture in an atlas the manifest made
 * smaller.
 */
export const OWN_TEXTURE_SIDE = 1024;

/**
 * How every image is decoded: PREMULTIPLIED, like the atlas and every sprite shader. A picture in a texture of its own
 * is uploaded from the bitmap itself, and WebGL ignores its premultiply flag for an ImageBitmap, so the bitmap has to
 * arrive that way. Drawn into the atlas canvas instead, it lands the same either way.
 */
const DECODE: ImageBitmapOptions = { premultiplyAlpha: 'premultiply' };

/** `url` with `base` in front, unless it is already absolute: a scheme (`https:`, `data:`, `blob:` …), `//host` or a root path. */
export function withBase(base: string, url: string): string {
    if (!base || /^(?:[a-z][a-z\d+.-]*:|\/)/i.test(url)) return url;
    return (base.endsWith('/') ? base : `${base}/`) + url.replace(/^\.\//, '');
}

const KINDS = new Set<string>(['image', 'sprite', 'json', 'text', 'xml', 'binary', 'audio', 'video', 'font'] satisfies ReadonlyArray<LoadItem['kind']>);
/** What the loader fetches: every item but a sprite, which becomes the image of its chosen size first. */
type Fetched = Exclude<LoadItem, { kind: 'sprite' }>;
const isFile = (source: ReadonlyArray<LoadItem> | AssetsFile): source is AssetsFile => !Array.isArray(source);
/** What a load takes from an assets file: one named pack, or every item in it. */
function fileItems(file: AssetsFile, pack: string | undefined): ReadonlyArray<PackItem> {
    const packs = file.packs ?? {};
    if (typeof packs !== 'object' || Array.isArray(packs) || Object.values(packs).some(list => !Array.isArray(list))) throw new Error('assets.load: `packs` maps each pack\'s name to a list of items');
    if (file.items !== undefined && !Array.isArray(file.items)) throw new Error('assets.load: `items` is a list of items');
    if (pack === undefined) return [...(file.items ?? []), ...Object.values(packs).flat()];
    const list = packs[pack];
    if (!list) throw new Error(`assets.load: no pack "${pack}"; the file has ${Object.keys(packs).map(n => `"${n}"`).join(', ') || 'no packs'}`);
    return list;
}
/** A pack item checked into a `LoadItem`: JSON types `kind` as a string, so a wrong one is caught here, by name. */
function packItem(it: PackItem, i: number): LoadItem {
    const where = `assets.load: item ${i}${it && typeof it.key === 'string' ? ` ("${it.key}")` : ''}`;
    if (!it || typeof it.key !== 'string' || !it.key) throw new Error(`${where} has no key`);
    if (!KINDS.has(it.kind)) throw new Error(`${where} has kind "${String(it.kind)}"; the kinds are ${[...KINDS].join(', ')}`);
    if (it.kind === 'sprite') { if (typeof it.file !== 'string' || !it.file) throw new Error(`${where} is a sprite with no file`); }
    else if (typeof it.url !== 'string' || !it.url) throw new Error(`${where} has no url`);
    if (it.kind === 'font' && typeof it['family'] !== 'string') throw new Error(`${where} is a font with no family`);
    return it as unknown as LoadItem;
}

/**
 * The loader and the atlas. The atlas is a shelf packer over square pages; frame 0 is always the white square. The
 * first page is `image`, which backends upload whenever `version` moves and patch with the regions `takeDirty()`
 * names after a `redraw`. When it is full the next strip opens another page, a live texture in `ownTextures` (see
 * `OwnTexture.page`), and so on: a game never runs out of atlas. Sources are canvases or bitmaps; a strip is N frames
 * laid out left to right in its source. Big pictures live beside the pages in `ownTextures` too; every frame shares
 * one numbering, so a frame index means one thing everywhere.
 */
export class KernelAssets implements Assets {
    /** The side of each atlas page in pixels (`GameOptions.atlas`). */
    readonly size: number;
    /** The atlas's first page; null headless without OffscreenCanvas. */
    image: OffscreenCanvas | HTMLCanvasElement | null = null;
    private ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null = null;
    /** Every frame by global index: where its pixels are. Read through `framePlace`/`frameRect`. */
    frames_: AtlasFrame[] = [];
    /** Later atlas pages and pictures in textures of their own, in the order they landed; a texture's id is its position + 1 (0 is the atlas's first page). */
    readonly ownTextures: OwnTexture[] = [];
    private strips = new Map<string, { first: number; count: number }>();
    /** A painted frame's size in units (its pixels over `paint`'s `res`), by frame index; any other frame's is its pixels. */
    private units: Array<{ w: number; h: number } | undefined> = [];
    /** The atlas's pages, first to last: a strip lands on the first with room for all of it. */
    private readonly pages: AtlasPage[] = [];
    /** The url each loaded image came from, so loading the same picture under its key again is answered from what is here. */
    private imageURLs = new Map<string, string>();
    /** Moves whenever frames are packed into the atlas's first page: a backend re-uploads `image` when it changes. */
    version = 0;
    loaded = true;
    /**
     * The PRELOAD: true until the game's first scene enters (the game clears it then). Work started now is the boot's and raises the loading screen; work started after
     * is play, and is silent unless it asks otherwise: a loading screen must never appear in the middle of play.
     */
    preloading = true;
    baseURL = '';
    /** Each named asset pack's job, so an asset pack loads once however often it is asked for. */
    private packJobs = new Map<string, LoadJob>();
    /** Regions of the first page repainted since the backend last looked (frame rects); `takeDirty()` drains them. */
    private dirty: AtlasFrame[] = [];
    /** Backend use: the regions of the atlas's first page repainted since the last call, which it re-uploads; the list empties. */
    takeDirty(): AtlasFrame[] { const d = this.dirty; this.dirty = []; return d; }
    /**
     * Backend use: the regions of each later atlas page drawn since the last call, each with the page version they
     * start from and the one they bring it to; the lists empty. A backend whose copy of a page is at `since` copies
     * the regions and is then at `version`; any other copy waits for the whole page, as a live texture does whenever
     * its `version` moves. A backend that never calls this simply uploads pages whole.
     */
    takeDirtyPages(): PageDirt[] {
        const out: PageDirt[] = [];
        for (const p of this.pages) {
            if (!p.tex || !p.dirty.length) continue;
            const version = this.ownTexture(p.tex)!.version;
            out.push({ tex: p.tex, since: p.since, version, rects: p.dirty });
            p.dirty = []; p.since = version;
        }
        return out;
    }
    private pendingJson = 0;
    /** Items asked for, and items settled (landed or failed for good), since the loader was last idle: `progress`. */
    private busyTotal = 0; private busyDone = 0;
    get progress(): number { return this.busyTotal ? Math.min(1, this.busyDone / this.busyTotal) : 1; }
    /** One piece of work settled; the last one leaves the loader idle, and the next busy spell counts from nothing. */
    private settled(items: number): void {
        this.busyDone += items;
        if (--this.pendingJson === 0) { this.loaded = true; this.busyTotal = this.busyDone = 0; }
    }
    /** The hooks to emit load events on; set by the game. */
    hooks: Hooks | null = null;
    /**
     * The fetch `load` uses. Null when there is no document, so a headless run resolves every item BLANK
     * rather than reaching the network — a replay must be deterministic and must not depend on a server
     * being up.
     *
     * `globalThis.__aeHeadlessFetch` overrides that, and exists for one caller: a test harness that can
     * serve the project's own asset files off disk. Without it a replay of a model-loading game exercises
     * only the code path that gives up on loading, which is the opposite of a test. It is deliberately a
     * global rather than an option, because loading usually happens at module scope — before anyone has a
     * game object to configure.
     */
    fetchImpl: ((url: string, init?: { signal?: AbortSignal }) => Promise<Response>) | null =
        (globalThis as { __aeHeadlessFetch?: (url: string, init?: { signal?: AbortSignal }) => Promise<Response> }).__aeHeadlessFetch
        ?? (typeof fetch === 'function' && typeof document !== 'undefined' ? (u, i) => fetch(u, i) : null);
    private store = new Map<string, { kind: LoadItem['kind']; value: unknown }>();
    private urlCache = new Map<string, Promise<unknown>>();

    constructor(size = 2048) {
        this.size = size;
        if (typeof OffscreenCanvas !== 'undefined') this.image = new OffscreenCanvas(size, size);
        else if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = c.height = size; this.image = c; }
        if (this.image) this.ctx = this.image.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;
        this.pages.push({ tex: 0, ctx: this.ctx, shelfX: 1, shelfY: 1, shelfH: 0, dirty: [], since: 0 });
        // frame 0: the white square (1x1, sampled with a half-texel inset by backends)
        const f = this.place(4, 4, 1)![0]!;
        this.ctx?.clearRect(f.x, f.y, f.w, f.h);
        if (this.ctx) { this.ctx.fillStyle = '#fff'; this.ctx.fillRect(f.x, f.y, f.w, f.h); }
        this.frames_.push(f);
        this.strips.set('white', { first: 0, count: 1 });
    }

    addStrip(key: string, src: CanvasImageSource | null, fw: number, fh: number, count?: number): number {
        // count omitted: derive it from the sheet — a 128px-wide sheet of 32px frames is 4 frames, not 1.
        if (count === undefined) { const w = (src as { width?: number } | null)?.width; count = w && w >= fw ? Math.floor(w / fw) : 1; }
        return this.addSheet(key, src, fw, fh, count, 1);
    }
    addGrid(key: string, src: CanvasImageSource | null, fw: number, fh: number, cols: number, rows: number): number {
        return this.addSheet(key, src, fw, fh, cols, rows);
    }
    addStrips(items: ReadonlyArray<{ key: string; src: CanvasImageSource | null; w: number; h: number; count?: number }>): number[] {
        const counts = items.map(it => it.count ?? (() => { const w = (it.src as { width?: number } | null)?.width; return w && w >= it.w ? Math.floor(w / it.w) : 1; })());
        // Those not already here at the same shape go onto one page together, if one can hold them all.
        const fresh = items.map((it, i) => (this.strips.has(it.key) && this.again(it.key, it.w, it.h, counts[i]!) ? -1 : i)).filter(i => i >= 0);
        const shapes = fresh.map(i => ({ w: items[i]!.w, h: items[i]!.h, count: counts[i]! }));
        const fits = (at: Shelves): boolean => { const s = { ...at }; for (const p of shapes) { const r = this.plan(s, p.w, p.h, p.count); if (!r) return false; s.shelfX = r.x; s.shelfY = r.y; s.shelfH = r.shelf; } return true; };
        if (shapes.length > 1) {
            const page = this.pages.find(fits) ?? (fits({ shelfX: 1, shelfY: 1, shelfH: 0 }) ? this.openPage() : null);
            if (page) this.only = page;
        }
        try { return items.map((it, i) => this.addSheet(it.key, it.src, it.w, it.h, counts[i]!, 1)); }
        finally { this.only = null; }
    }
    /** While `addStrips` places a set that fits one page together, the page every placement goes on. */
    private only: AtlasPage | null = null;
    /**
     * `cols`×`rows` frames of `fw`×`fh` from `src`, row-major, onto the first atlas page with room for all of them,
     * opening a page when none has. The same key again with the same shape (a scene that adds its art every time it
     * enters) repaints the frames it has, keeping their indices; another shape takes new frames and the key moves to
     * them. A sheet no empty page could hold gets a texture of its own. Never throws for want of room.
     */
    private addSheet(key: string, src: CanvasImageSource | null, fw: number, fh: number, cols: number, rows: number): number {
        const count = cols * rows, at = (i: number): [number, number] => [(i % cols) * fw, Math.floor(i / cols) * fh];
        const again = this.again(key, fw, fh, count);
        if (again) { this.repaint(again.first, count, src, at); for (let i = 0; i < count; i++) this.units[again.first + i] = undefined; return again.first; }
        const rects = this.place(fw, fh, count);
        if (!rects) return this.ownSheet(key, src, fw, fh, count, at);
        const first = this.frames_.length;
        rects.forEach((f, i) => { const [x, y] = at(i); this.drawFrame(f, src, x, y); this.frames_.push(f); });
        this.landed(rects);
        this.strips.set(key, { first, count });
        for (let i = 0; i < count; i++) this.units[first + i] = undefined;
        return first;
    }
    /**
     * The picture already under `key` that a new one of `count` frames of `w`×`h` pixels can repaint in place: same
     * frame count and size, on an atlas page. Null when there is none, or it is another shape or a picture in a
     * texture of its own (the new one then takes new frames). The white square is the engine's and cannot be replaced.
     */
    private again(key: string, w: number, h: number, count: number): { first: number; count: number } | null {
        const s = this.strips.get(key);
        if (!s) return null;
        if (key === 'white') throw new Error('assets: there is already a picture called "white" (the engine\'s own white square, which a sprite with no picture shows); give this one another name');
        if (s.count !== count) return null;
        for (let i = 0; i < count; i++) {
            const f = this.frames_[s.first + i]!;
            if (f.w !== w || f.h !== h || (f.tex && !this.ownTexture(f.tex)?.page)) return null;
        }
        return s;
    }
    /** Repaint `count` frames from `first` in place from `src` (frame i at `at(i)`), each region marked for the backends. */
    private repaint(first: number, count: number, src: CanvasImageSource | null, at: (i: number) => [number, number]): void {
        for (let i = 0; i < count; i++) { const f = this.frames_[first + i]!; const [x, y] = at(i); this.drawFrame(f, src, x, y); this.touched(f); }
    }
    /** Draw `src` from (`sx`, `sy`) into frame `f`'s rect on its atlas page, clearing it first; a null `src` leaves it clear. */
    private drawFrame(f: AtlasFrame, src: CanvasImageSource | null, sx: number, sy: number): void {
        const ctx = this.pages.find(p => p.tex === f.tex)?.ctx;
        if (!ctx) return;
        ctx.clearRect(f.x, f.y, f.w, f.h);
        if (src) ctx.drawImage(src, sx, sy, f.w, f.h, f.x, f.y, f.w, f.h);
    }
    /** New frames are on their page: the first page's version moves (a backend uploads it again); a later page's moves too, with the regions named. */
    private landed(rects: ReadonlyArray<AtlasFrame>): void {
        const tex = rects[0]?.tex ?? 0;
        if (!tex) { this.version++; return; }
        for (const f of rects) this.touched(f);
    }
    /** One region of an atlas page redrawn: the first page's goes to `takeDirty`, a later page's to `takeDirtyPages` and moves its version. */
    private touched(f: AtlasFrame): void {
        if (!f.tex) { this.dirty.push(f); return; }
        const page = this.pages.find(p => p.tex === f.tex), t = this.ownTexture(f.tex);
        if (!page || !t) return;
        t.version++;
        if (page.dirty.length >= PAGE_DIRT_MAX) { page.dirty = []; page.since = t.version; }
        else page.dirty.push(f);
    }
    /**
     * A sheet no empty atlas page can hold (a frame wider or taller than a page, or more frames than one holds) in a
     * texture of its own, copied from `src` in rows no wider than `PAINT_MAX_SIDE`, so the caller keeps its canvas.
     * Headless, or with a null `src`, its frames are registered blank, with the same indices and sizes.
     */
    private ownSheet(key: string, src: CanvasImageSource | null, fw: number, fh: number, count: number, at: (i: number) => [number, number]): number {
        const cols = Math.max(1, Math.min(count, Math.floor(PAINT_MAX_SIDE / fw))), rows = Math.ceil(count / cols);
        const width = Math.ceil(fw * cols), height = Math.ceil(fh * rows);
        const canvas = typeof OffscreenCanvas === 'undefined' ? null : new OffscreenCanvas(width, height);
        const g = src ? canvas?.getContext('2d') ?? null : null;
        const tex: OwnTexture = { id: this.ownTextures.length + 1, key, width, height, image: canvas, live: false, version: 1 };
        this.ownTextures.push(tex);
        const first = this.frames_.length;
        for (let i = 0; i < count; i++) {
            const x = (i % cols) * fw, y = Math.floor(i / cols) * fh;
            if (g) { const [sx, sy] = at(i); g.drawImage(src!, sx, sy, fw, fh, x, y, fw, fh); }
            this.frames_.push({ x, y, w: fw, h: fh, tex: tex.id });
            this.units[first + i] = undefined;
        }
        this.strips.set(key, { first, count });
        return first;
    }
    paint(key: string, w: number, h: number, draw: (ctx: PaintContext, frame: number) => void, opts: { frames?: number; res?: number } = {}): number {
        if (!(w > 0) || !(h > 0) || !Number.isFinite(w) || !Number.isFinite(h)) throw new Error(`paint "${key}": width and height must be numbers above 0, got ${w}×${h}`);
        if (opts.res !== undefined && !(opts.res > 0 && Number.isFinite(opts.res))) throw new Error(`paint "${key}": res must be a number above 0, got ${opts.res}`);
        if (key === 'white') throw new Error('paint "white": there is already a picture called "white" (the engine\'s own white square, which a sprite with no picture shows); give this one another name');
        const frames = Math.max(1, Math.floor(opts.frames ?? 1));
        w = Math.ceil(w); h = Math.ceil(h);
        // Drawn at PAINT_RES pixels a unit so it stays sharp on a high-density screen, and sized in units, so a
        // sprite showing it is w×h. A painting too big for a texture at that density is drawn at what fits.
        const res = Math.min(opts.res ?? PAINT_RES, PAINT_MAX_SIDE / Math.max(w, h));
        const pw = Math.max(1, Math.round(w * res)), ph = Math.max(1, Math.round(h * res));
        // The frames in rows no wider than PAINT_MAX_SIDE, so a long strip of big frames stays a texture a GPU takes.
        const cols = Math.max(1, Math.min(frames, Math.floor(PAINT_MAX_SIDE / pw))), rows = Math.ceil(frames / cols);
        const at = (i: number): [number, number] => [(i % cols) * pw, Math.floor(i / cols) * ph];
        // Headless (no OffscreenCanvas) the frames are registered blank, as for any picture: same indices, same sizes.
        const canvas = typeof OffscreenCanvas === 'undefined' ? null : new OffscreenCanvas(pw * cols, ph * rows);
        const g = canvas?.getContext('2d') ?? null;
        if (g) for (let i = 0; i < frames; i++) {
            const [x, y] = at(i);
            g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, pw, ph); g.clip(); g.scale(pw / w, ph / h);
            g.lineJoin = 'round'; g.lineCap = 'round';
            draw(g as PaintContext, i);
            g.restore();
        }
        // The same name painted again at the same size (a scene that paints its art every time it enters) repaints
        // the frames it has, so the indices a game holds stay good and nothing piles up in the atlas.
        const again = this.again(key, pw, ph, frames);
        if (again) {
            this.repaint(again.first, frames, canvas, at);
            for (let i = 0; i < frames; i++) this.units[again.first + i] = { w, h };
            return again.first;
        }
        // On an atlas page while it fits one, opening another when the pages are full. A big painting (a sky, a
        // parallax layer), or more frames than a page holds, gets a texture of its own, as a big loaded image does: a
        // game never has to size the atlas for its art.
        const first = this.frames_.length;
        const rects = this.isPicture(pw, ph) ? null : this.place(pw, ph, frames);
        if (!rects) {
            const bitmap = canvas && typeof canvas.transferToImageBitmap === 'function' ? canvas.transferToImageBitmap() : null;
            const tex: OwnTexture = { id: this.ownTextures.length + 1, key, width: pw * cols, height: ph * rows, image: bitmap, live: false, version: 1 };
            this.ownTextures.push(tex);
            for (let i = 0; i < frames; i++) { const [x, y] = at(i); this.frames_.push({ x, y, w: pw, h: ph, tex: tex.id }); }
        } else {
            rects.forEach((f, i) => { const [x, y] = at(i); this.drawFrame(f, canvas, x, y); this.frames_.push(f); });
            this.landed(rects);
        }
        this.strips.set(key, { first, count: frames });
        for (let i = 0; i < frames; i++) this.units[first + i] = { w, h };
        return first;
    }
    pixels(key: string, rows: ReadonlyArray<string>, palette: Readonly<Record<string, string>>, scale = 1): number {
        const cells = rows.map(r => [...r]);
        const w = Math.max(1, ...cells.map(r => r.length)), h = Math.max(1, cells.length);
        if (!(scale > 0)) throw new Error(`pixels "${key}": scale must be above 0, got ${scale}`);
        return this.paint(key, w * scale, h * scale, g => {
            cells.forEach((row, y) => row.forEach((ch, x) => {
                const colour = Object.hasOwn(palette, ch) ? palette[ch] : undefined;
                if (colour) { g.fillStyle = colour; g.fillRect(x * scale, y * scale, scale, scale); }
            }));
        });
    }
    /**
     * Register a decoded image under `key`, by THE RULE (`OWN_TEXTURE_SIDE`): on an atlas page, or in a texture of its
     * own. One frame goes by its size; a sheet goes on a page unless no empty page could hold it. `atlas` overrides
     * both: `true` packs even a picture on a page (still a texture of its own if it is bigger than a page). The bitmap
     * is closed once it has been copied onto a page and kept when it becomes a texture. A key already used is
     * replaced: repainted in place when the new image is the same shape on a page, else moved to new frames.
     */
    private addImage(key: string, src: ImageBitmap | null, fw: number, fh: number, cols: number, rows: number, atlas?: boolean): number {
        const count = cols * rows;
        // A sheet no empty page could hold keeps its bitmap as its texture, laid out as the file has it.
        const own = atlas === false || (atlas === undefined && count === 1 && this.isPicture(fw, fh))
            || (!this.again(key, fw, fh, count) && !this.fits(fw, fh, count));
        if (!own) { try { return this.addGrid(key, src, fw, fh, cols, rows); } finally { src?.close(); } }
        if (key === 'white') { src?.close(); this.again(key, fw, fh, count); }
        // Headless there is no bitmap: the texture is the grid the item declared, so every frame rect is the same as
        // it would be with one — a replay holds the same indices and sizes as the browser it recorded.
        const tex: OwnTexture = { id: this.ownTextures.length + 1, key, width: src?.width ?? fw * cols, height: src?.height ?? fh * rows, image: src, live: false, version: 1 };
        this.ownTextures.push(tex);
        const first = this.frames_.length;
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) this.frames_.push({ x: c * fw, y: r * fh, w: fw, h: fh, tex: tex.id });
        this.strips.set(key, { first, count });
        return first;
    }
    addCanvas(key: string, canvas: OffscreenCanvas | null, w: number, h: number): number {
        if (key === 'white') this.again(key, w, h, 1);
        w = Math.max(1, Math.ceil(w)); h = Math.max(1, Math.ceil(h));
        const tex: OwnTexture = { id: this.ownTextures.length + 1, key, width: w, height: h, image: canvas, live: true, version: 1 };
        this.ownTextures.push(tex);
        const first = this.frames_.length;
        this.frames_.push({ x: 0, y: 0, w, h, tex: tex.id });
        this.strips.set(key, { first, count: 1 });
        return first;
    }
    /** Is one frame of `w`×`h` a picture rather than a sprite — past `OWN_TEXTURE_SIDE` on a side, or over a quarter of the atlas? */
    isPicture(w: number, h: number): boolean { return w > OWN_TEXTURE_SIDE || h > OWN_TEXTURE_SIDE || w * h > this.size * this.size / 4; }
    /** A texture of its own by id (`AtlasFrame.tex`); null for 0, the atlas. */
    ownTexture(id: number): OwnTexture | null { return this.ownTextures[id - 1] ?? null; }
    /** Release every texture of its own's bitmap. The game calls this on destroy, after the backends have freed their GPU copies. */
    dispose(): void { for (const t of this.ownTextures) { if (t.image && 'close' in t.image) t.image.close(); t.image = null; } }
    track<T>(key: string, work: () => Promise<T>, opts: Pick<LoadOptions, 'silent'> = {}): Promise<T> {
        let finished = false, loaded = 0;
        const failed: { key: string; url: string; error: string }[] = [];
        let settle!: () => void;
        const done = new Promise<void>(resolve => { settle = resolve; });
        const job: AssetActivity = {
            total: 1, aborted: false, done,
            get loaded() { return loaded; }, get finished() { return finished; },
            get progress() { return finished ? 1 : 0; }, get current() { return finished ? null : key; },
            get failed() { return failed; },
        };
        this.pendingJson++; this.loaded = false; this.busyTotal++;
        this.hooks?.emit('assets.activity', { job, silent: opts.silent ?? !this.preloading });
        let result: Promise<T>;
        try { result = work(); } catch (error) { result = Promise.reject(error); }
        return Promise.resolve(result).then(value => { loaded = 1; return value; }, error => {
            failed.push({ key, url: key, error: error instanceof Error ? error.message : String(error) });
            throw error;
        }).finally(() => {
            finished = true;
            this.settled(1);
            settle();
        });
    }
    async loadImage(key: string, path: string, fw: number, fh: number, opts: { cols: number; rows: number }): Promise<{ first: number; count: number }> {
        const url = withBase(this.baseURL, path);
        return this.track(key, async () => {
            let src: ImageBitmap | null = null;
            if (typeof createImageBitmap === 'function' && typeof fetch === 'function' && this.ctx) {
                try { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status}`); src = await createImageBitmap(await r.blob(), DECODE); }
                catch (e) { if (typeof document !== 'undefined') throw new Error(`assets: image ${url} failed (${(e as Error).message})`); }   // in a browser a missing file is a fault; headless it is expected
            }
            if (src) { const w = src.width, h = src.height; if (w < opts.cols * fw || h < opts.rows * fh) { src.close(); throw new Error(`assets: image ${url} is ${w}×${h}, too small for ${opts.cols}×${opts.rows} frames of ${fw}×${fh}`); } }
            const first = this.addImage(key, src, fw, fh, opts.cols, opts.rows);
            return { first, count: opts.cols * opts.rows };
        });
    }
    redraw(frame: number, src: CanvasImageSource): void {
        const f = this.frames_[frame]; if (!f) throw new Error(`assets: redraw of unknown frame ${frame}`);
        if (f.tex) {
            const t = this.ownTexture(f.tex)!;
            // A frame on a later atlas page: just its region, as on the first.
            if (t.page) { this.drawFrame(f, src, 0, 0); this.touched(f); return; }
            if (!t.live) throw new Error(`assets: redraw of frame ${frame} — it is "${t.key}", a picture in a texture of its own, and redraw paints atlas frames and live canvases (a render texture, a video)`);
            if (src !== t.image && t.image && 'getContext' in t.image) { const g = t.image.getContext('2d')!; g.clearRect(0, 0, t.width, t.height); g.drawImage(src, 0, 0, t.width, t.height, 0, 0, t.width, t.height); }
            t.version++;
            return;
        }
        if (this.ctx) { this.ctx.clearRect(f.x, f.y, f.w, f.h); this.ctx.drawImage(src, 0, 0, f.w, f.h, f.x, f.y, f.w, f.h); }
        this.dirty.push(f);
    }
    /**
     * Where `count` frames of `w`×`h` would go on shelves in state `at`, without moving them: null when they do not
     * fit. Planning first is what keeps a strip on one page rather than half on each, and lets a frame wider than a
     * page go to a texture of its own rather than hang off the page's edge.
     */
    private plan(at: Shelves, w: number, h: number, count: number): { rects: AtlasFrame[]; x: number; y: number; shelf: number } | null {
        const pad = 1, rects: AtlasFrame[] = [];
        let x = at.shelfX, y = at.shelfY, shelf = at.shelfH;
        for (let i = 0; i < count; i++) {
            if (x + w + pad > this.size) { x = 1; y += shelf + pad; shelf = 0; }
            if (x + w + pad > this.size || y + h + pad > this.size) return null;
            rects.push({ x, y, w, h, tex: 0 });
            x += w + pad; shelf = Math.max(shelf, h);
        }
        return { rects, x, y, shelf };
    }
    /**
     * Place `count` frames of `w`×`h` on the first atlas page with room for all of them, opening a new page when none
     * has: the atlas never fills. Null only when they would not fit even an empty page; the caller then gives them a
     * texture of their own.
     */
    private place(w: number, h: number, count: number): AtlasFrame[] | null {
        let page = this.only && this.plan(this.only, w, h, count) ? this.only : this.pages.find(p => this.plan(p, w, h, count));
        if (!page) {
            if (!this.plan({ shelfX: 1, shelfY: 1, shelfH: 0 }, w, h, count)) return null;
            page = this.openPage();
        }
        const p = this.plan(page, w, h, count)!;
        page.shelfX = p.x; page.shelfY = p.y; page.shelfH = p.shelf;
        for (const r of p.rects) r.tex = page.tex;
        return p.rects;
    }
    /**
     * Another atlas page, the size of the first: a canvas (none headless, where frames are registered blank as
     * everywhere) in a live texture flagged `page`, which every backend draws from as it draws any texture of its own.
     */
    private openPage(): AtlasPage {
        const image: OffscreenCanvas | HTMLCanvasElement | null = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(this.size, this.size)
            : typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: this.size, height: this.size }) : null;
        const ctx = (image?.getContext('2d') ?? null) as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
        const n = this.pages.length;
        const tex: OwnTexture = { id: this.ownTextures.length + 1, key: `atlas page ${n}`, width: this.size, height: this.size, image, live: true, version: 1, page: true };
        this.ownTextures.push(tex);
        const page: AtlasPage = { tex: tex.id, ctx, shelfX: 1, shelfY: 1, shelfH: 0, dirty: [], since: tex.version };
        this.pages.push(page);
        return page;
    }
    /** Would `count` frames of `w`×`h` go on a page: one there now, or an empty one? */
    private fits(w: number, h: number, count: number): boolean {
        return this.pages.some(p => this.plan(p, w, h, count)) || !!this.plan({ shelfX: 1, shelfY: 1, shelfH: 0 }, w, h, count);
    }
    /** How many atlas pages there are: 1 until the first fills. */
    get pageCount(): number { return this.pages.length; }

    /** Keys whose load failed for good, and why. Cleared for a key that later lands. */
    private failures = new Map<string, string>();
    failure(key: string): string | null { return this.failures.get(key) ?? null; }
    /** Every file that failed for good, with why: for an inspector. */
    failedItems(): { key: string; error: string }[] { return [...this.failures].map(([key, error]) => ({ key, error })); }
    /**
     * The tail of a "no such key" message. A key that FAILED to load and a key that was never asked for are
     * different problems — one is a typo, the other is an atlas that filled up or a 404 — and a message that
     * cannot tell them apart sends you looking in the wrong place.
     */
    private why(key: string): string {
        const f = this.failures.get(key);
        return f ? ` — it FAILED to load: ${f}` : '';
    }

    frames(key: string): number {
        const k = this.strips.get(key);
        if (!k) throw new Error(`assets: no strip "${key}"${this.why(key)} (have: ${[...this.strips.keys()].join(', ')})`);
        return k.first;
    }
    frame(key: string, offset = 0): FrameRef {
        const i = this.frames(key) + offset; const f = this.frames_[i]!;
        return { index: i, width: f.w, height: f.h };
    }
    /** Where a frame's pixels are: `tex` 0 the atlas, else `ownTexture(tex)`, with the rect in that texture's pixels. What a backend draws from. */
    framePlace(index: number): AtlasFrame { return this.frames_[index] ?? this.frames_[0]!; }
    /** Textures of their own that something asked for as atlas rects, warned about once each. */
    private warnedOwn = new Set<number>();
    /**
     * A frame's rect ON THE ATLAS'S FIRST PAGE, for a pass that samples only that texture. A frame anywhere else (a
     * later atlas page, or a picture in a texture of its own) has no such rect: it answers the white square and says
     * so once, naming the texture, rather than handing back a rect that samples whatever happens to sit in that
     * corner of the first page. A pass that binds the texture a frame is in (`framePlace(i).tex`, and the backend's
     * `textureOf`) draws every frame, and the engine's own passes do.
     */
    frameRect(index: number): AtlasFrame {
        const f = this.frames_[index];
        if (!f) return this.frames_[0]!;
        if (!f.tex) return f;
        if (!this.warnedOwn.has(f.tex)) {
            this.warnedOwn.add(f.tex);
            const t = this.ownTexture(f.tex), s = this.stripOf(index);
            console.error(t?.page
                ? `assets: "${s?.key}" is on ${t.key}, and something that draws only from the atlas's first page asked for it, so it shows as a white square. Sprites draw it as it is; the pass that asked needs to bind the frame's texture (framePlace(i).tex)`
                : `assets: "${t?.key}" (${t?.width}×${t?.height}) is in a texture of its own, and something that draws only from the atlas asked for it, so it shows as a white square. Sprites draw it as it is; for anything else load it with atlas: true`);
        }
        return this.frames_[0]!;
    }
    /** A frame's size in units: its pixels, less the extra density of a painted one. What a sprite showing it is sized by. */
    sizeOf(index: number): { w: number; h: number } | null {
        const f = this.frames_[index]; if (!f) return null;
        return this.units[index] ?? { w: f.w, h: f.h };
    }
    /** Which strip a frame index belongs to. */
    stripOf(index: number): { key: string; first: number; count: number } | null {
        for (const [key, s] of this.strips) if (index >= s.first && index < s.first + s.count) return { key, ...s };
        return null;
    }
    /** A strip by key, or undefined: `strip` without the throw, for an inspector. */
    stripInfo(key: string): { first: number; count: number } | undefined { return this.strips.get(key); }
    strip(key: string): { first: number; count: number } { const s = this.strips.get(key); if (!s) throw new Error(`assets: no strip "${key}"${this.why(key)}`); return s; }
    /** How many frames exist, atlas and own textures together. */
    get frameCount(): number { return this.frames_.length; }

    async json<T>(path: string): Promise<T> {
        return this.track(path, async () => { const r = await fetch(path); if (!r.ok) throw new Error(`assets: ${path} → ${r.status}`); return (await r.json()) as T; });
    }

    // ---- the loader ----
    get<T = unknown>(key: string): T { const e = this.store.get(key); if (!e) throw new Error(`assets: nothing loaded as "${key}"${this.why(key)} (loaded: ${[...this.store.keys()].join(', ') || 'nothing'})`); return e.value as T; }
    has(key: string): boolean { return this.store.has(key); }
    get keys(): ReadonlyArray<{ key: string; kind: LoadItem['kind'] }> { return [...this.store].map(([key, e]) => ({ key, kind: e.kind })); }
    load(source: ReadonlyArray<LoadItem> | AssetsFile, opts: LoadOptions = {}): LoadJob {
        if (opts.pack !== undefined) {
            if (!isFile(source)) throw new Error('assets.load: `pack` names a pack of an assets file; a list has no packs');
            const had = this.packJobs.get(opts.pack);
            if (had) return had;   // a pack loads once: asking again, while it loads or after, waits on the same job
        }
        const base = opts.baseURL ?? (isFile(source) ? source.baseURL : undefined) ?? this.baseURL;
        const spriteSize = opts.spriteSize ?? (isFile(source) ? source.spriteSize : undefined) ?? 256;
        const items = (isFile(source) ? fileItems(source, opts.pack).map(packItem) : source).map((it): Fetched => {
            if (it.kind === 'sprite') {
                const size = it.size ?? spriteSize;
                if (!Number.isInteger(size) || size <= 0) throw new Error(`assets.load: sprite "${it.key}" has size ${String(size)}; a size is a whole number of pixels, like 128`);
                return { kind: 'image', key: it.key, url: withBase(base, `${it.file}-${size}.webp`), ...(it.atlas !== undefined ? { atlas: it.atlas } : {}) };
            }
            if (!('url' in it)) return it;
            const url = withBase(base, it.url);
            return url === it.url ? it : { ...it, url };
        });
        const retries = opts.retries ?? 2, retryDelay = opts.retryDelay ?? 0.5, concurrency = Math.max(1, opts.concurrency ?? 6);
        const seen = new Set<string>(); for (const it of items) { if (seen.has(it.key)) throw new Error(`assets.load: key "${it.key}" listed twice`); seen.add(it.key); }
        const total = items.length, failed: { key: string; url: string; error: string }[] = [], inFlight: Fetched[] = [];
        let loaded = 0, finished = false, aborted = false, next = 0; const t0 = Date.now(), controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        let resolveDone: () => void = () => {};
        const donePromise = new Promise<void>(r => { resolveDone = r; });
        const packs = opts.pack !== undefined ? [opts.pack] : isFile(source) ? Object.keys(source.packs ?? {}).filter(name => !this.packJobs.has(name)) : [];
        const job: LoadJob = {
            get progress() { return total ? (loaded + failed.length) / total : 1; }, get loaded() { return loaded; }, total, get current() { return inFlight[0]?.key ?? null; },
            get failed() { return failed; }, get finished() { return finished; }, get ok() { return finished && !aborted && failed.length === 0; }, get aborted() { return aborted; },
            get elapsed() { return (Date.now() - t0) / 1000; }, done: donePromise, then: (ok, err) => donePromise.then(ok, err), abort: () => { if (finished) return; aborted = true; controller?.abort(); finish(); },
            retry: () => {
                if (!finished || !failed.length) return null;
                // The items as they were fetched: their urls already carry the base, and a sprite is already its size.
                const { pack: _pack, ...same } = opts;
                const again = this.load(failed.map(f => items.find(it => it.key === f.key)!), { ...same, baseURL: '' });
                for (const name of packs) if (this.packJobs.get(name) === job) this.packJobs.set(name, again);
                return again;
            },
        };
        for (const name of packs) this.packJobs.set(name, job);
        const finish = (): void => {
            if (finished) return;
            finished = true;
            // Items an abort never started count as settled, so the loader's progress still reaches 1.
            this.settled(total - loaded - failed.length);
            // LOUD ON ITS OWN. A caller that awaits `done` and never reads `failed` otherwise sees nothing at
            // all, and the load surfaces frames later as "no strip x" from somewhere else entirely.
            for (const f of failed) console.warn(`assets: "${f.key}" failed to load from ${f.url} — ${f.error}`);
            this.hooks?.emit('assets.loadDone', { loaded, failed: failed.length, aborted });
            resolveDone();
        };
        this.pendingJson++; this.loaded = false; this.busyTotal += total;
        this.hooks?.emit('assets.loadStart', { total });
        this.hooks?.emit('assets.activity', { job, silent: opts.silent ?? !this.preloading });
        if (!total) { finish(); return job; }
        const one = async (it: Fetched): Promise<void> => {
            for (let attempt = 1; ; attempt++) {
                if (aborted) return;
                try {
                    const value = await this.fetchItem(it, controller?.signal);
                    // READY, NOT DOWNLOADED: a pack that has to decode the bytes (audio) does it inside the job, so
                    // the bar, `await job` and the preload all cover it and the first use never waits on it.
                    await this.hooks?.emitAsync('assets.prepare', { item: it, value });
                    this.store.set(it.key, { kind: it.kind, value }); this.failures.delete(it.key); loaded++; this.busyDone++; this.hooks?.emit('assets.itemLoaded', { key: it.key, loaded, total }); return;
                }
                catch (e) {
                    if (aborted) return;
                    const final = attempt > retries, error = e instanceof Error ? e.message : String(e);
                    // A drawn image has no url; name it by its key so the failure still says which item.
                    const url = (it as { url?: string }).url ?? `(drawn:${it.key})`;
                    this.hooks?.emit('assets.itemFailed', { key: it.key, url, attempt, final, error });
                    if (final) { failed.push({ key: it.key, url, error }); this.failures.set(it.key, error); this.busyDone++; if (opts.abortOnFail) job.abort(); return; }
                    this.urlCache.delete(url);
                    await new Promise(r => setTimeout(r, retryDelay * 1000 * 2 ** (attempt - 1)));
                }
            }
        };
        const pump = (): void => {
            while (!aborted && next < total && inFlight.length < concurrency) {
                const it = items[next++]!; inFlight.push(it);
                void one(it).finally(() => { const i = inFlight.indexOf(it); if (i >= 0) inFlight.splice(i, 1); if (loaded + failed.length >= total) finish(); else pump(); });
            }
        };
        pump();
        return job;
    }
    /** Fetch and decode one item; memoised by URL (two keys on one URL fetch once). Headless: blank values, images registered empty. */
    private async fetchItem(it: Fetched, signal?: AbortSignal): Promise<unknown> {
        const fetchImpl = this.fetchImpl;
        const raw = async (url: string, as: 'json' | 'text' | 'binary' | 'blob'): Promise<unknown> => {
            if (!fetchImpl) return as === 'json' ? null : as === 'text' ? '' : as === 'binary' ? new ArrayBuffer(0) : null;
            const key = `${as}:${url}`; let p = this.urlCache.get(key);
            if (!p) { p = (async () => { const r = await fetchImpl(url, signal ? { signal } : undefined); if (!r.ok) throw new Error(`${url} → ${r.status}`); return as === 'json' ? r.json() : as === 'text' ? r.text() : as === 'binary' ? r.arrayBuffer() : r.blob(); })(); this.urlCache.set(key, p); p.catch(() => this.urlCache.delete(key)); }
            return p;
        };
        switch (it.kind) {
            case 'json': return raw(it.url, 'json');
            case 'text': return raw(it.url, 'text');
            case 'xml': { const t = (await raw(it.url, 'text')) as string; return typeof DOMParser !== 'undefined' ? new DOMParser().parseFromString(t, 'application/xml') : t; }
            case 'binary': case 'audio': return raw(it.url, 'binary');
            case 'image': {
                // THE SAME PICTURE AGAIN (a scene that loads its art every time it enters) is answered from what is
                // here. Another file, or a drawing, under a key in use replaces that picture: in place when it is the
                // same shape on an atlas page, so the frame indices a game holds stay good.
                const url = (it as { url?: string }).url;
                const had = this.store.get(it.key);
                if (had && had.kind !== 'image') throw new Error(`assets: "${it.key}" is already loaded as ${had.kind}`);
                if (had && url !== undefined && this.imageURLs.get(it.key) === url && this.strips.has(it.key)) return had.value;
                let src: ImageBitmap | null = null, w = it.w ?? 0, h = it.h ?? 0;
                const draw = (it as { draw?: () => CanvasImageSource | ImageData }).draw;
                if (draw) {
                    // Called only where there is a canvas to draw on; headless the grid is still reserved,
                    // so every frame index the game holds stays valid. It goes through createImageBitmap
                    // like a fetched PNG, so both land by one path rather than two.
                    if (typeof createImageBitmap !== 'undefined') { src = await createImageBitmap(draw() as ImageBitmapSource, DECODE); if (!w) w = src.width; if (!h) h = src.height; }
                } else if (fetchImpl && typeof createImageBitmap !== 'undefined') { const blob = (await raw((it as { url: string }).url, 'blob')) as Blob; src = await createImageBitmap(blob, DECODE); if (!w) w = src.width; if (!h) h = src.height; }
                const cols = it.cols ?? 1, rows = it.rows ?? 1; if (!w || !h) { w = w || 1; h = h || 1; }
                const first = this.addImage(it.key, src, w, h, cols, rows, it.atlas);
                if (url !== undefined) this.imageURLs.set(it.key, url); else this.imageURLs.delete(it.key);
                return { first, count: cols * rows };
            }
            case 'video': {
                if (!fetchImpl || typeof document === 'undefined') return null;
                return new Promise<HTMLVideoElement>((res, rej) => { const v = document.createElement('video'); v.preload = 'auto'; v.muted = true; v.playsInline = true; v.oncanplaythrough = () => res(v); v.onerror = () => rej(new Error(`${it.url} → video failed`)); v.src = it.url; v.load(); });
            }
            case 'font': {
                if (!fetchImpl || typeof FontFace === 'undefined' || typeof document === 'undefined') return null;
                const face = new FontFace(it.family, `url(${it.url})`); await face.load(); (document.fonts as unknown as { add(f: FontFace): void }).add(face); return face;
            }

        }
    }
}
