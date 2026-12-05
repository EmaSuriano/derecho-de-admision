# Derecho de Admisión: prototype notes

## How to test it
- Scenes: `title`, `play` (the Ticket Booth), `ledger` (the night screen: front page, ledger with rent and the trip cuota, shop), `pause`, `end`.
- Controls: drag papers from the tray (y≈518) onto the desk; tap a paper in the tray to send it to the desk.
  Tap a field, then a second field (another paper, a rulebook rule, or the fan at the window) to question.
  From day 5, tap a rule in the book and then the empty tray to ask for its paper.
  Tap or drag the APPROVED (110,1190) / DENIED (610,1190) stamp onto the TICKET, or, for a fan with no ticket, onto the rejection notice the printer drops once the papers are on the desk (never the ID card). Drag a paper back to the tray
  (or tap the tray) once it is stamped. Drag the Bribe Banknote onto the desk to take it.
  Rulebook: tap the book (360,1200); tabs are along its top. Pause: Esc / P / pause button / gamepad Start.
  Gamepad: left stick moves a cursor, hold A to drag, A to select.
- Debug controls (backquote or `cheat`): autopilot on|off, sim-report <day|clear>, match-day n, screen title|ledger|pause|end, end-screen trip|tv|lose,
  give faster-stamp|desk-lamp, give-money, trip-night n coins cuotas, cuotas n, tapa-force <id|off>, tapa-state, tapa-share,
  spawn-fan home|rival|vip|press|bribe [valid|flawed], kickoff-rush, infinite-citations, unlimited-time, free-needs, win-day,
  lose-citation, end-run, ask-paper <kind>, rule-at <rule>. `inspect` reports run + shift state (phase, fan, flaw, docs, tutorial step).
- Inspect ids: doc-id, doc-ticket, doc-member, doc-vip, doc-press, doc-vax (pictures paper-*), fan, rulebook, book-closed,
  stamp-approve, stamp-deny, banknote, citation (picture slip), bubble (picture speech).

## Economy (tuned with `cheat autopilot on` + `cheat sim-report <day>`; the clerk model is ~80% accurate)
- Pay 5 per correctly handled fan, plus 1 per paper beyond two (PAY_PER_EXTRA_DOC in run.ts, 0 turns it off), +2 in the rush, bribe 15, dock 5.
- A correct denial (the fan actually has a flaw) also awards DENY_BONUS (game/config.ts, 5) on top of that pay, with no cap per shift. There is no reason-picker: stamping DENIED on a flawed fan is the right reason. Denying a valid fan is still a citation and pays nothing.
- Rent is unchanged here (22/25/28 by stadium tier, or 25 with fictional clubs). The family bills are gone: the goal is the Libertadores trip, 5 cuotas of 70 (trip.ts), one a night at most. Start savings 5.
- Nightly surplus of the model clerk, 14 shifts a day (flat +5): d1 +5.6, d2 -5.1, d3 -1.7, d4 -14.1, d5 -14.0, d6 -11.1, d7 -19.0, d8 -11.4.
  With +1 per extra paper: d1 +5.6, d2 -5.1, d3 +5.7, d4 -1.8, d5 -1.8, d6 +1.6, d7 -8.0, d8 +2.4 (about a third of nights short).

