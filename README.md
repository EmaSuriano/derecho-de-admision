# Derecho de Admisión

*(Right of Admission)*

Un juego de escritorio en la puerta del estadio: revisás papeles, sellás entradas y juntás las cinco cuotas del viaje a la final de la Libertadores a lo largo de ocho fechas de la liga argentina. Arranca en español (es-AR).

A match-day desk game at the stadium gate: you check papers, stamp the tickets, and save five cuotas for the trip to the Libertadores final over eight fixtures of the Argentine league.

**[Play the game](https://emasuriano.github.io/derecho-de-admision/)**

<p align="center">
  <img src="docs/images/title.png" alt="Title screen: Derecho de Admisión, in Spanish" width="280">
</p>

<p align="center">
  <img src="docs/images/teams.png" alt="Choose your club: Unión selected, day-8 derby against Colón" width="200">
  <img src="docs/images/kit-river.png" alt="The booth at Más Monumental, with River fans in the red sash kit" width="200">
  <img src="docs/images/papers.png" alt="A DNI, a match ticket and a membership pass laid out on the desk" width="200">
</p>

The GitHub repository, Pages site, and saved-settings keys still use the original project id `derecho-de-admision`, so existing saves and the play URL stay as they are.

## The game

You are the clerk at the gate of your club's stadium. Each morning a new *fecha* (match day) opens, the Daily Rulebook gains a tab, and a line of fans forms at the window. Some papers are genuine. Some are not. You have until kickoff to work the queue, then you take your wages home, pay the rent and put a cuota toward the trip to the final.

A run lasts eight fechas. Pay all five cuotas (70 each, at most one a night) and the last front page reads **Estuve ahí**; fall short and it is **La vi por la tele**. Too many citations or three nights without rent, and the run is over.

The first launch is always in Spanish (es-AR), even if the browser is in English. A language button on the title and pause screens switches to English; a saved choice is remembered the next time you open the game.

## How to play

1. **Pick your club.** After Start, you choose one of the 24 clubs that have both a crest and a stadium in the game. That stadium is your gate. Its size changes how dense the queue is and how much rent costs that night (22 / 25 / 28). Day 8 is always a derby against that club's rival.
2. **Work the booth.** Drag papers from the tray onto the desk (or tap a paper in the tray). Open the Daily Rulebook and compare each document to today's rules: the date on the ticket, an expired DNI, a name or photo that does not match, a closed gate or section, a forged crest, a barred away fan, and later a vaccination card, a membership pass, a VIP guest list or a press credential.
3. **Question, then stamp.** Tap a field and then a second field (another paper, a rule, or the fan at the window) to question it. Stamp **Approved** or **Denied** on the ticket. A fan with no ticket gets a rejection notice (*Constancia de rechazo*) from the booth printer once their papers are on the desk, and the stamp goes on that; never on the DNI. Slide a stamped paper back to the tray to let the fan through or turn them away.
4. **Collect your pay, then pay the bills.** A correctly handled fan is worth 5 coins, plus 1 per paper beyond the two everyone shows, and plus 2 during a kickoff rush. Denying a fan who actually has a flaw is worth an extra 5. A bribe, if you take it, is 15. A wrong decision prints a citation.

**Citations and the night.** The first two citations each day are warnings. After that, each one docks 5 from your wages. Five docked citations across the whole run is a dismissal. Every night a sports daily runs a front page about your shift (share it with **Compartir tapa**). Then you choose what to pay: rent (22, 25 or 28, by stadium size) and tonight's cuota for the trip (70, flat for every club). Night 1 usually cannot cover a cuota; from night 5 the cuota card warns you when the trip is out of reach. Miss rent three nights in a row and the landlord changes the locks. You start a run with 5 coins in savings.

**The eight fechas.** Days 1–2 are sunny and away fans may still enter. From day 3 the opponent's fans are barred, and a kickoff rush can close the shift. Later days add health, VIP and press rules; days 7–8 are played in the rain, on faded ink (the optional desk lamp helps). Day 8 is the derby final, in the rain, with only the Norte and Sur sections open.

**Cómo se juega** on the title screen starts a guided first shift. **Start** does the same until you have finished that tutorial once.

## Controls

The game is a 720×1280 portrait layout and works with a mouse or a finger.

| | |
| --- | --- |
| Mouse / touch | Drag papers and stamps, or tap a paper in the tray to send it to the desk. Tap two fields to question. Drag a bribe banknote onto the desk to take it. |
| Title | **Start** or **How to Play**. Space, Enter or a gamepad Start button also begins. |
| Rulebook | Tap the book to open it, then a tab along the top. Left / Right or Q / E (or the gamepad bumpers / D-pad) change tabs. |
| Pause | The pause button, Esc, P, or gamepad Start. The menu has Resume, Mute, language, Main menu and Restart Run. Esc, P or gamepad B / Back closes it. Main menu asks first: a run is only kept in memory, so leaving it loses every day's progress. |
| Gamepad | The left stick moves a cursor on the desk. A selects; hold A to drag. |
| Mute / language | Buttons on the title screen and in the pause menu. Mute is remembered like the language and the last club you picked. |

## Features

- **24 clubs to support**, each with its real stadium, capacity and day-8 rival. Three further clubs (Arsenal, Godoy Cruz, Patronato) appear only as opponents. Club crests, names and colours come from `game/clubs.ts`.
- **Club kits on the fans.** Home and away supporters wear that club's shirt pattern (River's sash, Boca's gold band, Vélez's V, Newell's halves, and so on). About one home fan in five wears a plain shirt in the club colour, so the queue does not look cloned.
- **Spanish (es-AR) by default**, with a full English translation (voseo, *hinchada*, *socio*, DNI, *fecha*).
- **Fan dialogue** by Hooligan: flawed fans offer an excuse that matches their flaw, valid fans greet you, and they react when you let them in or turn them away. Every so often (about every 16 seconds) someone in the queue shouts, chants for your club, or taunts its rival — more often on a derby day.
- **A looping theme** through every screen, quieter under the crowd at the booth, plus radio chatter and booth sound effects. When crowd chants are listed in `game/chants.ts`, a new run shuffles them and each fecha plays the next one, with no repeats until the list is exhausted (drop a file in `game/assets/audio/chants/` and add its filename to that list).
- **Optional booth upgrades** on the night ledger: a faster stamp (40) and a desk lamp (50) for faded papers.

## Cheats and debug commands

Debug commands live in `game/debug.ts` and are registered at boot, so they work from any screen. The Phaser AE play tool can list and run them:

```sh
npm run -s play -- "cheat"
npm run -s play -- "cheat match-day 3"
npm run -s play -- "cheat club river 8"
```

`game/NOTES.md` also mentions an in-game console on the backquote (`` ` ``) key.

Useful commands:

| Command | What it does |
| --- | --- |
| `match-day n` | Start fecha *n* (1–8) as a player would find it, with typical savings. |
| `club <slug> [day]` | Support a club (`river`, `boca`, `talleres`, …) and start that fecha of a new run. |
| `screen title\|teams\|ledger\|pause\|end` | Jump to a screen. |
| `lang en\|es` | Set the language (a screen already open keeps its words until you enter it again). |
| `spawn-fan home\|rival\|vip\|press\|bribe [valid\|flawed\|<flaw>]` | Send that kind of fan to the window next. |
| `queue-shout [auto\|queue\|chant\|taunt\|flavor]` | Make someone in the queue shout now. |
| `chant [id\|random]` | Force the day's crowd chant, pick a random one, or with no argument list the current pick. |
| `stamp approve\|deny` | Stamp the papers at the window. |
| `kickoff-rush` | Start the rush now. |
| `give faster-stamp\|desk-lamp` | Add a booth upgrade. |
| `give-money` | Add 100 to savings. |
| `win-day` / `lose-citation` / `end-run` / `end-screen trip\|tv\|lose` | Force an outcome through the game's own path, or open the end screen. |
| `unlimited-time` / `infinite-citations` / `free-needs` | Toggles: freeze the shift clock, ignore citation counts, or make rent free (cuotas still cost). |
| `trip-night n [coins] [cuotas]` / `cuotas n` / `tapa-force <id\|off>` / `tapa-state` / `tapa-share` | The Libertadores trip and the front page: open a night with cuotas paid, force a headline, read it, share it. |
| `autopilot on\|off` | An ~80% accurate clerk plays the shifts, for tuning the economy. |
| `sim-report [day\|clear]` | Print the money and fans of shifts already played. |
| `doc-sheet 0\|1\|10\|11\|-1` | Show papers at twice the size, or hide the sheet. |
| `audit-names [n]` | Generate *n* fans (default 200) and report name / face / DNI sex mismatches. |

`inspect` (from `npm run -s play`) reports the run and the current shift.

## Development

### Prerequisites

- **Node.js 20**, the version GitHub Actions uses to build the game.
- A **Phaser AE** account. The engine, expansion packs, and local project record are not in the repository.

### First-time local setup

Run these commands from the repository root. The CLI opens a browser for sign-in, then builds a temporary sibling project to download the local-only Phaser files. Copy only those generated files into this checkout:

```sh
npm install --no-save @phaser-ae/cli@0.8.1
npx -y @phaser-ae/cli login
npx -y @phaser-ae/cli build derecho-de-admision ../derecho-de-admision-ae-setup
cp -R ../derecho-de-admision-ae-setup/phaser .
cp -R ../derecho-de-admision-ae-setup/game/node_modules game/
mkdir -p .phaser
cp ../derecho-de-admision-ae-setup/.phaser/build.json .phaser/
```

The temporary build creates a Phaser AE build-room record but does not publish a game version. Keep the temporary folder until the copy commands finish; it can then be removed. These setup commands are only needed once per checkout. They assume `phaser/`, `game/node_modules/`, and `.phaser/build.json` are not already present.

For CI, `node scripts/ci-setup.mjs` installs the engine and packs from `game/manifest.json` using `PHASER_AE_TOKEN`. Never commit the token or check in `phaser/` or `node_modules/`.

### Run locally

From the repository root, start the game and open [http://localhost:4173](http://localhost:4173). The server rebuilds when game code changes; press Ctrl+C to stop it.

```sh
npm run -s serve
```

### Other commands

| Command | What it does |
| --- | --- |
| `npm run -s build` | Typecheck and bundle the game into `dist/`. This is the same command CI uses. |
| `npm run -s smoke` | Build, then play the game headless for a short run and report PASS or FAIL. |
| `npm run -s play -- "<steps>"` | Open the game in a browser with a held clock, for screenshots and scripted checks. `npm run -s play -- stop` closes it. |
| `npm run -s typecheck` | TypeScript only, no bundle. |
| `npm run -s test:e2e:install` | One time: install the end-to-end test tooling and the Playwright WebKit browser (see [End-to-end tests](#end-to-end-tests)). |
| `npm run -s test:e2e` | Run the end-to-end regression tests against the built game in `dist/` (builds it first if `dist/` is missing). |
| `npm run -s bake` | Regenerate the engine bindings after editing `game/manifest.json` by hand. |
| `node art-sets/switch.mjs on\|off` | Flip between real clubs (`on`, the default) and the fictional CELESTE set (`off`). Copies art and rewrites `REAL_CLUBS` in `game/config.ts`. |

Do not run `npm run publish` unless you have been asked to put a build on phaser.io.

### End-to-end tests

`tests/e2e/` holds a [Playwright](https://playwright.dev) suite that plays the built game in **WebKit** (the Safari engine) and checks that today's behaviour keeps working: boot with no console errors, the title and the language switch, team select, a shift at the booth (papers, approve and deny stamps, the correct-denial bonus, citations), the end-of-day ledger and bills, the eight match days, the pause menu, Unión and Colón as rivals, membership passes in their holder's club colours, the morning rules briefing, dragging papers across the table, El capo de la barra, the booth shop, Colón and Ferro on team select and the fan-variety audits. To keep CI short it runs in one project, `desktop-es`: desktop WebKit (1280×800) in es-AR, the game's main language. English is covered by the tests of the language switch itself.

```sh
npm run -s test:e2e:install        # once: npm ci in tests/e2e + playwright install webkit
npm run -s build                   # the tests play whatever is in dist/ (the runner builds it if it is missing)
npm run -s test:e2e                # the whole suite (desktop-es)
npm run -s test:e2e -- specs/pause.spec.ts -g "Restart"  # one file / one test
```

On Linux CI use `npm --prefix tests/e2e run install-browsers:ci`, which also installs WebKit's system libraries. A failed test leaves a screenshot and a trace under `tests/e2e/test-results/`; open a trace with `npx playwright show-trace <trace.zip>` from `tests/e2e/`.

The tests never sleep. After boot the game clock is held, so game time only moves when a test calls `advance()`; they send fans with the `spawn-fan` debug control and assert on `game.inspect().state` (the run) instead of on pixels, with one exception, the membership-pass colour check, which counts blue and red pixels. The only on-screen words the tests depend on are listed in `tests/e2e/support/strings.ts`: if you change that copy, update it there. A pull request that adds a mechanic should add its own `tests/e2e/specs/<feature>.spec.ts` on top of these (see `tests/e2e/README.md`).

### Project structure

| Path | What it is |
| --- | --- |
| `package.json` | npm scripts for build, serve, smoke and the Phaser AE CLI. |
| `scripts/ci-setup.mjs` | Installs the engine and packs with `PHASER_AE_TOKEN`. |
| `.github/workflows/` | Production Pages deploy and per-PR previews. |
| `game/main.ts` | Boot: load assets, register scenes, start the title. |
| `game/config.ts` | `REAL_CLUBS`, the current home club, and the correct-denial bonus. |
| `game/clubs.ts` | Every club: colours, stadium, capacity tier, day-8 rival. |
| `game/kits.ts` | Shirt patterns for every crest club. |
| `game/days.ts` | The eight fechas, rulebook tabs, fixtures and rule text. |
| `game/run.ts` | Run state, pay, rent, cuotas and night-time bills. |
| `game/trip.ts`, `game/frontPage.ts` | The Libertadores trip rules and the nightly front page (Compartir tapa). |
| `game/i18n.ts` | Every player-facing string, in English and es-AR. |
| `game/fanLines.ts` | Fan dialogue, club chants and taunts. |
| `game/debug.ts` | Cheat commands. |
| `game/fans.ts` / `game/papers.ts` | Fan generation, planted flaws, and the documents. |
| `game/sounds.ts` / `game/mute.ts` | Theme, SFX, and the remembered mute setting. |
| `game/scenes/` | `Title`, `TeamSelect`, `Play`, `Pause`, `Ledger`, `End`. |
| `game/assets/` | Art and audio the game loads (`assets.json` / `manifest.json` list them). |
| `game/docs/` | Generated Phaser AE manuals. Do not edit these by hand. |
| `art-sets/` | Real and fictional art sets, plus `switch.mjs`. |
| `design/` | Design document and guides. |
| `docs/` | Design docs: start at [docs/README.md](docs/README.md). `docs/images/` holds the README screenshots. |
| `content/dialogue/` | Dialogue sources and generators (see [docs/content/dialogue-and-i18n.md](docs/content/dialogue-and-i18n.md)). |
| `phaser/` | The engine (gitignored; installed locally and in CI). |
| `dist/` | Build output (gitignored; published to the `gh-pages` branch). |

`game/engine.ts` is generated. Do not edit it.

### Internationalization

All player-facing copy lives in `game/i18n.ts` as `[english, es-AR]` pairs. `t('key')` and `t('key', { name: value })` return the string in the current language; `{name}` placeholders are filled from the object you pass. Use `tk('key')` when the key is built at run time (a rule id, a flaw kind). Lists of lines (radio chatter, queue shouts) go through `tl('key')` and must have the **same length** in both languages, so a pick by index stays in sync.

To add a string:

1. Add a `'section.name': ['English text', 'Texto en es-AR']` entry to the `T` object in `game/i18n.ts`.
2. Call `t('section.name')` (or `t('section.name', { … })`) from the scene or system that needs it.
3. Keep the Spanish as spoken in Argentina: voseo, *hinchada*, *socio*, DNI, *fecha*, and so on.

Club colours that vary per club are stored on the club itself (`words: [en, es-AR]` in `game/clubs.ts`) rather than as i18n keys. Fan excuses, reactions, chants and taunts live in `game/fanLines.ts` and are wired through `i18n.ts`.

The language is stored under the `derecho-de-admision:` save prefix, alongside the last club and mute. A first launch with no saved language is always es-AR.

### Adding a club

A club can appear as an opponent as soon as it has a crest. It is **pickable** (the player can support it) only when it also has a stadium in `game/clubs.ts`.

1. Add crest art at `art-sets/real/art/crests/<slug>.png` and a small version at `art-sets/real/art/crests/small/<slug>.png`, then copy them into `game/assets/art/crests/` (or run `node art-sets/switch.mjs on` from the repo root, which does that copy).
2. Add the slug to the `CRESTS` list in `art-sets/switch.mjs`. That script also writes the `src-crest-*` entries in `game/assets.json` and `game/manifest.json` when you run it with `on`.
3. Add a `CLUB_DATA` entry in `game/clubs.ts`: slug, display names, colours, `words`, and either a stadium (pickable) or `stadium: null` (opponent only). Set `rival` for the day-8 derby if the club is pickable or is someone else's rival.
4. Add a kit in the `KIT` map in `game/kits.ts` (`solid`, `stripes`, `sash`, `band`, `vee` or `halves`).
5. Optionally add a chant, a chant tag and taunts in `CLUB_CHANTS` in `game/fanLines.ts`.

Capacity tiers are derived from the stadium (or from a shared ground): under 30,000 is small (queue ×0.9, rent 22), 30,000–50,000 is mid (×1.0, rent 25), over 50,000 is large (×1.15, rent 28).

## Deployment

Production is **GitHub Pages**, from the `gh-pages` branch, at [https://emasuriano.github.io/derecho-de-admision/](https://emasuriano.github.io/derecho-de-admision/).

A push to `main` (or a manual run of the workflow) triggers `.github/workflows/deploy.yml`: Node 20, `npm install --no-save @phaser-ae/cli@0.8.1`, `node scripts/ci-setup.mjs` with the `PHASER_AE_TOKEN` repository secret, `npm run -s build`, then [JamesIves/github-pages-deploy-action](https://github.com/JamesIves/github-pages-deploy-action) publishes `dist/` to `gh-pages`. The deploy leaves the existing `pr-preview/` folder in place (`clean-exclude`).

Each pull request also runs the end-to-end tests, via `.github/workflows/e2e.yml`: one job builds the game (it needs `PHASER_AE_TOKEN`), then one job downloads that build and runs the Playwright suite with WebKit. On pull requests from forks, which do not get the secret, the workflow is skipped.

Each pull request also gets a preview, via `.github/workflows/preview.yml` and [rossjrw/pr-preview-action](https://github.com/rossjrw/pr-preview-action). After the workflow has run, the preview is at:

`https://emasuriano.github.io/derecho-de-admision/pr-preview/pr-N/`

(replace `N` with the pull request number). Closing the PR removes that preview. Pull requests from forks do not receive `PHASER_AE_TOKEN`, so their preview build is expected to fail.

## Contributing

Please open **one pull request per change**, so each can be reviewed on its own.

Branch off the latest `origin/main` in a new git worktree, rather than switching the main clone (it may already be on another branch with local work):

```sh
git fetch origin
git worktree add ../dda-wt-<topic> -b feature/<topic> origin/main
cd ../dda-wt-<topic>
# …make the change, then:
git add <only the files for this change>
git commit -m "<a short description of this change>"
git push -u origin feature/<topic>
```

If your change alters how the game behaves, run `npm run -s test:e2e` before opening the PR and add or update a spec in `tests/e2e/specs/`.

Do not force-push, and do not commit `phaser/`, `node_modules/` or `.env` files. A preview of the PR will appear at the URL above once CI has built it.

## Credits

- **Art.** Pixel art for the booth, papers, fans, title, rulebook and club crests was made for this project by the Artist.
- **Dialogue.** Fan excuses, reactions, queue shouts, chants and taunts were written by Hooligan.
- **Music and sound.** The looping theme is an arrangement of *Muchachos* by La Mosca. The original composition is copyrighted by its rightsholders; this repository does not claim any rights to it. Booth sound effects and crowd ambience were made for the game.
- **Club marks.** Real club names, crests and kit colours are trademarks of their clubs, included here for fan use in the game. The AFA crest appears on the title and the rulebook; AFA is not a playable club.
- **Engine.** Built with [Phaser AE](https://phaser.io) on [Phaser](https://phaser.io).

## License

This repository does not include a license file yet.
