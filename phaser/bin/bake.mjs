#!/usr/bin/env node
// The engine's tools (engine/bakery/src/cli.ts): new, bake, build, check, smoke, look, play. Written by phaser-ae.
import { register } from 'tsx/esm/api';
register();
await import('../engine/bakery/src/cli.ts');
