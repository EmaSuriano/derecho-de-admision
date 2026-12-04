#!/usr/bin/env node
// Install the Phaser AE engine and the packs named in game/manifest.json.
// Neither is committed. CI needs PHASER_AE_TOKEN as a repository secret
// (from a local phaser-ae login). Do not put the token in the repo or in chat.

import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

if (!process.env.PHASER_AE_TOKEN) {
  console.error(
    'Missing PHASER_AE_TOKEN. Add it as a GitHub Actions repository secret so CI can download the Phaser AE engine and packs (they are not committed). Use the token from a local phaser-ae login. Do not paste the token into chat.'
  );
  process.exit(1);
}

const require = createRequire(import.meta.url);
const cliRoot = dirname(require.resolve('@phaser-ae/cli/package.json'));
const load = (name) => import(pathToFileURL(join(cliRoot, 'lib', name)).href);

const { apiAccess, siteClient } = await load('site.mjs');
const { installEngine } = await load('engine.mjs');
const { installManifest } = await load('packs.mjs');

const dir = process.cwd();
const client = siteClient();
const access = await apiAccess(client);
await installEngine(dir, access);
const fresh = await installManifest(access, dir);
console.log(fresh.length ? `Downloaded packs: ${fresh.join(', ')}` : 'Packs already present.');
