// The designer's own files, uploaded to their game on phaser.io (Your files, a Pro feature). Each file goes straight
// to storage with a link phaser.io signs, lands on the design's Your files page with a key, and comes back into the
// game as the crew's files do: game/assets.json (and design/assets.json), what each is for in design/assets.md, the
// game baked again. Every upload is checked for offensive content on phaser.io afterwards (phaser.io
// lib/gdd/uploads, rules/asset-moderation.md and v3-builds.md "Local builds").
//
//   phaser-ae upload <file|folder> […] [--key <key>] [--note "<what it's for>"] [--resize]
//   phaser-ae upload --list
//   phaser-ae upload --remove <key> […]

import { closeSync, openSync, readdirSync, readFileSync, readSync, statSync } from 'node:fs';
import { basename, isAbsolute, join, resolve } from 'node:path';
import { bringIn } from './crew.mjs';
import { siteClient } from './site.mjs';
import { bold, cyan, dim, ok, say, stop, warn } from './ui.mjs';

const MAX_BYTES = 100 * 1048576;
/* no device draws a texture past 8192 px on a side; many phones stop at 4096 (phaser.io pages/files/Model.ts) */
const MAX_EDGE = 8192;
const WARN_EDGE = 4096;
const PICTURE = /\.(png|jpe?g|webp|gif|avif|svg)$/i;
const BATCH = 20;
const size = n => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const CHECK = { checking: 'being checked', ok: 'checked', review: 'waiting for Phaser staff', none: 'not checked (fonts and other files aren\'t)' };

/** Paths as given, from where the command was typed (npm runs scripts in the folder: INIT_CWD is where it was run). */
function filesOf(paths)
{
    const base = process.env.INIT_CWD || process.cwd();
    const out = [];
    const add = (path) =>
    {
        let st;
        try { st = statSync(path); }
        catch { stop(`There is no file at ${path}.`); }
        if (st.isDirectory())
        {
            for (const name of readdirSync(path).sort()) if (!name.startsWith('.')) add(join(path, name));
            return;
        }
        if (!st.isFile()) return;
        if (st.size > MAX_BYTES) stop(`${basename(path)} is ${size(st.size)}; a file can be 100 MB at most.`);
        if (st.size === 0) stop(`${basename(path)} is empty.`);
        out.push({ path, name: basename(path), bytes: st.size });
    };
    for (const p of paths) add(isAbsolute(p) ? p : resolve(base, p));
    return out;
}

