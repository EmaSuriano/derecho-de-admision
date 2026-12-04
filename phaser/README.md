# Phaser AE

The engine a Phaser AE game is built with. Release v3-82bf126, from commit 82bf1263c200.

- `engine/kernel`: the kernel, the `game` object's API, as TypeScript source. Its README maps the modules.
- `engine/bakery`: the tools that bake, build, check, smoke and play a game, and the skeletons a new game starts from.
- `engine/shared`, `engine/vendor`: code the kernel and the packs share, and the vendored libraries.

A game's manual is its own `docs/` folder, written by every bake: the kernel's page, the conventions and a page for
each pack the game uses. Read that, not this folder. Packs aren't in a release: a game downloads the ones its
manifest names.

LICENSE.md is the licence for the engine and the packs: the PolyForm Shield License 1.0.0, with an additional
permission to make and sell games.
