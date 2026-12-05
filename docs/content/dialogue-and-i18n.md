# Dialogue and internationalization

*Shipped. Player-facing copy is always a pair `[english, es-AR]`. First launch with no saved language is **es-AR**, whatever the browser language is (`initLang` in `game/i18n.ts`). A later choice is saved under the `derecho-de-admision:` save prefix, alongside the last club and mute.*

## Where lines live

| Kind | Shipped file in the repo | Role |
| --- | --- | --- |
| UI, rules, HUD, ledger, end screen, shop chrome | `game/i18n.ts` (`T` for single strings, `L` for lists) | `t('key')`, `t('key', { name })`, `tk('key')` when the key is built at run time, `tl('key')` for lists |
| Fan excuses, hellos, reactions, queue shouts, bluffs, chants, taunts | `game/fanLines.ts` (`FAN_LISTS`, `CLUB_CHANTS`) | Wired through `i18n.ts` (`excuse.*`, `hello.*`, `denied`, `approved`, `queue`, `bluff`, `fine`, `flavor`, `terraceLine`) |
| El capo: intro, daily requests, muchacho window / approve / deny lines, night notes, consequences, El Turco on day 8, epilogues | `game/capoLines.ts` (`CAPO_LINES`, titles) | `capoLine(beat)` / `capoTitle` in `game/capo.ts` |
| Shop names, details, barks, Gauchito save line, Leo confessions, muchacho winks, shop UI | `game/upgradeLines.ts` (`UPGRADE_TEXT`, `MATTIOLI_CONFESSIONS`, `MUCHACHO_WINKS`, `SHOP_UI`, `GAUCHITO_SAVE`) | `game/upgrades.ts`, `game/shop.ts` |
| Club colour words | `words: [en, es-AR]` on each club in `game/clubs.ts` | `colorsOf` in `game/days.ts` |
| Home-club brand | `brand()` in `game/config.ts` | Rewrites `CELESTE`, `Celeste` and `ESTADIO CELESTE` in any string that goes through `t` / `tk` / `tl` / capo and upgrade line helpers |

### Sources and generators (`content/dialogue/`)

Hooligan's editable sources and the generators that produce the TypeScript modules live in `content/dialogue/`:

| Source | Generator | Output |
| --- | --- | --- |
| `capo-lines.json` (`capo-lines.md` is the readable twin) | `build_capo_lines.py` | `game/capoLines.ts` |
| `upgrade-lines.json` (`upgrade-lines.md`) | `build_upgrade_lines.py` | `game/upgradeLines.ts` |
| `fan-lines.json` (`fan-lines.md`) | `build_fan_lines.py` writes the JSON and MD from its own data | `game/fanLines.ts` is hand-wired from the JSON (no generator); keep it in sync by hand |

Regenerate from the repo root (Python 3; `-X utf8` is needed on Windows):

```sh
python -X utf8 content/dialogue/build_fan_lines.py
python -X utf8 content/dialogue/build_capo_lines.py content/dialogue/capo-lines.json game/capoLines.ts
python -X utf8 content/dialogue/build_upgrade_lines.py content/dialogue/upgrade-lines.json game/upgradeLines.ts
```

Running the capo and upgrade generators on the committed JSON reproduces the shipped `.ts` files exactly. Keep both languages in lockstep, and run `cheat shop-audit` / `shop-lines-audit` after changing upgrade numbers or confession lines.

## Voice

Spanish is **es-AR**: voseo (*sellálo*, *mirá*, *tenés*), *hinchada*, *socio*, *DNI*, *fecha*, *trucho*, *boletería*. English is informal booth talk, not formal British.

`CELESTE` in copy is a brand token, not a leftover fictional name, once `brand()` has run.

## How to add a UI string

1. Add a `'section.name': ['English text', 'Texto en es-AR']` entry to the `T` object in `game/i18n.ts`.
2. Call `t('section.name')` or `t('section.name', { date, n, who, … })`. Placeholders are `{name}` and are filled from the object you pass.
3. Use `tk('section.name')` only when the key is built at run time (a rule id, a flaw kind). Missing keys return the key string itself.

## How to add fan lines

Lists are `[en[], es[]]`, **the same length in both languages**, so a pick by index stays in sync (`tl` in `game/i18n.ts`).

Pools already in `FAN_LISTS` / headers of `fanLines.ts`:

| Key | Typical count (shipped) | When it plays |
| --- | --- | --- |
| `excuse.<flaw>` | 8 per kind, including `rival` and `rival-hidden` | **Not played since the difficulty ramp** (they told the player which fan was flawed). Kept in the file for reuse |
| `greet.neutral`, `greet.nervous` | 6 / 6 (**placeholders**, `game/placeholderLines.ts`) | Every fan's hello, clean or flawed: nervous at `NERVOUS_RATE` (0.3), otherwise neutral |
| `hello.home`, `hello.rival`, `hello.vip`, `hello.press`, `hello.bribe` | various | Mixed into the neutral hello, by fan type |
| `arrival.valid` | 14 | **Not played since the difficulty ramp** ("all in order" lines told the player a fan was clean) |
| `denied`, `approved` | 14 / 10 | After the stamp |
| `queue` | 20 | Queue shouts |
| `bluff`, `fine` | 8 / 8 | After a question miss (flawed vs valid) |
| `flavor` | 2 | Unmapped lines (pyro, Avellaneda). There is no pyro or drunkenness rule yet |
| `confess.<flaw>` | in `i18n.ts` `L` / `T` | When questioning catches the flaw; `flare` has a single pair in `T` |

`EXCUSE_KINDS` in `fanLines.ts` is the list `spawn-fan` accepts as a flaw flag. If you add a new flaw kind, add it there, add `confess.<kind>`, and add a maker in `game/fans.ts`. No arrival line is needed: fans never announce their flaw.

**Placeholder lines.** `game/placeholderLines.ts` holds the difficulty ramp's stand-in text (`PLACEHOLDER_LISTS` for pools, `PLACEHOLDER_T` for single lines), spread into `L` and `T` in `game/i18n.ts`. Replace the text there when Hooligan's lines land; keep the keys.

Club chants and taunts: add a `CLUB_CHANTS` entry for the slug (`chant`, `tag`, `taunts`), both languages. `terraceLine` picks queue / chant / taunt / flavor; derby days lean on taunts.

## How to add capo or shop lines

Beats in `capoLines.ts` are `[en[], es[]]`, index-aligned, same shape as `L`. Request keys follow `capo.request.day{n}` or `capo.request.day{n}.{count}` when a count-specific line exists (`capoStartDay` in `game/capo.ts`).

Shop item `detail` texts embed numbers (15%, 25%, +3, costs, nights). If you change a constant in `upgrades-data.ts`, change the matching `detail` and run `cheat shop-audit`. Confession lines are keyed by flaw kind in `MATTIOLI_CONFESSIONS` — only those eight kinds can confess today: `expired-id`, `name`, `ticket-crest`, `no-ticket`, `ticket-date`, `photo`, `member-old`, `no-vax`.

## Radio

Radio chatter lives as lists in `game/i18n.ts` and is played beside the stadium radio (`radioTerrace`, `radioSay`). It is written lines, not recorded voice.
