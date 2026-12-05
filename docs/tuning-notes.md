# Tuning notes and open questions

*Code on `main` (commit `50f165c`) is what ships. This page lists where earlier design calls differ from it, values to retune from playtests, and undecided items. Nothing here is a coded value unless it says "code".*

## Design vs code

| # | Topic | Design call | Code on `main` | Where |
| --- | --- | --- | --- | --- |
| 1 | Pay per fan | Flat +5 per admitted / correctly handled fan | +5 **plus `PAY_PER_EXTRA_DOC` = 1 per paper beyond two** (so 6–7 a fan from day 3). The comment calls it a tuning option | `game/run.ts`, `game/scenes/Play.ts` |
| 2 | Deny reason | Bonus only if the **cited** reason matches a real flaw. Correct deny with the wrong reason: no bonus, no citation, the real flaw is flashed | **No reason picker.** Any Denied stamp on a flawed fan is a correct denial and pays +5. Nothing to cite, so no "wrong reason" branch | `game/config.ts` (`DENY_BONUS` comment), `game/scenes/Play.ts` |
| 3 | Rent level | Designer proposed 30 / 33 / 36 to offset the +5 deny bonus | **22 / 25 / 28** — Ema chose to keep it. Code matches Ema | `game/clubs.ts` `CAPACITY_TIERS` |
| 4 | Gimnasia tier | Small < 30k (El Bosque 24,544) | `capacityOf` uses the shared Único (53,000) via `alsoAt`, so **large** (rent 28, spawn ×1.15) | `game/clubs.ts` |
| 5 | Shared-stadium derby check | Rival fans on a shared ground carry home-looking tickets; check the **stand / sector** printed on the ticket | The twist sets `ticket.away = false`, home jersey, faint ID badge. The tell is the ticket's **club line** and the badge, not the sector | `game/fans.ts` `rivalFlaw` |
| 6 | Kempes shared ground | Kempes for Talleres / Belgrano / Instituto | Only Talleres has a crest. No Kempes derby twist. Talleres' derby is Central Córdoba (*Partido caliente*) | `game/clubs.ts` |
| 7 | Rival reciprocity | Each club's derby is its classic rival | Ferro → Vélez (*Clásico*), but Vélez → Argentinos (*Partido caliente*). Kept so Vélez's existing derby and taunts stay unchanged | `game/clubs.ts` |
| 8 | New document per day | One new document type per day (VIP day 5, press day 6) | New **papers** arrive on days 3 (membership), 4 (vaccination), 5 (VIP), 6 (press). Days 2, 7 and 8 add rules but no new paper | `game/fans.ts` `makeFan` |
| 9 | Leo confession | Every flawed normal fan can confess, with a cumbia sting, and the reason is pre-selected on the DENY stamp | Only the **8 flaw kinds with a confession line** can confess. The SFX is `question`. The flaw's **fields** are highlighted (no reason picker exists) | `game/upgrades.ts` `canConfess`, `game/scenes/Play.ts` |
| 12 | Language default | `game/NOTES.md`: first launch follows the browser | Code: **always es-AR** until a choice is saved (README agrees with code) | `game/i18n.ts` `initLang` |
| 13 | Audio format | `game/NOTES.md`: `assets/audio/*.ogg` | All shipped files are `.m4a` | `game/assets/audio/` |
| 14 | Older GDD | `docs/archive/gdd-v1.md` (archived): English-only, no eviction loss, stamp on the DNI, one or two rules per day | es-AR default; eviction after 3 missed rents; stamp on the ticket, or on a printed rejection notice when there is no ticket (difficulty ramp, Ema 5 Dec 2026); one new tab each day | `docs/archive/gdd-v1.md` vs code |
| 15 | Conditional and late papers | Difficulty proposal: member NORTE/SUR from day 4, vax 50+ from day 6, `lateRate` table, "ask for it" from day 5 | Shipped as proposed. Late-paper share and exemption shares: `cheat audit-papers` (300 fans a day: late d3 ~5-10%, d4 ~13%, d7 ~30%; member exempt ~40-50% d4-7; vax exempt ~60% d6-8). Retune `LATE_RATE` and `LATE_SECONDS` from playtests | `game/days.ts`, `game/fans.ts`, `game/scenes/Play.ts` |
| 16 | Subtler flaws and decoys | Difficulty proposal B: subtle dates −1, last-fecha ticket, name typo on the first name or a swap, glasses-only photo, nearest-palette crest, neighbour gate; edge-valid `decoyRate` .10 → .35; faint date fields from day 5; two-flaw fans 10-15% on days 7-8 | Shipped: subtle dates 1-3 days off, last-fecha from day 7, name and crest and gate variants, decoys (expiry today, accents, renewal today, new gate, vax and age cut-offs). Faint date fields from **day 6** (the ramp table), at a rate independent of flaws, read by picking the field. **Not built**: glasses-only photos (photos don't draw glasses), two-flaw fans, the VIP-pass decoy (dropped for the Vitalicio pass). `cheat audit-flaws` (300 fans a day): decoys d3 ~9%, d8 ~25% of clean; faint d6-8 ~25-30%, clean vs flawed within ~7 points; date flaws within 3 days d5 ~50%, d8 ~78% | `game/fans.ts`, `game/days.ts`, `game/papers.ts` |
| 17 | Deny reason | Ema's decision 2: a reason for denial from day 6; a wrong reason is a mistake with a citation and no +5 | Shipped: a picker of today's rules after DENIED lands (`REASON_FROM_DAY` 6). A wrong reason costs the fan's pay too (it counts as a wrong call). The reason prints on the rejection notice. The autopilot names the right reason whenever its call is right | `game/scenes/Play.ts`, `game/capoNote.ts` (`showChoice`), `game/papers.ts` |
| 19 | Day ramp and dismissal | Difficulty proposal: per-day flaw and subtle tables, a faster line, 1 free warning and an escalating dock from day 5. Ema, 5 Dec 18:18: fired at 7, and a perfect shift (8+ fans, no mistake, no slip) wipes one strike | Shipped as proposed (`FLAW_RATE`, `SUBTLE_RATE`, `arriveEveryOn`, `rushEveryOn`, `DOCK_STEPS`, `DISMISS_LIMIT` 7, `perfectShiftWipe`). Sim, 5 Dec, 12 runs each (Racing, Boca, Gimnasia), autopilot 90% on day 1 falling to 70% on day 8, `keep-job on`, before = `cheat ramp legacy`: 8-day wages median 589 → 591; left after rent median 371 → 377.5; 5×70 affordable 9/12 → 11/12 (margin +21 → +27.5); with the full shop (197) 1/12 → 0/12; would be fired 6/12 → 6/12 (days 6,8,8,8,8,8 → 7,8,8,8,8,8); strikes at the end median 4.5 → 6.5; perfect-shift wipes 3 in 96 shifts. Fans handled a day barely move (about 13 on day 1, about 10 from day 3): the autopilot's own handling time sets the pace, not the arrival rate, and its accuracy is set by the curve, not by how subtle the flaws are. So the sim measures the money and the strike rules, not how much harder the papers read. Retune from playtests | `game/days.ts`, `game/run.ts`, `game/scenes/Ledger.ts` |

Features where design and code agree: +2 rush, bribe 15 from day 3, citation dock 5 (escalating from day 5, row 19), 2 warnings a day then docks (1 from day 5), fired at 7 with a perfect shift wiping one (row 19), food 5 per member (child 2×), heat 8/12/16 (mother 2×), sick 3 / lost 5, heal 1 on a full night, medicine 10 to go below 3, rent +1 strain on the 2nd missed night and eviction on the 3rd, start savings 5, shifts 110–125 s, rush from day 3, longest rush on day 8, rival ban from day 3 following the fixture, the capo tables and odds, and the shop prices, nights and odds.

## Retune from playtests

Logging tools: `cheat autopilot on` + `cheat sim-report [day]`, `?debug` / `capo-debug on` (`[capo]` and `[upgrades]` lines), `?capoSeed=` to repeat rolls.

| Value | Current | What to measure |
| --- | --- | --- |
| Rent 22 / 25 / 28 | Code | Nightly surplus for a ~80% player per tier. Target 0 to +5. If income outruns costs, raise rent before cutting pay (design rule) |
| `PAY_PER_EXTRA_DOC` | 1 | Keep, or set to 0 for the flat design. `game/NOTES.md` autopilot runs (14 shifts a day, before the deny bonus): flat +5 gave d1 +5.6, d2 −5.1, d3 −1.7, d4 −14.1, d5 −14.0, d6 −11.1, d7 −19.0, d8 −11.4; with +1 per extra paper: d1 +5.6, d2 −5.1, d3 +5.7, d4 −1.8, d5 −1.8, d6 +1.6, d7 −8.0, d8 +2.4. **These predate `DENY_BONUS`, the capo and the shop, so they must be re-run** |
| `DENY_BONUS` 5 | Code (Ema's call, no cap) | How much it inflates savings with no cap |
| Capo band chances (×0.20 per point) and weights | Code | Coins delta per night for pure denier / pure admitter / mixed. Design target: mixed roughly break-even |
| `CAUGHT` 0.25 / +0.10 / +0.15 / +0.10 | Code | Caught rate and dismissals from capo play |
| Termo +10 s / +10 s | Code | Extra fans and coins per tier. Design estimate +5 a night per tier, payback 2–4 nights (not measured) |
| Leo 15% / 25%, wink 20% / 35%, +3 confessed denial | Code | Confessions per night, share of denials that pay +3 |
| Shop total 107 | Code | Whether players can buy the lot and still cover medicine |
| Fan weights and `flawRate` | Code | Fans per shift per tier and the share flawed |

## Undecided / not designed

- Whether to add a reason picker (cite a flaw on DENY). The design branch for "correct deny, wrong reason" depends on it.
- A rule or pyro / drunkenness mechanic for the two `flavor` fan lines (no rule exists).
- A real Leo Mattioli photo asset (licensing; code uses a drawn frame).
- `icon-medicine` final art.
- A stadium backdrop on wide desktop windows.
- A Kempes shared-ground derby if Belgrano or Instituto crests are added.
- A license file.