/** A picture's size from its first bytes (PNG, GIF, JPEG, WebP); null when it can't be read here (the site reads it). */
export function pictureSize(buf)
{
    const u32 = o => buf.readUInt32BE(o), u16 = o => buf.readUInt16BE(o);
    try
    {
        if (buf.length > 24 && u32(0) === 0x89504e47) return { width: u32(16), height: u32(20) };
        if (buf.length > 10 && buf.toString('latin1', 0, 3) === 'GIF') return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
        if (buf.length > 30 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP')
        {
            const chunk = buf.toString('latin1', 12, 16);
            if (chunk === 'VP8X') return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
            if (chunk === 'VP8L') { const b = buf.readUInt32LE(21); return { width: 1 + (b & 0x3fff), height: 1 + ((b >> 14) & 0x3fff) }; }
            if (chunk === 'VP8 ') return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
        }
        if (buf.length > 4 && u16(0) === 0xffd8)
        {
            for (let o = 2; o + 9 < buf.length;)
            {
                if (buf[o] !== 0xff) { o++; continue; }
                const marker = buf[o + 1];
                if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return { width: u16(o + 7), height: u16(o + 5) };
                o += 2 + u16(o + 2);
            }
        }
    }
    catch { /* a short or odd header: the site reads it */ }
    return null;
}

/** The first bytes of a file: enough for its header (a JPEG's size can sit after a big EXIF block). */
function headOf(path)
{
    const fd = openSync(path, 'r');
    try { const buf = Buffer.alloc(512 * 1024); return buf.subarray(0, readSync(fd, buf, 0, buf.length, 0)); }
    finally { closeSync(fd); }
}

async function put(u, path)
{
    const { 'Content-Length': _len, ...headers } = u.headers;
    let r;
    try { r = await fetch(u.url, { method: 'PUT', headers, body: readFileSync(path), signal: AbortSignal.timeout(600_000) }); }
    catch { stop(`${u.name} didn't upload. Check your connection and try again.`); }
    if (!r.ok) stop(`Storage refused ${u.name} (${r.status}). Try again; if it keeps happening, tell us at https://phaser.io/contact`);
}

export async function upload(project, paths, opts = {})
{
    if (!project.design) stop('This game has no design on phaser.io to hold your files: it was made before local games had one. Make a new folder with phaser-ae blank to get one.');
    const client = siteClient({ site: opts.site, project });
    const base = `/api/ae/builds/${project.run}/uploads`;

    if (opts.list)
    {
        const { files } = await client.get(base);
        if (!files.length) return say(dim('No files uploaded yet. Upload one: npm run -s upload -- <file> --note "<what it\'s for>"'));
        say(bold('Your files') + dim(' (in game/assets.json by key; npm run -s upload -- --remove <key> takes one out)'));
        for (const f of files) say(`  ${bold(f.key)}  ${f.name} ${dim(`${f.type}, ${size(f.bytes)}, ${CHECK[f.check] ?? f.check}`)}${f.note ? `\n      ${f.note}` : ''}`);
        return;
    }

    if (opts.remove)
    {
        if (!paths.length) stop('Name the keys to remove: npm run -s upload -- --remove <key> […] (npm run -s upload -- --list shows them)');
        const r = await client.post(`${base}/remove`, { keys: paths });
        ok(`Removed ${r.removed.join(', ')} from the game.`);
        return bringIn(project, r.assets);
    }

    if (!paths.length) stop('Name the files to upload: npm run -s upload -- <file|folder> [--note "<what it\'s for>"]');
    const all = filesOf(paths);
    if (!all.length) stop('There are no files there to upload.');
    /* a picture no device can draw isn't uploaded as it is: the person chooses to resize it to 4096, or leave it out */
    const files = [];
    const left = [];
    for (const f of all)
    {
        const dims = PICTURE.test(f.name) && !/\.svg$/i.test(f.name) ? pictureSize(headOf(f.path)) : null;
        f.dims = dims;
        if (!dims || Math.max(dims.width, dims.height) <= MAX_EDGE || opts.resize) { f.resize = !!(dims && opts.resize && Math.max(dims.width, dims.height) > MAX_EDGE); files.push(f); continue; }
        left.push(f);
    }
    for (const f of left) warn(`${f.name} is ${f.dims.width}×${f.dims.height}, and no device can draw a picture over ${MAX_EDGE} px on a side, so it wasn't uploaded. Ask the person whether to resize it to 4096 px (npm run -s upload -- ${f.name} --resize) or leave it out.`);
    if (left.length) process.exitCode = 2;
    if (!files.length) return;
    if (opts.key && files.length > 1) stop('--key names one file: upload the others without it (each gets a key from its name).');
    const t0 = Date.now();
    const done = [];
    let assets = null;
    for (let i = 0; i < files.length; i += BATCH)
    {
        const batch = files.slice(i, i + BATCH);
        const { uploads } = await client.post(base, { files: batch.map(f => ({ name: f.name, bytes: f.bytes, key: opts.key, note: opts.note, resize: f.resize || undefined })) });
        for (let j = 0; j < uploads.length; j++)
        {
            say(dim(`  ↑ ${batch[j].name} (${size(batch[j].bytes)})`));
            await put(uploads[j], batch[j].path);
        }
        const r = await client.post(`${base}/finish`, { ids: uploads.map(u => u.id) }, { timeout: 300_000 });
        done.push(...r.files);
        for (const x of r.refused ?? []) { warn(x.error); process.exitCode = 2; }
        assets = r.assets;
    }
    if (!done.length) return;
    ok(`Uploaded ${done.length} file${done.length === 1 ? '' : 's'} to ${bold(project.title)} on phaser.io (${Math.round((Date.now() - t0) / 1000)}s):`);
    for (const f of done) say(`  ${f.name} → ${bold(f.key)} ${dim(`(${f.type}${f.width && f.height ? `, ${f.width}×${f.height}` : ''})`)}`);
    for (const f of done.filter(x => x.type === 'image' && Math.max(x.width ?? 0, x.height ?? 0) > WARN_EDGE)) warn(`${f.key} is ${f.width}×${f.height}: over ${WARN_EDGE} px, which many phones can't draw.`);
    if (assets) await bringIn(project, assets);
    say(dim('Each file is checked on phaser.io. Use each by its key; never copy one into game/ or edit game/assets.json.'));
    if (done.some(f => f.check === 'none')) warn('Fonts and other binary files aren\'t checked, and download rather than open in a browser.');
    say(`The game's Your files page: ${cyan(`${client.site}/agent/${project.design}/your-files`)}`);
}
