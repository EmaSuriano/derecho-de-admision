# Derecho de Admisión — design documentation

Working design docs for [EmaSuriano/derecho-de-admision](https://github.com/EmaSuriano/derecho-de-admision). If you clone the repo to keep working, this set is meant to go in the repository so the rules, numbers, clubs, capo, upgrades and content conventions sit next to the code.

**Source of truth for what is shipped:** the code on `main`. These pages quote real constants and file paths from commit `50f165c` (4 Dec 2026), which includes PRs #18 (El capo de la barra) and #19 (booth upgrades shop). Where an earlier design call differs from the code, the code value is documented in place and the design value is listed in [tuning-notes.md](tuning-notes.md).

The older brief, archived at [`archive/gdd-v1.md`](archive/gdd-v1.md), is the original export. It is outdated on language, eviction, stamp target, club pick, capo and the shop. Prefer this pack.

## Names

| Name | Where it appears |
| --- | --- |
| **Derecho de Admisión** (Right of Admission) | Current title on the title screen and in `package.json` |

Live build: [https://emasuriano.github.io/derecho-de-admision/](https://emasuriano.github.io/derecho-de-admision/)

## Feature status (as of `main`)

| Feature | Status | Where |
| --- | --- | --- |
| Eight-day booth loop, papers, rulebook, questioning, stamps | **Shipped** | `game/scenes/Play.ts`, `game/days.ts`, `game/fans.ts`, `game/papers.ts` |
| Economy, dismissal, eviction | **Shipped** | `game/run.ts`, `game/scenes/Ledger.ts` |
| Libertadores trip (5 cuotas of 70), endings Estuve ahí / La vi por la tele, nightly front page with Compartir tapa | **Shipped** (placeholder headline copy until Hooligan's lines land) | `game/trip.ts`, `game/frontPage.ts`, `game/scenes/Ledger.ts`, `game/scenes/End.ts` |
| Club pick, stadiums, capacity tiers, day-8 derby | **Shipped** | `game/clubs.ts`, `game/scenes/TeamSelect.ts` |
| Faster Stamp, Desk Lamp | **Shipped** (legacy shop items) | `game/upgrades-data.ts` |
| El capo de la barra (meters, muchachos, night roll, day-8 flares, epilogues) | **Shipped** (PR #18) | `game/capo-data.ts`, `game/capo.ts` |
| Booth shop: Termo y mate, Estampita del Gauchito Gil, Foto de Leo Mattioli | **Shipped** (PR #19) | `game/upgrades-data.ts`, `game/upgrades.ts`, `game/shop.ts` |
| Spanish (es-AR) default + English | **Shipped** | `game/i18n.ts` |
| Fan / capo / upgrade lines (es-AR + en) | **Shipped** | `game/fanLines.ts`, `game/capoLines.ts`, `game/upgradeLines.ts` |
| Real-person art for Leo Mattioli; painted icons for new shop items | **Not shipped** — code-drawn placeholders in `game/upgradeArt.ts` | |
| Deny-reason picker (cite a flaw when denying) | **Not shipped** — any correct denial counts | |
| License file | **Not shipped** | |

## Documentation index

| Page | Contents |
| --- | --- |
| [design/overview.md](design/overview.md) | Pitch, core loop, pillars, screens, win/lose |
| [design/rules-and-documents.md](design/rules-and-documents.md) | Document types, each flaw / reject reason, the day it appears |
| [design/economy.md](design/economy.md) | Pay, bribes, citations, the night screen, the Libertadores trip, the front page, dismissal |
| [design/days-and-pacing.md](design/days-and-pacing.md) | Day-by-day table: length, rush, weather, rules, spawn |
| [design/clubs-and-stadiums.md](design/clubs-and-stadiums.md) | Club list, stadiums, capacities, rival map |
| [design/capo.md](design/capo.md) | El capo de la barra |
| [design/upgrades.md](design/upgrades.md) | Booth upgrades shop |
| [content/dialogue-and-i18n.md](content/dialogue-and-i18n.md) | Where lines live, es-AR / en, how to add them |
| [art-and-audio.md](art-and-audio.md) | Asset paths and conventions |
| [tuning-notes.md](tuning-notes.md) | Open questions, playtest retunes, design vs code |

## How to run, build and deploy

### Prerequisites

- **Node.js 20** (the version GitHub Actions uses).
- A **Phaser AE** login. The engine and packs are not in the repository. Export a local Phaser AE token as `PHASER_AE_TOKEN` when installing them. Never commit the token, paste it into chat, or check in `phaser/` or `node_modules/`.

### Install

From the repository root:

```sh
npm install --no-save @phaser-ae/cli@0.8.1
node scripts/ci-setup.mjs
```

`scripts/ci-setup.mjs` uses `PHASER_AE_TOKEN` to download the engine into `phaser/` and to fetch the packs named in `game/manifest.json`. If `phaser/` is already present, you can skip this.

### Commands

| Command | What it does |
| --- | --- |
| `npm run -s build` | Typecheck and bundle into `dist/`. Same command CI uses. |
| `npm run -s serve` | Serve at `http://localhost:4173` and rebuild on change. |
| `npm run -s smoke` | Build, then play headless for a short run and report PASS or FAIL. |
| `npm run -s play -- "<steps>"` | Open the game in a browser with a held clock. `npm run -s play -- stop` closes it. |
| `npm run -s typecheck` | TypeScript only, no bundle. |
| `npm run -s bake` | Regenerate engine bindings after editing `game/manifest.json` by hand. |
| `node art-sets/switch.mjs on\|off` | Flip real clubs (`on`, default) vs the fictional CELESTE set (`off`). Copies art and rewrites `REAL_CLUBS` in `game/config.ts`. |

Do not run `npm run publish` unless you have been asked to put a build on phaser.io.

### Deployment

Production is **GitHub Pages**, from the `gh-pages` branch, at https://emasuriano.github.io/derecho-de-admision/.

A push to `main` (or a manual workflow run) triggers `.github/workflows/deploy.yml`: Node 20, CLI install, `scripts/ci-setup.mjs` with the `PHASER_AE_TOKEN` repository secret, `npm run -s build`, then `dist/` is published to `gh-pages` (the existing `pr-preview/` folder is kept).

Each pull request also gets a preview, via `.github/workflows/preview.yml`, at:

`https://emasuriano.github.io/derecho-de-admision/pr-preview/pr-N/`

Closing the PR removes that preview. Pull requests from forks do not receive `PHASER_AE_TOKEN`, so their preview build is expected to fail.

### Contributing

Open **one pull request per change**. Branch off the latest `origin/main` in a new git worktree. Do not force-push, and do not commit `phaser/`, `node_modules/` or `.env` files.

## Cheats and debug commands

Registered in `game/debug.ts` (plus `game/capoDebug.ts` and `game/upgradesDebug.ts`) at boot, so they work from any screen. The Phaser AE play tool can list and run them:

```sh
npm run -s play -- "cheat"
npm run -s play -- "cheat match-day 3"
npm run -s play -- "cheat club river 8"
```

`game/NOTES.md` also mentions an in-game console on the backquote (`` ` ``) key. Add `?debug` to the page URL to log capo meters, night rolls, shop purchases, confessions, winks and cancelled cards to the console. `?capoSeed=123` repeats a run's capo rolls.

`inspect` (from `npm run -s play`) reports the run, the capo meters and the current shift.

### General

| Command | What it does |
| --- | --- |
| `match-day n` | Start fecha *n* (1–8) as a player would find it, with typical savings (`SAVED_PER_DAY` = 14 extra coins per prior day). |
| `club <slug> [day]` | Support a club (`river`, `boca`, `talleres`, …) and start that fecha of a new run. |
| `screen title\|teams\|ledger\|pause\|end` | Jump to a screen. |
| `lang en\|es` | Set the language (a screen already open keeps its words until you enter it again). |
| `spawn-fan home\|rival\|vip\|press\|bribe [valid\|flawed\|<flaw>]` | Send that kind of fan to the window next. |
| `queue-shout [auto\|queue\|chant\|taunt\|flavor]` | Make someone in the queue shout now. |
| `stamp approve\|deny` | Stamp the papers at the window. |
| `kickoff-rush` | Start the rush now. |
| `give faster-stamp\|desk-lamp` | Add a legacy booth upgrade. For the new shop items use `shop-give`. |
| `give-money` | Add 100 to savings. |
| `trip-night n [coins] [cuotas] [rentMissed]` | Open the night screen of night *n* with these coins and cuotas already paid. |
| `cuotas n` / `tapa-force <id\|off>` / `tapa-state` / `tapa-share` | Set the cuotas paid, force a front-page headline, read the front page (JSON), press Compartir tapa. |
| `win-day` / `lose-citation` / `end-run` / `end-screen trip\|tv\|lose\|evict` | Force an outcome through the game's own path, or open the end screen. |
| `unlimited-time` / `infinite-citations` / `free-needs` | Toggles: freeze the shift clock, ignore citation counts, or make rent free (cuotas still cost). |
| `autopilot on\|off` | An ~80% accurate clerk plays the shifts, for tuning the economy. |
| `sim-report [day\|clear]` | Print the money and fans of shifts already played. |
| `doc-sheet 0\|1\|10\|11\|-1` | Show papers at twice the size, or hide the sheet. |
| `audit-names [n]` | Generate *n* fans (default 200) and report name / face / DNI sex mismatches. |
| `audit-parts [n]` | Roll *n* faces (default 20,000) and report part mismatches. |
| `last-bubble` | Report the last speech bubble painted (wrap and whether it fits). |

### El capo

| Command | What it does |
| --- | --- |
| `capo-debug on\|off` | Log meters, night rolls and outcomes to the console (`[capo]`). |
| `capo-meters <respeto> <confianza>` | Set the hidden meters (0–10). |
| `capo-muchacho el-tano\|chueco\|la-pulga\|gordo-mario` | Send that muchacho to the window next. |
| `capo-consequence <id> [night]` | Queue a consequence to land on a night (default: tonight). |
| `capo-next-day fila\|infiltrado\|soplo\|inspeccion\|vista\|sinpaga` | Set up today's shift as a consequence would, then restart it. |
| `capo-next` | From the ledger, start the next match day without paying bills. |
| `capo-night` | Run tonight's capo roll now. |
| `capo-note-close` | Close El Turco's note if it is up. |
| `capo-peek` / `capo-state` | Booth view / full capo state as JSON. |
| `capo-epilogue <respeto> <confianza>` | Open the end screen with that epilogue. |

### Booth shop

| Command | What it does |
| --- | --- |
| `shop-night n [coins]` | Go to the ledger of night *n* with this many coins (default 60), bills still to pay. |
| `shop-open` | Open the shop window (ledger must be up). |
| `shop-detail <id>` | Open an upgrade's detail panel. |
| `shop-give <id>\|all\|clear` | Own an upgrade for free, own all, or clear. |
| `shop-force confess\|wink\|none\|off` | Force every photo roll to hit or miss. |
| `shop-state` | Item states, Termo bonus, photo odds and the shift clock (JSON). |
| `shop-audit` | Check that every number in the detail texts agrees with `upgrades-data.ts`. |
| `shop-lines-audit` | Paint every confession and wink as a speech bubble and report overflows. |

## Project map (short)

| Path | What it is |
| --- | --- |
| `game/config.ts` | `REAL_CLUBS`, the current home club, `DENY_BONUS` |
| `game/clubs.ts` | Clubs, stadiums, capacity tiers, rivals |
| `game/days.ts` | Eight fechas, rulebook tabs, fixtures, rule text |
| `game/run.ts` | Run state, pay, rent, cuotas, night bills |
| `game/trip.ts` | The Libertadores trip rules and the front-page headline priority (pure; `node scripts/check-trip.ts`) |
| `game/frontPage.ts` | The nightly front page: painted page, Compartir tapa PNG export |
| `game/capo-data.ts` / `game/upgrades-data.ts` | Every tunable number for the capo and the shop |
| `game/fans.ts` / `game/papers.ts` | Fan generation, planted flaws, documents |
| `game/i18n.ts` | Player-facing UI strings (en / es-AR) |
| `game/scenes/` | `Title`, `TeamSelect`, `Play`, `Pause`, `Ledger`, `End` |
| `game/assets/` | Art and audio the game loads |
| `art-sets/` | Real and fictional art sets, plus `switch.mjs` |
| `game/engine.ts` | Generated. Do not edit it. |
| `game/docs/` | Generated Phaser AE manuals. Do not edit these by hand. |
