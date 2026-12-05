# Art and audio

*Shipped conventions. Pictures and sounds the game loads are listed in `game/assets.json` and `game/manifest.json`, and live under `game/assets/`. The authoritative art sets (real vs fictional) live under `art-sets/` and are copied in by `node art-sets/switch.mjs`.*

## Layout and look

- Portrait **720×1280**. Pixel art for the booth, papers, fans, title, rulebook and crests.
- UI skin: Crypt theme in `game/uitheme.ts` (crimson stone, gold rims, Cinzel / Lora via the ui-texture-stone pack). This is not a pixel font.
- On a wide desktop window the game letterboxes. A stadium backdrop on either side was in the original brief and is **not shipped** (`game/NOTES.md`).

## Two art sets

| Set | Path | Used when |
| --- | --- | --- |
| Real clubs | `art-sets/real/art/` | `REAL_CLUBS = true` (default, `switch.mjs on`) |
| Fictional CELESTE | `art-sets/fiction/art/` | `REAL_CLUBS = false` (`switch.mjs off`) |

The switch script copies the set into `game/assets/art/`, rewrites `REAL_CLUBS` in `game/config.ts`, and updates crest entries in `assets.json` and `manifest.json`. Changing only the boolean leaves the other set's pictures in place.

Home-club colours on in-booth views, tickets and jerseys are tinted at runtime (`tintHomeArt` in `game/artsrc.ts`) from the club's `a` / `b`. Boca uses the untinted art. The title, the closed rulebook and the open rulebook page use neutral AFA (celeste and white) art and are not tinted with the chosen club. AFA is not a playable club.

## Asset paths

### Booth and chrome (`game/assets/art/`)

`desk.png`, `window-frame.png`, `view-sunny.png`, `view-dusk.png`, `view-rain.png`, `rain.png` (strip), `hud-bar.png`, `clock.png`, `coin.png`, `warn.png`, `printer.png`, `radio.png`, `lamp.png`, `lamp-glow.png`, `ledger-paper.png`, `newspaper.png`, `title-art.png`, `book-closed.png`, `rulebook.png`, `pad-approve.png`, `pad-deny.png`, `pad-cursor.png`, `stamp-approve.png`, `stamp-deny.png`, `banknote.png`, `citation.png`, `bubble.png`, `arrow.png`, `queue-fan.png`, `icon-rent.png`.

The family portraits and the food / heat / medicine icons left with the family ledger. The nightly front page (`tapa`) and the cuota card's slots are painted in code (`game/frontPage.ts`, `game/scenes/Ledger.ts`); the Alcancía uses the engine's `piggy-bank` icon.

### Document templates

`doc-id.png`, `doc-ticket.png`, `doc-member.png`, `doc-vip.png`, `doc-press.png`, `doc-vax.png`. These are `src-*` binaries, decoded once in `game/artsrc.ts` and drawn **under** each per-fan painting in `game/papers.ts` (`paintDoc`). A redone file swaps in with no code change. The painted textures are named `paper-<kind>`. Field rectangles (`FIELDS`) are the tap targets; ghost handwriting in the template is wiped with the card's paper colour before the real text is drawn.

Stamp spots (`STAMP_SPOT`): the ticket's empty centre, or the rejection notice (`notice`, 260×150, drawn in code: a dark band with the title, name and date captions, a tear-off edge) for a fan with no ticket. Never the DNI. The notice has no Artist art yet; a `doc-notice` card would replace the code drawing.

### Crests

`art-sets/real/art/crests/<slug>.png` and `art-sets/real/art/crests/small/<slug>.png`, copied to `game/assets/art/crests/`. The 27 slugs are listed in `CRESTS` inside `art-sets/switch.mjs` (the same 27 as `CLUB_DATA`). Loaded as `src-crest-*` binaries.

### Fans

Composite parts in `game/assets/art/fan/` (and the matching `art-sets/*/art/fan/`):

