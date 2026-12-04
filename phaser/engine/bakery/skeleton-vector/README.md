# The game

A Phaser AE v3 game drawn in glowing lines. `import { game } from './engine.js'` is the whole engine; `engine.ts` is
generated, so never edit it. The manifest composes `core-vector`, everything a vector game uses, and
**`docs/make-a-vector-game.md` is the manual: read it first**. The rest of `docs/` is reference. To add a pack
(bloom or a CRT, a tube, terrain, a genre's rules), list it in the manifest and bake again: its page appears in
`docs/`. For a field that wraps at its edges, name the world with its size:
`{ "id": "world-side", "options": { "wrap": { "w": 1280, "h": 720 } } }`.
The game pauses while its page is hidden (the manifest's `backgroundPolicy`); set it to `continue` for one that
should keep running.

A thing on screen is a shape by name: `game.spawn({ id: 'ship', shape: 'ship', x, y, tags: ['ship'] })`. Its `rot` is
the way it points (0 is right), `game.shatter(it)` breaks it apart, and `game.text` writes in the same glowing lines.

## What is here

- `art.ts` defines the shapes the game draws in code (`game.shapes.define`), once, before the first scene. The
  design's Vector Art shapes need nothing there: the file loads with the `game` pack and each spawns by its name.
- `main.ts` defines the shapes, loads the `title` pack under the loading screen, registers the scenes and starts the
  title, then loads the `game` pack quietly while the title is up. The game is ready (`game.ready`) once all of that
  has landed and the loading screen has gone; debug controls run before then wait for it.
- The menus wear one UI skin. The manifest composes `ui-skins` and `ui-skin-candy` after the core, and `main.ts`
  chooses it (`game.ui.theme = 'candy'`) before the first load, so its font loads under the loading screen
  (docs/ui-skins.md). Style every widget with the skin's styles, never with style data of your own: `style: 'good'`
  for the way into play, `'warn'`, `'bad'`, `'flat'` or a colour name (`'orange'`) for the others, `'icon'` for a
  round icon button and `'heading'` for a title. The pause menu wears it; the title and game over are line art.
  Never give a button a width: it fits its icon and caption. Recolour the skin with its pack's options in the
  manifest (`{ "id": "ui-skin-candy", "options": { "color": "pink" } }`), or put another skin pack in its place
  (`ui-skin-metal`, brushed chrome, sits well with line art) and choose its name. Keep to one: a game carries every
  skin it composes.
- `assets.json` lists the files the game loads. `baseURL` is set once, and each item gives a `kind`, a `key`
  and a `url`. The url is a file name under the base, or a full `https://` address for a file from anywhere
  else. The design's shapes are the `vector-art` file; sounds are `game.sound.sample('jump')` and music
  `game.sound.music('theme')`.
- The files sit in named packs. `title` holds what the title screen shows, and `game` holds everything else. Move a
  file between them as the screens need. A pack only loads once, so asking for it again just waits for it.
- Keys are read straight from `game.input` in a step: `keyDown('ArrowLeft')` while held, `keyPressed('Space')`
  the step it goes down. `input.ts` adds taps and swipes for a phone: `tapped()` for a tap or click in world units
  and `swiped()` for a swipe. A scene calls `listen()` in its `enter()` and stops listening in its `exit()`.
- `debug.ts` holds the game's debug controls (`game.cheats.add`), added at boot by `main.ts`: a jump to any
  screen is there already, and the game adds its own (a level, a power-up, win now). It also registers the run's
  state for inspection (`game.inspect.state(() => run)`) once the game keeps one.
- `scenes/` has one file per screen: `Title.ts`, `Play.ts`, `Pause.ts` and `GameOver.ts`, each saying what belongs in it.
  The title shows the game's name (`NAME`) in line art over stars. The way between them is already there: a tap,
  Space or Enter starts from the title and plays again from game over, and `Play.ts` reads taps and swipes each
  step. `Play.ts` puts the pause and sound buttons top right (`game.ui.pauseButton()`, `game.ui.muteButton()`, in
  the engine's icons), and the pause button, P or Escape opens `Pause.ts`, the pause menu, over play: Resume,
  Restart, Title and the sound. Use the engine's icons on buttons (`icon: 'restart'`, docs/ui.md), or the
  design's own art by name, never letters standing in for a symbol. Delete a screen the game doesn't need. Add one (`Settings.ts`, `LevelSelect.ts`) the same
  way, and register it in `main.ts`.

## Laying out the code

Use the shape most game projects have:

- `entities/` holds one file per kind of thing in the game: `Ship.ts`, `Rock.ts`, `Saucer.ts`. Each file owns
  its thing: the spawn template, the data type, a `spawnShip()`-style function and its per-step behavior.
- `ui/` holds pieces of the interface: `Score.ts`, `Lives.ts`.
- Rules that belong to the whole game, such as levels, waves or scoring, get a file each: `levels.ts`, `waves.ts`.
- Constants go at the top of the file that uses them, in UPPER_CASE: `const THRUST = 300;`. A value two
  files need lives in the file that owns the idea, and the other imports it.
- Keep one idea per file, keep files small, and give everything a name that says what it is.
