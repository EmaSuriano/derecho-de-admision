# Economy, the Libertadores trip and dismissal

*Shipped numbers. Sources: `game/run.ts`, `game/config.ts` (`DENY_BONUS`), `game/clubs.ts` (`CAPACITY_TIERS`), `game/scenes/Play.ts` (pay on decide), `game/scenes/Ledger.ts` (night), `game/trip.ts` (cuotas, endings, front-page headline). Design values that differ are in [tuning-notes.md](../tuning-notes.md).*

## Shift pay

A **correct** decision (admit a valid fan, or deny a flawed one) pays:

```
PAY_PER_FAN
  + PAY_PER_EXTRA_DOC × max(0, docs.length − 2)
  + (rush ? RUSH_BONUS : 0)
  + (correct denial ? deny bonus : 0)
```

| Constant | Value | File | Meaning |
| --- | --- | --- | --- |
| `PAY_PER_FAN` | 5 | `game/run.ts` | Base pay for a correctly handled fan |
| `PAY_PER_EXTRA_DOC` | 1 | `game/run.ts` | **Shipped and applied.** Extra coin per paper beyond the two everyone starts with (DNI + ticket, or DNI + VIP/press pass). The comment in `run.ts` still calls this a tuning option that can be set to 0 for a flat +5 |
| `RUSH_BONUS` | 2 | `game/run.ts` | Added during the kickoff rush |
| `DENY_BONUS` | 5 | `game/config.ts` | Extra pay when the denied fan actually has a flaw. No cap per shift |
| `CONFESS_DENY_BONUS` | 3 | `game/upgrades-data.ts` | Replaces `DENY_BONUS` when Leo Mattioli made the fan confess |
| `BRIBE_PAY` | 15 | `game/run.ts` | From day 3. Drag the banknote onto the desk to take it. Leaving it in the tray refuses it |
| `CITATION_DOCK` | 5 | `game/run.ts` | Deducted from today's wages when a citation is docked; from day 5 `citationDock(day, n)` escalates 5, 5, 10, 15 within the day |
| `START_SAVINGS` | 5 | `game/run.ts` | Opening savings |

Typical papers on a general fan, and so typical extra-doc pay:

| Days | Papers | Extra-doc coins | Base correct pay (calm) |
| --- | --- | --- | --- |
| 1–2 | DNI + ticket | 0 | 5 |
| 3 | + membership | 1 | 6 |
| 4–8 | + vaccination | 2 | 7 |
| VIP (5+) / press (6+) | DNI + pass + vax | 1 | 6 |

A correct denial adds +5 (or +3 if confessed) on top of that pay, including during the rush.

### What counts as a correct denial

- **Days 1-5:** there is no reason picker. Stamping Denied on a flawed fan is the right reason (`game/scenes/Play.ts`, `game/config.ts` comment). **From day 6** (`REASON_FROM_DAY`) a deny names the broken rule from a picker; a wrong reason is a wrong call: no pay, no +5 and a citation (see [rules-and-documents.md](rules-and-documents.md)). Denying a valid fan is a citation and pays nothing. Admitting a flawed fan is a citation (the slip names the real rule). Admitting a fan who just confessed to Leo is a citation with **no warning**.
- Letting a **muchacho** through is a special case: no admit pay and no citation for the flaw itself, unless the caught roll hits (see [capo.md](capo.md)). Taking Gordo Mario's bribe still adds `BRIBE_PAY`. Denying a muchacho pays the normal correct-denial wages.

`Sin paga` (a club-police consequence) makes the next shift's first 5 admits pay 0.

`net()` in `game/run.ts` is `max(0, pay + bribes + denyBonusTotal − dock)`. Confessed denials subtract the 2-coin difference so the ledger total uses +3 for those.

## Citations and dismissal

| Constant | Value | Meaning |
| --- | --- | --- |
| `FREE_WARNINGS` | 2 | Each day's first citations only warn, unless an Inspection day sets warnings to 0. **From day 5 one** (`freeWarningsOn` in `game/days.ts`, `DayInfo.freeWarnings`) |
| `DISMISS_LIMIT` | 7 | Docked citations across the **whole run** before dismissal (5 before the difficulty ramp; `cheat ramp legacy` brings back 5 and no wipe) |
| `PERFECT_SHIFT_FANS` | 8 | A **perfect shift** (at least 8 fans, no wrong call and no slip of any kind, warnings included) takes **one strike off** the run total at the night tally, never below 0 (`perfectShiftWipe` in `game/run.ts`) |
| `CITATION_DOCK` | 5 | Coins taken from today's wages when a citation is docked. From day 5 (`DOCK_ESCALATES_FROM`) the day's docks cost `DOCK_STEPS` 5, 5, 10, 15 in turn (the last repeats), starting over each day |