- Bodies: `fan-body-home.png`, `fan-body-rival.png`, `fan-body-vip.png`, `fan-body-press.png`
- Faces: `fan-face-m1`–`m12`, `fan-face-f1`–`f12`, plus older `fan-face-1`–`4`
- Hair: `fan-hair-m1`–`m8`, `fan-hair-f1`–`f8`, plus older `fan-hair-1`–`4`
- `parts.json` describes canvas, draw order and part rules (`game/fanParts.ts`, `scripts/audit-fan-parts.mjs`)

Shirt patterns are **code**, not extra PNGs: `game/kits.ts` (`solid`, `stripes`, `sash`, `band`, `vee`, `halves`). About one home fan in five wears a plain shirt in the club colour so the queue does not look cloned.

### Capo tells and shop icons

Drawn in code, not as delivered sprites:

- `game/capoArt.ts` — scarf knot, cap, flea tattoo, toothpick / envelope, note icon, club-trust stamp
- `game/upgradeArt.ts` — mate, termo, estampita, photo frame, "El Gauchito te cuidó" stamp. Register `up-<id>` (64×64) in `assets.json` and `upgradeIcon()` will use it. **No real person's picture is used** for Leo Mattioli.

## How new art is picked up

`game/art.ts` paints a placeholder for every fixed picture in `ART_SIZES`. A key that is already present in `assets.json` is **not** painted, so a delivered file replaces the placeholder by existing under the same name. `src-*` templates are the under-paintings for papers, the fan, the bubble, the citation slip and the open rulebook.

`assets.json` is maintained by hand (and by `switch.mjs` for crests). A Phaser AE `pull` can rewrite it: re-add project entries if that happens (`game/NOTES.md`).

## Audio

All shipped SFX and ambience are **AAC `.m4a`** files in `game/assets/audio/` (not the `.ogg` mentioned in an older note). Defined in `game/sounds.ts` under their own names, with URLs resolved against `game.assets.baseURL`.

| Kind | Names | How it plays |
| --- | --- | --- |
| Theme | `theme.m4a` | Streamed music, `game.sound.music('theme')`. Loops for the whole game. `MUSIC_LEVEL`: title/teams 0.55, booth 0.22, ledger/end 0.45. A missing theme must not stall boot — the game opens muted instead |
| Ambience | `crowd.m4a` (loop at the booth), `roar.m4a` (one-shot, rush) | `game.sound.loop('crowd')`, roar ducks the theme |
| SFX | `stamp`, `thud`, `paper`, `slide`, `rustle`, `buzz`, `print`, `coin`, `correct`, `question`, `select`, `radio`, `whistle`, `tick` | `game.sound.play('<name>')` |

The looping theme is an arrangement of *Muchachos* by La Mosca. The original composition is copyrighted by its rightsholders; this repository does not claim any rights to it. Booth SFX and crowd ambience were made for the game.

A Leo Mattioli confession currently plays the `question` SFX, not a dedicated cumbia sting.

Mute is a button on the title and pause screens, remembered like the language (`game/mute.ts`).

### Crowd chants

Each run shuffles the crowd chants and plays one per match day from that order, in place of the theme, on the music bus
(so mute, pause, and the rush-roar duck still apply). The short `crowd` bed keeps looping underneath.
When `CROWD_CHANTS` is empty, behaviour is unchanged: the theme plays at `MUSIC_LEVEL.booth`.

To add a song:

1. Drop an `.m4a`, `.ogg` or `.mp3` file in `game/assets/audio/chants/`.
2. Add the filename to `CROWD_CHANTS` in `game/chants.ts`, for example `'chant-01.mp3'`.

`npm run build` and `npm run smoke` run `scripts/sync-chants.mjs`, which lists the file in
`game/manifest.json` so the published bundle includes it. You do not need to edit `assets.json`:
`addChantAssets` in `game/main.ts` streams whatever is listed. The `chant` cheat can force a song,
pick a random one, or list the current pick.


## Credits (art and audio)

- **Art.** Pixel art for the booth, papers, fans, title, rulebook and club crests was made for this project by the Artist.
- **Club marks.** Real club names, crests and kit colours are trademarks of their clubs, included here for fan use in the game.
- **Music and sound.** Theme arrangement as above; SFX and crowd made for the game.
