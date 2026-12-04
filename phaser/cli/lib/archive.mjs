// The two archive formats the CLI touches, in plain Node so nothing depends on the machine's own `tar` or `zip`:
// reading a .tgz (the engine release) and writing a .zip (a game's source, as a hosted build keeps it).

import { deflateRawSync, gunzipSync } from 'node:zlib';
import { mkdirSync, writeFileSync, chmodSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';

/** Unpack a gzipped tar into `dest`. Regular files and folders only; any path that would land outside `dest` stops it. */
export function untgz(bytes, dest)
{
    const tar = gunzipSync(bytes);
    const root = resolve(dest);
    let longName = null;
    let pax = {};
    let files = 0;
    for (let at = 0; at + 512 <= tar.length;)
    {
        const head = tar.subarray(at, at + 512);
        if (head.every(b => b === 0)) break;
        const text = (o, n) => head.subarray(o, o + n).toString('utf8').replace(/\0.*$/s, '');
        const size = parseInt(text(124, 12).trim() || '0', 8);
        const type = String.fromCharCode(head[156] || 48);
        const body = tar.subarray(at + 512, at + 512 + size);
        at += 512 + Math.ceil(size / 512) * 512;
        if (type === 'L') { longName = body.toString('utf8').replace(/\0.*$/s, ''); continue; }
        if (type === 'x') { pax = paxRecords(body); continue; }
        if (type === 'g') continue;
        const prefix = text(345, 155);
        const name = pax.path ?? longName ?? (prefix ? `${prefix}/${text(0, 100)}` : text(0, 100));
        const mode = parseInt(text(100, 8).trim() || '644', 8);
        longName = null;
        pax = {};
        const out = resolve(root, name);
        if (out !== root && !out.startsWith(root + sep)) throw new Error(`the archive has a path outside its folder: ${name}`);
        if (type === '5') { mkdirSync(out, { recursive: true }); continue; }
        if (type !== '0' && type !== '7') continue;   // links and devices: a release has none
        mkdirSync(dirname(out), { recursive: true });
        writeFileSync(out, body);
        if (process.platform !== 'win32' && mode & 0o111) chmodSync(out, 0o755);
        files++;
    }
    return files;
}

function paxRecords(body)
{
    const out = {};
    let s = body.toString('utf8');
    while (s.length)
    {
        const sp = s.indexOf(' ');
        const len = parseInt(s.slice(0, sp), 10);
        if (!(len > 0)) break;
        const rec = s.slice(sp + 1, len - 1);
        const eq = rec.indexOf('=');
        out[rec.slice(0, eq)] = rec.slice(eq + 1);
        s = s.slice(len);
    }
    return out;
}

const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export function crc32(buf)
{
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}

/** A .zip of `entries` ([name, bytes] with `/` in names), deflated where that helps. Under 4 GB and 65,535 files. */
export function zip(entries)
{
    const locals = [];
    const centrals = [];
    let offset = 0;
    const now = new Date();
    const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    for (const [name, data] of entries)
    {
        const raw = Buffer.from(data);
        const packed = deflateRawSync(raw, { level: 9 });
        const store = packed.length >= raw.length;
        const body = store ? raw : packed;
        const fname = Buffer.from(name, 'utf8');
        const crc = crc32(raw);
        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6);
        local.writeUInt16LE(store ? 0 : 8, 8); local.writeUInt16LE(time, 10); local.writeUInt16LE(date, 12);
        local.writeUInt32LE(crc, 14); local.writeUInt32LE(body.length, 18); local.writeUInt32LE(raw.length, 22);
        local.writeUInt16LE(fname.length, 26); local.writeUInt16LE(0, 28);
        const central = Buffer.alloc(46);
        central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(0x0800, 8);
        central.writeUInt16LE(store ? 0 : 8, 10); central.writeUInt16LE(time, 12); central.writeUInt16LE(date, 14);
        central.writeUInt32LE(crc, 16); central.writeUInt32LE(body.length, 20); central.writeUInt32LE(raw.length, 24);
        central.writeUInt16LE(fname.length, 28); central.writeUInt32LE(offset, 42);
        locals.push(local, fname, body);
        centrals.push(central, fname);
        offset += local.length + fname.length + body.length;
    }
    const dir = Buffer.concat(centrals);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
    end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(offset, 16);
    return Buffer.concat([...locals, dir, end]);
}

/** Write `files` ({ name: bytes }) under `dir`: used by tests and by pack installs. */
export function writeTree(dir, files)
{
    for (const [name, bytes] of Object.entries(files))
    {
        mkdirSync(dirname(join(dir, name)), { recursive: true });
        writeFileSync(join(dir, name), bytes);
    }
}
