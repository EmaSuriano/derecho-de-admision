#!/usr/bin/env node
// Download the packs named in game/manifest.json into game/node_modules.
// Packs are not committed; CI needs PHASER_AE_TOKEN (a phaser-ae login token)
// as a repository secret. Do not put the token in the repo or in chat.

import { apiAccess, siteClient } from '../phaser/cli/lib/site.mjs';
import { installManifest } from '../phaser/cli/lib/packs.mjs';

if (!process.env.PHASER_AE_TOKEN) {
  console.error(
    'Missing PHASER_AE_TOKEN. Add it as a GitHub Actions repository secret so CI can download Phaser AE packs (they are not committed). Use the token from a local phaser-ae login. Do not paste the token into chat.'
  );
  process.exit(1);
}

const dir = process.cwd();
const client = siteClient();
const access = await apiAccess(client);
const fresh = await installManifest(access, dir);
console.log(fresh.length ? `Downloaded packs: ${fresh.join(', ')}` : 'Packs already present.');
