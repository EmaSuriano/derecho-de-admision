# Graveyard stone texture

Weathered slabs set in sunken mortar, each its own tone, worn rough, lit along its upper edges, cracked here and there: a texture for the ui pack's panels and buttons, or for any sprite. It is generated once when the
game starts, tiles seamlessly, and is grey around a mid tone, so a style's colour tints it — nothing to download, and a
game carries it only when it composes this pack.

## When to use it

Halloween and graveyard skins, crypts, dungeons and castles, tombstone signs: green-grey over it is a crypt wall, purple-grey a haunted one. For a texture of your own, load or paint a picture and name it in a style's `texture` instead: the ui pack
samples any picture. 2D.

## Requires

Nothing. It paints a picture; the `ui` pack's `texture` field reads it.

## API

```ts
// manifest: … ui, ui-texture-stone
game.ui.panel({ w: 320, h: 200, style: { fill: '#6f7a72', texture: 'stone', textureScale: 200, border: 4, borderColor: '#2a302c' } });
game.spawn({ texture: 'ui-texture-stone', width: 128, height: 128 });   // or as a sprite
```

- The picture **`ui-texture-stone`** (or `ui-texture-<name>`), painted at attach. A ui style says `texture: 'stone'`, with
  `textureScale` (one tile across, px), `textureStrength`, `textureAngle`, `textureMode` (`'overlay'` tints it with the
  fill, `'multiply'`, `'image'`) and `textureOn` (`'face'`, or `'all'` for the rim too).
- **`stoneTexture(options)`** → `{ size, data }`, the RGBA bytes: pure and deterministic, for tools and tests.
- **`uiTextureStone(options)`** — the pack.

## Options

| option | default | what |
|---|---|---|
| `name` | `'stone'` | the picture is `ui-texture-<name>`; a style says `texture: '<name>'` |
| `size` | `256` | the tile's side, px |
| `stones` | `4` | slabs across one tile |
| `mortar` | `4` | the mortar between them, px |
| `weathering` | `0.5` | how cracked and worn, 0..1 |
| `seed` | `1` | changes the slabs, not their kind |

## Limits

- One texture per pack: compose it once. For a second cut of the same texture in one game, paint `stoneTexture()`'s bytes
  under another name yourself.
- It is generated on the main thread at startup: a few tens of milliseconds at the default 256 px, four times that at
  512.
- Grey only: the colour comes from the style. Under `textureMode: 'image'` it shows as grey.
- The atlas has no mipmaps: a tile drawn much smaller than the texture (`textureScale` well under its `size`) shimmers
  on movement. Keep `textureScale` near the texture's size, or generate a smaller one.