Vista gorda adds +1 free warning the next day. A caught muchacho, and admitting a confessed fan, skip the day's warnings (`noWarning`). Protección cancels the next citation. Expediente adds +1 docked citation (and counts on the run total) when that card lands at night. The ledger always shows `docked / 7`; after a perfect shift it shows the count already wiped and a green line under it (`night.strikeWiped`). The wipe is checked when the wages are banked, before an Expediente lands that night.

## Night screen

After the shift the night screen shows, top to bottom (`game/scenes/Ledger.ts`, final-run-design.md v2):

1. **The front page** (`game/frontPage.ts`): an Olé-style sports daily with an original masthead (`tapa.masthead`, never the real Olé logo or name), one headline, and **Compartir tapa**, which exports the page as a PNG (the share sheet with a file where `navigator.canShare({ files })` allows it, otherwise a download).
2. **The ledger**: wages are banked, capo consequences resolve, then the player ticks rent and tonight's cuota; the **Alcancía** is what carries over.
3. **The shop** (nights 1–7) spends only what is left after the bills that are currently ticked.

| Bill | Constant | Amount |
| --- | --- | --- |
| Rent | `CAPACITY_TIERS[tier].rent` | **22 / 25 / 28** for small / mid / large stadiums. Fictional CELESTE mode uses `RENT_COST` = 25 |
| Trip cuota | `CUOTA_COST` = 70 (`game/trip.ts`) | **70**, flat for every club. One a night at most, never ahead, no interest |

Both are ticked by default when they fit, rent first. Rent: a missed night warns, two in a row is a warning on the front page, the **third** in a row is eviction (`EVICT_AFTER` = 3). Paying rent resets the streak.

Capacity tiers (`game/clubs.ts`): small if capacity **< 30,000** (spawn ×0.9, rent 22); mid **30,000–50,000** (×1.0, rent 25); large **> 50,000** (×1.15, rent 28). If a club lists `alsoAt` (Gimnasia at the Único), `capacityOf` uses the shared ground's capacity — so Gimnasia is **large** (53,000) for rent and spawn, not small (El Bosque, 24,544).

## The Libertadores trip

The run's goal is the trip to the final after day 8: **5 cuotas of 70** (350), paid on the night screen after any fecha 1–8 (`game/trip.ts`).

- At most one cuota a night; you can skip, but only 3 nights in all. `paid + nights left (tonight included) < 5` loses the trip, so night 4 is the soft point of no return.
- Night 1 is normally a skip: a median shift leaves about 50–55 after rent. That is intended (Ema, 5 Dec 2026: the cuota is not lowered).
- From night 5 the cuota card says in red when the trip is out of reach (and the cuota switch is off).
- Endings after night 8: all 5 paid is **Estuve ahí**, fewer is **La vi por la tele**. Fired (5 docked citations) and evicted stay game overs. El capo's day-8 epilogue is a flavour line under the ending card.
- The estampita never covers rent or a cuota.
- Budget (Game designer, Racing / mid): an honest-median run earns about 415 after rent, so the trip (350) plus the full shop (107) is out of reach; the real choice is the trip versus the booth.

### Front-page headline

One per night, first match wins (`pickHeadline` in `game/trip.ts`): capo caught → the day-8 flare job → capo denied → one got through (a flawed fan admitted) → perfect shift (no mistakes, or a record of at least 3 correct denials) → messy shift (citations, a dock, or one strike from being fired) → cuota news (first paid, all 5 paid, or falling behind with at most one skip left) → quiet night. The cuota news follows the cuota switch live. Each headline has two variants (Hooligan's copy, `tapa.<id>.1|2` in `game/i18n.ts`).

## Debug and logging

- `cheat autopilot on` plus `cheat sim-report` logs fans, correct denials, income, cost and how many nights landed in the 0–5 surplus band.
- `?debug` also prints capo coin deltas and shop purchases.
- `sim-report` cost is the night's rent (cuotas are savings toward the trip, not a cost).
- `trip-night n coins cuotas [rentMissed]`, `cuotas n`, `tapa-force <id|off>`, `tapa-state`, `tapa-share` (`game/tripDebug.ts`).
- `node scripts/check-trip.ts` checks the cuota rules, the endings and the headline priority without the engine.
