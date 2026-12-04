# Economy, family and dismissal

*Shipped numbers. Sources: `game/run.ts`, `game/config.ts` (`DENY_BONUS`), `game/clubs.ts` (`CAPACITY_TIERS`), `game/scenes/Play.ts` (pay on decide), `game/scenes/Ledger.ts` (night). Design values that differ are in [tuning-notes.md](../tuning-notes.md).*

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
| `CITATION_DOCK` | 5 | `game/run.ts` | Deducted from today's wages when a citation is docked |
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

- **Shipped:** there is no reason picker. Stamping Denied on a flawed fan is the right reason (`game/scenes/Play.ts`, `game/config.ts` comment). Denying a valid fan is a citation and pays nothing. Admitting a flawed fan is a citation (the slip names the real rule). Admitting a fan who just confessed to Leo is a citation with **no warning**.
- Letting a **muchacho** through is a special case: no admit pay and no citation for the flaw itself, unless the caught roll hits (see [capo.md](capo.md)). Taking Gordo Mario's bribe still adds `BRIBE_PAY`. Denying a muchacho pays the normal correct-denial wages.

`Sin paga` (a club-police consequence) makes the next shift's first 5 admits pay 0.

`net()` in `game/run.ts` is `max(0, pay + bribes + denyBonusTotal − dock)`. Confessed denials subtract the 2-coin difference so the ledger total uses +3 for those.

## Citations and dismissal

| Constant | Value | Meaning |
| --- | --- | --- |
| `FREE_WARNINGS` | 2 | Each day's first citations only warn, unless an Inspection day sets warnings to 0 |
| `DISMISS_LIMIT` | 5 | Docked citations across the **whole run** before dismissal |
| `CITATION_DOCK` | 5 | Coins taken from today's wages when a citation is docked |

Vista gorda adds +1 free warning the next day. A caught muchacho, and admitting a confessed fan, skip the day's warnings (`noWarning`). Protección cancels the next citation. Expediente adds +1 docked citation (and counts on the run total) when that card lands at night. The ledger always shows `docked / 5`.

## Night ledger

After the shift, wages are banked into savings, capo consequences resolve, then the player chooses what to pay. The shop (nights 1–7) spends only what is left after the bills that are currently ticked.

| Bill | Constant | Amount |
| --- | --- | --- |
| Rent | `CAPACITY_TIERS[tier].rent` | **22 / 25 / 28** for small / mid / large stadiums. Fictional CELESTE mode uses `RENT_COST` = 25 |
| Food | `FOOD_COST_EACH` = 5 | 5 × number of family members still alive (`Math.max(1, alive().length)`). The player is not counted. Partner, mother and child start the run, so a full house is 15 |
| Heat | `HEAT_COST` | Days 1–3: **8**. Days 4–6: **12**. Days 7–8: **16**. (`HEAT_COST = [0, 8, 8, 8, 12, 12, 12, 16, 16]`, indexed by `run.day`) |
| Medicine | `MEDICINE_COST` = 10 | **10**. Offered when at least one living member is sick. Needed to let a sick member drop below strain 3 |

Capacity tiers (`game/clubs.ts`): small if capacity **< 30,000** (spawn ×0.9, rent 22); mid **30,000–50,000** (×1.0, rent 25); large **> 50,000** (×1.15, rent 28). Capacity does not change heating. If a club lists `alsoAt` (Gimnasia at the Único), `capacityOf` uses the shared ground's capacity — so Gimnasia is **large** (53,000) for rent and spawn, not small (El Bosque, 24,544).

Target band (design intent, not a coded clamp): a solid player nets **0 to +5** per night after bills. If income outruns costs, the design call is to raise rent rather than cut pay. Ema kept rent at 22/25/28 after the denial bonus landed; see [tuning-notes.md](../tuning-notes.md).

## Family and neglect

Three members: `partner` (Partner / Tu pareja), `parent` (Mother / Mamá), `child` (Son / El nene). Each has `strain` 0–5 and a `need` of hungry or cold.

| Threshold | Constant | State |
| --- | --- | --- |
| 0 | — | Healthy |
| ≥ 1 | — | Hungry or cold, from the last unmet need |
| ≥ 3 | `SICK_AT` | Sick |
| ≥ 5 | `LOST_AT` | Lost (gone). Food is no longer paid for that member |

`applyNight` in `game/run.ts`:

- Unpaid **food**: +1 strain to everyone, **+2 to the child**. Need becomes hungry.
- Unpaid **heat**: +1 strain to everyone, **+2 to the mother**. Need becomes cold (if food was paid, or for the mother).
- Rent unpaid a **second night running**: +1 strain to everyone. The first missed night only warns. The **third** consecutive missed night is eviction (`EVICT_AFTER` = 3). Paying rent resets the streak.
- A **fully paid** night (rent, food and heat all paid) heals 1 strain. A sick member does not drop below 3 without medicine.
- Strain is clamped to 5. The run ends on `family` only when **all** members are lost.

## Debug and logging

- `cheat autopilot on` plus `cheat sim-report` logs fans, correct denials, income, cost and how many nights landed in the 0–5 surplus band.
- `?debug` also prints capo coin deltas and shop purchases.
- One logging quirk: `sim-report` cost in `Ledger.ts` uses `FOOD_COST_EACH * MEMBERS.length` (always 3), not `alive().length`. Gameplay food uses the living count.