## Assets (all listed in manifest.json `assets`, copied into dist by the build)
- assets/art/*.png and assets/art/fan/*.png from the Artist; assets/audio/*.ogg from the Song composer.
- assets.json: `title` pack = title-art + theme (streamed music); `game` pack = every other picture (strips rain 600x360x3,
  queue-fan 60x110x4, portraits 150x170x5) and the `src-*` binary items (doc-*, bubble, citation, rulebook, fan parts).
  The `src-*` files are decoded once (artsrc.ts) and drawn UNDER each per-fan painting (papers.ts: paintDoc, paintFan,
  paintBubble, paintSlip, paintBook), so a redone file swaps in with no code change. The painted pictures are named
  paper-<kind>, fan, speech, slip and rulebook-open.
- Sounds: sounds.ts defines every sfx/ambience by URL under its own name; `theme` is music (playTheme/stopTheme on Title and
  Ledger), `crowd` loops on Play, `roar` is a one-shot.
- assets.json was written by hand (the project's upload command is a Phaser Pro feature). A `pull` rewrites it: re-add these entries.

## Map
- main.ts: loads assets.json, then paints placeholders (art.ts) and synth sounds (sounds.ts), registers scenes.
- art.ts: every fixed picture by name (ART_SIZES). A key present in assets.json is NOT painted, so real art swaps in.
- sounds.ts: every sound by name; replace a synth spec with a file URL under the same name.
- papers.ts: per-fan pictures (doc-*, fan, rulebook, bubble, citation) and field rectangles.
- days.ts: the 8 match days, rulebook tabs and rule texts. fans.ts: fan generation and planted flaws, questioning.
- run.ts: run state, economy, rent and cuotas. trip.ts: trip rules + front-page headline priority. frontPage.ts: the nightly front page. mute.ts: remembered mute.
- scenes/Play.ts: the booth (shift clock, queue, rush, drag, stamp, question, citations, guided first shift).
- scenes/Ledger.ts, End.ts, Title.ts, Pause.ts. desk/layout.ts positions; desk/cursor.ts mouse/touch/gamepad cursor.

## Missing or simplified
- Only icon-medicine is still a painted placeholder (the Artist did not deliver it). Fonts are the engine's monospace, not a pixel font.
- No stadium backdrop beside the game on wide desktop windows (letterbox bars).
- Rules persist from the day they are added (rival ban from day 3 on). Dismissal = 5 docked citations across the run.

## Art v2 (Phase 5)
- v2 pack replaces v1 (same 53 names); v1 backup kept outside the repo. Home colours are blue+yellow (club name still CELESTE).
- Doc cards now carry ghost handwriting: papers.ts `wipe()` patches it with the card's paper colour (PAPER) before the real text; FIELDS are the tap rects (captions use the top CAP_H=11 px). Member card is dark blue so its text is white.
- Newspaper masthead/headline are drawn in End.ts; Ledger title sits in the green banner (y 90-150) and the stats start at y 178.
- Desk E, "Boletería de barrio" (game/desk/layout.ts): a rustic desk, no turnstile and no door plaque. The info slate (SLATE) shows RIVAL/VS + the opponent's name, FECHA/MATCH DAY + the day, then the stadium and its city; every label is an i18n text object, nothing is baked into the art. The three stamp plates (PLATES) are 3-frame strips: normal / pressed (stamp or book held; the stamp dips 3 px) / disabled (nobody to judge). Papers clamp to the pad: x >= DESK_LEFT-10+w/2, y <= DESK_BOTTOM-h/2+8.
- pad-cursor hotspot is the fingertip (mark offset +10,+16).


## v3/v4 additions (Dec 2026)
- Language: i18n.ts holds every player-facing string as [en, es-AR] pairs (voseo); `t`, `tk`, `tl`, `fitSize`. The title and pause menu have a
  language button; the first launch follows the browser (es-* means Spanish). Debug: `cheat lang en|es`.
- REAL_CLUBS (game/config.ts): true = Boca (CABJ) home, River (CARP) rival, Banfield/Lanus/Racing/Colon opponents, real crests (art/crests, loaded as
  src-crest-* binaries); false = fictional CELESTE and rivals with striped shields. Flip with `node art-sets/switch.mjs on|off` from the repo root
  (rewrites config.ts, copies art-sets/<real|fiction>/art into game/assets/art, fixes the crest entries in assets.json and manifest.json).
  The published v3 build has REAL_CLUBS on (Ema accepted the trademark risk).
- Documents: papers.ts has per-kind layouts measured against the v3 art (FIELDS, wipes with the card's paper colour, photo boxes, STAMP_SPOT per
  stamp kind). The stamp lands on the ticket's reserved empty area, or on the rejection notice (`notice`, drawn in code) for a fan with no ticket. The membership card keeps the art's baked
  home crest and only wipes and redraws it for another club's crest; the citation slip's baked triangle is lifted off and kept as a small icon.
  Debug: `cheat doc-sheet 0|1` the fan's papers at 2x, `10|11` all six kinds, `12` a membership card with a rival crest, `-1` hides.
- Rulebook tabs: tap/click a tab, Left/Right or Q/E, or the gamepad bumpers/D-pad left-right. The open book is painted at BOOK_RES 1.8 because a
  painting over 1024 px is an own texture that cannot be repainted in place.
- Music: one theme from the title through the shifts (sounds.ts MUSIC_LEVEL, ducked under the rush roar); assets/audio/*.m4a. A non-empty CROWD_CHANTS list (chants.ts) replaces the theme at the booth with a shuffled per-run playlist (no repeats until the list is exhausted; day 8 starts a new cycle that does not begin with day 7's song), still on the music bus; the crowd bed still loops.
- UI skin: uitheme.ts is the Crypt theme (crimson stone, gold rims, Cinzel/Lora) built on the free ui-texture-stone pack; main.ts loads it.
- v5 (Dec 2026): `playTheme` / `setMusicLevel` / `stopTheme` swallow errors so a missing or undecodable theme cannot stall the boot screen; the game opens muted instead. SFX and ambience URLs in `defineSounds` are absolute (resolved against `game.assets.baseURL` / `import.meta.url`), same as the title-pack theme fix.

## v6 - favorite club and stadium
- clubs.ts: 24 pickable clubs (crest + stadium): slug, name, stadium, capacity, province, rival (Clasico / Partido caliente). Tiers <30k small, 30-50k mid, >50k large: spawn and rush x0.9/1.0/1.15, rent 22/25/28.
- scenes/TeamSelect.ts after New Game: crest grid, detail panel, double-tap or Confirm. Club saved with the run. Cheat: `club <slug> [day]`.
- The slot id 'home' is the chosen club; the art is tinted at runtime (blue = a, gold = b). brand() rewrites CELESTE/ESTADIO CELESTE.
- Days 1-7 other crest clubs (no repeats, never the rival); day 8 derby. Away tickets days 1-2; away ban from day 3. Forged ticket crest from day 2. Shared-ground twist only Estudiantes/Gimnasia on day 8.
- Title, closed rulebook and the open rulebook page use neutral AFA (celeste and white) art and are not tinted with the chosen club. In-booth views, tickets and home jerseys still tint as before.

## Deny bonus
- DENY_BONUS = 5 in game/config.ts. Awarded on top of normal pay when the player denies a fan who actually has a flaw. Tracked as today.correctDenials; net() adds correctDenials * DENY_BONUS. The booth shows a brief +5 by the coin counter; the ledger has its own line (CORRECT DENIALS × N / RECHAZOS CORRECTOS × N, and +5N). DayLog records correctDenials for later economy retunes. Rent is not changed in this change.

## Booth upgrades shop (nights 1-7; stacked on El capo de la barra)
- The ledger has one "Mejoras del puesto" button (`shop.ts`): a window of 7 cards (5 new + the old Faster Stamp and Desk Lamp). Every card has an info button
  ("¿Qué hace?"); tap, long press (0.45 s), hover and gamepad focus show the same detail (effect, limits, prerequisite, cost, unlock night).
  States: owned, locked ("Unlocks on night N"), needs (prerequisite), can't afford, buyable. Upgrades are permanent for the run. No shop on night 8.
- **All prices, unlock nights, prerequisites and odds are in `upgrades-data.ts`** (`UPGRADES`, `TERMO_SECONDS`, `CONFESS_CHANCE`, `WINK_CHANCE`, `GAUCHITO_WORST_FIRST`, `CONFESS_DENY_BONUS`).
  Texts are Hooligan's, generated into `upgradeLines.ts` (`content/dialogue/upgrade-lines.json`); `cheat shop-audit` checks the numbers in the texts against the table.
- Logic in `upgrades.ts`: Termo y mate (+10 s, II +10 s more, rush unchanged), Estampita (cancels the worst bad capo card landing tonight, once a night, hooked in `capo.ts`),
  Foto de Leo Mattioli (a flawed fan may confess: 15%, autografiada 25%; a confessed denial pays +3 not +5, approving him is a citation with no warning, he never bribes)
  and the muchacho wink (20% / 35%). Only fans with a confession line (8 flaw kinds), no rivals, flares or muchachos, can confess.
- Debug: `shop-night n coins` (ledger of night n, bills unpaid), `shop-open`, `shop-detail id`, `shop-give id|all|clear`, `shop-force confess|wink|none|off`, `shop-state` (JSON),
  `shop-audit`, `shop-lines-audit`. With `?debug` (or `capo-debug on`) purchases, confessions, winks and cancelled cards log to the console as `[upgrades]`.
- Art: the shop icons for the photo and the termo use the Artist's sprites (see Booth perks below); the estampita icon and the "El Gauchito te cuidó" stamp are still drawn in code (`upgradeArt.ts`).

## Booth perks (what you own shows on the desk)
- The Artist's 16-bit sprites are in `assets/art/perks/` (18 PNGs, entries in `assets.json`, files in `manifest.json`). The Foto de Leo Mattioli sprite is a redraw of Ema's own sticker of him, on her explicit request:
  the earlier "no real person's likeness" placeholder rule is lifted for this one picture (the code-drawn placeholder is gone).
- `perkProps.ts` (`spawnPerks`, called from `Play.ts`): photo I/II at (528,222) over the right pane; estampita at (42,252); termo I/II with a steam loop; the Sello rápido collar
  (`perk-stamp-fast`) follows each stamp (its x/y/visible are copied every step, so it rides the drag) and pulses on every thump; the lamp is unchanged. Positions are the Artist's
  top-left in the 720x1280 booth (the engine spawns by centre). No HUD icon row: the props are the indicator.
- Effects: confession = photo glint + halo + green check; capo muchacho wink = the cool glint/halo + gold star; the ledger card the Gauchito cancels = ledger flash + the estampita flies
  onto it (timings in `SAVE_FX`, aligned to the card's name in `Ledger.ts`; the autopilot skips it).
- **Estampita state in the booth** is a pure mirror of the real charge, which `capo.ts` / `upgrades.ts` still own (one block per night, 2-cards cap untouched):
  `gauchitoUsed` records `lastSavedNight`; `estampitaLook(day)` = `spent` on the shift where `lastSavedNight === day - 1`, `ready` otherwise (the first shift after buying it is ready).
  The booth opens with the card as it was last shift, under the morning briefing (the booth is frozen); once the player confirms the rules (`startShift` -> `perks.shiftStart()`), 0.5 s later the flame
  snuffs out once (`perk-estampita-snuff`), then the greyed `spent` loop; a ready shift after a spent one relights it (snuff in reverse). `cheat start-shift` confirms the briefing. `boothShown` makes sure the snuff plays once per shift.
- Debug cheats (all in `upgradesDebug.ts`): `perk-state` (JSON), `perk-estampita ready|spent|snuff|relight`, `perk-trigger confess|wink`, `perk-morning-after on|off`, `perk-ledger` (plays the ledger effect).
- e2e: `tests/e2e/specs/perks.spec.ts` (needs the PR #20 harness): tiers, collars, the estampita morning after / charge, confession, quiet photo, wink, ledger fx.
