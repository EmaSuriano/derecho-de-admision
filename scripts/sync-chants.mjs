#!/usr/bin/env node
// Keep game/manifest.json in sync with CROWD_CHANTS so `npm run build` copies
// the chant files into the published bundle. Drop a file in
// game/assets/audio/chants/ and add its filename to CROWD_CHANTS; this script
// does the manifest line.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const chantsPath = join(root, 'game', 'chants.ts');
const manifestPath = join(root, 'game', 'manifest.json');
const prefix = 'assets/audio/chants/';

const src = readFileSync(chantsPath, 'utf8');
const block = src.match(/export const CROWD_CHANTS[^=]*=\s*\[([\s\S]*?)\]/);
if (!block) {
    console.error('Could not find CROWD_CHANTS in game/chants.ts');
    process.exit(1);
}
const live = block[1].split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
const files = [...live.matchAll(/'([^']+)'/g)].map(m => m[1]);
const paths = files.map(f => `${prefix}${f}`);

const missing = paths.filter(p => !existsSync(join(root, 'game', p)));
if (missing.length) {
    console.error(`Crowd chant listed in CROWD_CHANTS but missing on disk:\n  ${missing.map(p => `game/${p}`).join('\n  ')}`);
    process.exit(1);
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const assets = Array.isArray(manifest.assets) ? manifest.assets : [];
const kept = assets.filter(a => typeof a !== 'string' || !a.startsWith(prefix));
const next = [...kept];
for (const p of paths) {
    const i = next.findIndex(a => a === p);
    if (i < 0) next.push(p);
}

const changed = JSON.stringify(assets) !== JSON.stringify(next);
if (changed) {
    manifest.assets = next;
    const text = JSON.stringify(manifest, null, 2) + '\n';
    writeFileSync(manifestPath, text);
    const added = paths.filter(p => !assets.includes(p));
    const removed = assets.filter(a => typeof a === 'string' && a.startsWith(prefix) && !paths.includes(a));
    const bits = [];
    if (added.length) bits.push(`added ${added.join(', ')}`);
    if (removed.length) bits.push(`removed ${removed.join(', ')}`);
    console.log(`Updated game/manifest.json (${bits.join('; ') || 'reordered'}).`);
}
