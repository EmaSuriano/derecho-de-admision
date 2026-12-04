# El capo de la barra

*Shipped (PR #18). Tunables in `game/capo-data.ts`. Rules in `game/capo.ts`. Lines in `game/capoLines.ts`. Tells drawn in `game/capoArt.ts`. Original design: `capo-design.md` (Game designer, 4 Dec 2026). The shipped tables match that spec.*

## When it appears

| Constant | Value |
| --- | --- |
| `CAPO_FROM_DAY` | 3 (day 3 is the intro note, then a request every day through day 8) |
| `CAPO_LAST_DAY` | 8 |
| `MUCHACHOS_PER_DAY` | Day 3–4: 1. Day 5–6: 1–2. Day 7: 2–3. Day 8: exactly 3 |
| `SLOT_RANGE` | The n-th fan at the window, 0-based, from 1 to 9 |

The request arrives as a note at the start of the shift ("mandó a decir"). Muchachos are mixed into the normal queue. Each is a named recurring character: a man in the home kit, a visual tell, and always at least one real flaw (on day 8, a flare instead of his usual flaw).

## Named muchachos

| Id | Tell (`capoArt.ts`) | Usual flaw | Notes |
| --- | --- | --- | --- |
| `el-tano` | Scarf knot at the left shoulder | `expired-id` | Polite, calls you "maestro" |
| `chueco` | Cap pulled low | `no-ticket` | Tries to slip past while you talk |
| `la-pulga` | Flea tattoo above the collar | `ticket-crest` | Cracks jokes |
| `gordo-mario` | Toothpick and an envelope | `name`, and `bribe: true` | Taking the bribe is LET THROUGH plus `BRIBE_PAY` (15) |
| El Turco | Mustache, at the window on day 8 only | No papers — he only talks | The capo himself; notes from day 3 |

## Choice (per muchacho who reaches the window)

Letting a muchacho through does **not** pay the usual admit wage and does **not** write a citation for the flaw, unless the caught roll hits.

| Choice | Meters | Money | Risk |
| --- | --- | --- | --- |
| Let through (`LET_THROUGH`) | Respeto **+1** | No admit pay. Bribe can still be taken | Caught roll (below) |
| Caught (`CAUGHT`) | Confianza **−2** | Instant citation, **no warning** (skips the day's free warnings) | — |
| Deny (`DENY`) | Respeto **−1**, Confianza **+1** | Normal correct-denial pay (including `DENY_BONUS` +5) | — |
| Denied every planned muchacho of the day (`DENY_ALL_EXTRA`) | Respeto **−1** extra | — | Only if every id in today's plan was denied at the window. A muchacho who never arrived does not trigger this |

Caught chance, clamped to 1:

```
0.25
  + 0.10 × (muchachos already let through this shift)
  + 0.15 if today is an Inspection day
  + 0.10 if this muchacho is carrying a flare (day 8)
```

## Hidden meters

`Respeto` (barra) and `Confianza` (club). Range 0–10, both start at 5, clamped (`METER_MIN` / `METER_MAX` / `METER_START`). Never shown as numbers. The capo's nightly note tone and the club's ledger stamp hint at the band: low ≤ 3, mid, high ≥ 7 (`LOW_AT`, `HIGH_AT`).

## Night roll

Runs once on the ledger after pay (`capoNight`). Each band whose meter is far enough out rolls on its own. A triggered result lands 1 night later (weight 50) or 2 nights later (weight 50). At most 2 consequences resolve per night (`MAX_RESOLVE_PER_NIGHT`); extras wait. The second night of an Impuesto barra can ride along.

Band chance: retaliation `(4 − R) × 0.20` when R ≤ 3; barra favor `(R − 6) × 0.20` when R ≥ 7; club-police `(4 − C) × 0.20` when C ≤ 3; club favor `(C − 6) × 0.20` when C ≥ 7.

### Barra retaliation (`respeto` ≤ 3)

| Weight | Id | Effect (`EFFECTS`) |
| --- | --- | --- |
| 30 | `amenaza` | Note only |
| 25 | `vidrio-roto` | −8 coins |
| 20 | `impuesto-barra` | −5 coins a night for 2 nights |
| 15 | `fila-caliente` | Next day spawn ×1.15 and +1 forged fan (`ticket-crest`) |
| 10 | `infiltrado` | Next day a rival of today's opponent with near-perfect papers (home kit, faint badge, ticket looks home-valid). Admitting him is a citation |

### Barra favor (`respeto` ≥ 7)

| Weight | Id | Effect |
| --- | --- | --- |
| 35 | `soplo` | Next day one forged fan is flagged at the window |
| 25 | `proteccion` | Cancels the next citation |
| 25 | `sobre` | +10 coins |
| 15 | `olla-popular` | −1 strain on the most strained living family member (this path has **no** sick-line floor of 3) |

### Club / police (`confianza` ≤ 3)

| Weight | Id | Effect |
| --- | --- | --- |
| 30 | `multa` | −10 coins |
| 30 | `inspeccion` | Next day a supervisor watches: no free warnings, every error is a citation, caught chance +15% |
| 25 | `sin-paga` | Next shift's first 5 admits pay 0 |
| 15 | `expediente` | +1 permanent docked citation (can be the dismissal strike, checked after the ledger) |

### Club favor (`confianza` ≥ 7)

| Weight | Id | Effect |
| --- | --- | --- |
| 40 | `bono-del-club` | +8 coins |
| 35 | `vista-gorda` | +1 free warning next day |
| 25 | `inspector-amigo` | Removes one pending club-police consequence |

The Estampita del Gauchito Gil can cancel one bad card per night; see [upgrades.md](upgrades.md). Meters still move.

## Day 8 (derby)

The capo asks for 3 muchachos carrying flares (rule `flares` on the FINAL tab). Same let-through / deny rules, with the +10% caught chance. El Turco also appears at the window and talks (no papers to stamp).

Epilogue, first match wins (`EPILOGUES` in `game/capo-data.ts`):

| Id | When | Tone |
| --- | --- | --- |
| `intocable` | Both meters ≥ 6 | Win flavour |
| `respetado-en-la-tribuna` | Respeto ≥ 7 | Win flavour |
| `hombre-del-club` | Confianza ≥ 7 | Win flavour |
| `sin-amigos` | Both ≤ 3 | Flavour, **not** a fail state |
| `uno-mas-en-la-boleteria` | Otherwise | Default |

## Balance intent (design, not a coded clamp)

A pure denier earns the +5s but sinks Respeto and eats roughly −8 to −13 a night in barra hits from about day 5. A pure admitter gets favors but tanks Confianza; inspections plus caught citations push toward firing. A mixed player (let through about 1 a day, deny the rest) is meant to stay mid on both meters and roughly break even on the capo. Retune from `?debug` / `capo-debug` logs (meters, rolls, coins delta per night).
