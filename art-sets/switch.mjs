// Flip the game between real clubs (Boca vs River, real crests) and the fictional ones.
//   node art-sets/switch.mjs on     real clubs
//   node art-sets/switch.mjs off    fictional CELESTE and rivals (the v3 art without crests)
// Run it from the repo root (the folder that holds game/ and art-sets/). It rewrites REAL_CLUBS in game/config.ts, copies the
// set's art over game/assets/art, and fixes the crest entries in game/assets.json and game/manifest.json. `npm run serve` then rebuilds.
import fs from 'node:fs';
import path from 'node:path';

const mode = process.argv[2];
if (mode !== 'on' && mode !== 'off') { console.error('usage: node art-sets/switch.mjs on|off'); process.exit(1); }
const root = process.cwd();
const set = path.join(root, 'art-sets', mode === 'on' ? 'real' : 'fiction', 'art');
const dest = path.join(root, 'game', 'assets', 'art');
const MASK_ASSETS = ['view-seats-mask', 'view-seats-mask-sunny', 'view-seats-mask-dusk', 'view-seats-mask-rain', 'view-away-mask', 'pennant-strip', 'pennant-strip-secondary'];
const CRESTS = ['aldosivi', 'argentinos', 'arsenal', 'atletico-tucuman', 'banfield', 'boca', 'central-cordoba', 'colon', 'defensa', 'estudiantes', 'gimnasia', 'godoy-cruz', 'huracan', 'independiente', 'lanus', 'newells', 'patronato', 'platense', 'racing', 'river', 'rosario-central', 'san-lorenzo', 'sarmiento', 'talleres', 'union', 'velez'];

fs.rmSync(path.join(dest, 'crests'), { recursive: true, force: true });
fs.cpSync(set, dest, { recursive: true });

const cfg = path.join(root, 'game', 'config.ts');
fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace(/export const REAL_CLUBS: boolean = (true|false);/, `export const REAL_CLUBS: boolean = ${mode === 'on'};`));

const ap = path.join(root, 'game', 'assets.json');
const assets = JSON.parse(fs.readFileSync(ap, 'utf8'));
assets.packs.game = assets.packs.game.filter(e => !String(e.key).startsWith('src-crest-') && !MASK_ASSETS.includes(String(e.key).slice(4)));
if (mode === 'on') {
    for (const c of CRESTS) {
        assets.packs.game.push({ kind: 'binary', key: `src-crest-${c}`, url: `assets/art/crests/${c}.png` });
        assets.packs.game.push({ kind: 'binary', key: `src-crest-s-${c}`, url: `assets/art/crests/small/${c}.png` });
    }
    for (const m of MASK_ASSETS) assets.packs.game.push({ kind: 'binary', key: `src-${m}`, url: `assets/art/${m}.png` });
}
fs.writeFileSync(ap, JSON.stringify(assets, null, 2) + '\n');

const mp = path.join(root, 'game', 'manifest.json');
const man = JSON.parse(fs.readFileSync(mp, 'utf8'));
man.assets = man.assets.filter(a => !a.startsWith('assets/art/crests/') && !MASK_ASSETS.some(m => a === `assets/art/${m}.png`));
if (mode === 'on') {
    for (const c of CRESTS) man.assets.push(`assets/art/crests/${c}.png`, `assets/art/crests/small/${c}.png`);
    for (const m of MASK_ASSETS) man.assets.push(`assets/art/${m}.png`);
}
fs.writeFileSync(mp, JSON.stringify(man, null, 2) + '\n');
console.log(`REAL_CLUBS ${mode.toUpperCase()}: art set copied, config.ts, assets.json and manifest.json updated`);
