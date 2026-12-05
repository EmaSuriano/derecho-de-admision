#!/usr/bin/env node
// Roll-test the gender-tagged face/hair pools: no woman may get hair-3, face-2 or face-3.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const partsPath = path.join(root, 'game/assets/art/fan/parts.json');
const parts = JSON.parse(fs.readFileSync(partsPath, 'utf8')).parts;
const ok = (p, sex) => p.sex === sex || p.sex === 'any';
const facesFor = (sex) => parts.filter((p) => p.kind === 'face' && ok(p, sex));
const hairsFor = (sex) => parts.filter((p) => p.kind === 'hair' && ok(p, sex));

const count = Number(process.argv[2]) || 20000;
const forbiddenHeads = new Set(['2', '3']);
const pick = (a, rng) => a[Math.floor(rng() * a.length)];
let seed = 0xC0FFEE ^ count;
const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 0x100000000; };

const fFaces = facesFor('F'), mFaces = facesFor('M'), fHairs = hairsFor('F'), mHairs = hairsFor('M');
if (fFaces.length !== 13 || fHairs.length !== 14 || mFaces.length !== 15 || mHairs.length !== 12) {
    console.error(`unexpected pool sizes F ${fFaces.length}x${fHairs.length}, M ${mFaces.length}x${mHairs.length} (want 13x14 and 15x12)`);
    process.exit(2);
}
if (fFaces.some((p) => p.facialHair) || fHairs.some((p) => p.bald) || fFaces.some((p) => forbiddenHeads.has(p.id)) || fHairs.some((p) => p.id === '3')) {
    console.error('women pool still contains a male-only part');
    process.exit(2);
}

let women = 0, men = 0, bad = 0;
const samples = [];
for (let i = 0; i < count; i++) {
    const sex = i % 2 === 0 ? 'F' : 'M';
    const head = pick(sex === 'F' ? fFaces : mFaces, rng);
    const hair = pick(sex === 'F' ? fHairs : mHairs, rng);
    if (sex === 'F') women++; else men++;
    const violated = sex === 'F' && (forbiddenHeads.has(head.id) || hair.id === '3');
    const tagged = !ok(head, sex) || !ok(hair, sex);
    if (violated || tagged) {
        bad++;
        if (samples.length < 8) samples.push(`${sex} head=${head.id} hair=${hair.id}`);
    }
}
const line = `${count} rolls (${women} women, ${men} men): ${bad} violations` + (samples.length ? ` e.g. ${samples.join('; ')}` : '');
console.log(line);
if (bad) process.exit(1);
