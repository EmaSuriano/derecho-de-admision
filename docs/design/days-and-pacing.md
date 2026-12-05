# Days and pacing

*Shipped. Source: `game/days.ts` (`dayInfo`, `TABS`, `GATES`, `FIRST_DAY`, `DAY_GAP`), spawn intervals also scaled by `CAPACITY_TIERS.spawn` and, when active, capo `fila` (×1.15). Termo y mate adds seconds to the calm part only (`shiftBonus()` in `game/upgrades.ts`).*

The calendar starts on **7 March 2026** and advances **4 days** between fechas (`FIRST_DAY`, `DAY_GAP`). There are no leap years at this booth.

## Day-by-day

Shift length is before Termo y mate (+10 s per owned tier, max +20 s). Arrival intervals below are at spawn ×1.0 (mid-size stadium). Small grounds divide intervals by 0.9 (slower line); large grounds divide by 1.15 (denser line). `arriveEvery` is `max(4, 8 − day×0.4) / spawn`. `rushEvery` is `(day 8 ? 1.1 : max(1.2, 3 − day×0.2)) / spawn`. `flawRate` is `min(0.62, 0.32 + day×0.04)`.

| Day | Date | Weather (`place`) | Shift (s) | Rush | Rush starts (s left) | Arrive every (s) | Rush every (s) | Flaw rate | Subtle | Faded ink | Open gates | Open sections | New tab | Papers added | New fan types / events |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 07 Mar 26 | sunny | 120 | no | — | 7.6 | — | 0.36 | 0 | no | A B C D | all four | ENTRY | DNI + ticket | Guided first shift if the tutorial is on |
| 2 | 11 Mar 26 | sunny | 110 | no | — | 7.2 | — | 0.40 | 0 | no | A C | all four | GATES | — | Gate + forged crest flaws |
| 3 | 15 Mar 26 | sunny | 110 | yes | 30 | 6.8 | 2.4 | 0.44 | 0.3 | no | B C | all four | DERBY | + membership (general fans) | Away-fan ban starts; bribes; El capo intro (1 muchacho) |
| 4 | 19 Mar 26 | dusk | 110 | yes | 30 | 6.4 | 2.2 | 0.48 | 0.3 | no | A B | all four | HEALTH | + vaccination (everyone); membership now NORTE/SUR only | 1 muchacho |
| 5 | 23 Mar 26 | dusk | 110 | yes | 30 | 6.0 | 2.0 | 0.52 | 0.55 | no | C D | all four | VIP | VIP pass (VIP fans; no ticket) | VIP type; 1–2 muchachos; asking for a paper (rule + empty tray) |
| 6 | 27 Mar 26 | dusk | 110 | yes | 30 | 5.6 | 1.8 | 0.56 | 0.55 | no | A D | all four | PRESS | Press credential (press fans; no ticket); vaccination now 50+ only | Press type; 1–2 muchachos |
| 7 | 31 Mar 26 | rain | 110 | yes | 35 | 5.2 | 1.6 | 0.60 | 0.85 | **yes** | B D | all four | FORGERY | — | Córdoba city ban; combines earlier rules; 2–3 muchachos |
| 8 | 04 Apr 26 | rain | 125 | yes | **40** (longest) | 4.8 | 1.1 | 0.62 | 0.85 | **yes** | A C | **NORTE, SUR** | FINAL | — | Derby vs the classic rival; flare job (exactly 3 muchachos); El Turco at the window |

**Late papers** (`lateRate` in `dayInfo`): 0, 0, 0.10, 0.15, 0.20, 0.25, 0.30, 0.30 of fans hand one paper about 3 s late. Day 3 only clean fans; from day 7 a flawed fan's late paper is the flawed one. See [rules-and-documents.md](rules-and-documents.md#conditional-papers-late-papers-asking-for-a-paper).

**Deny reason**: from day 6 a deny names the broken rule from a picker; a wrong reason is a mistake. See [rules-and-documents.md](rules-and-documents.md#conditional-papers-late-papers-asking-for-a-paper).

**Edge-valid fans** (`decoyRate`): 0, 0, 0.10, 0.15, 0.20, 0.25, 0.30, 0.35 of clean fans. **Faint date fields** (`faintRate`): 0.25, 0.30, 0.35 of all fans on days 6-8. **Last-fecha tickets**: from day 7. See [rules-and-documents.md](rules-and-documents.md#subtler-flaws-edge-valid-fans-faint-date-fields).

Days 1–2: away fans of today's opponent may enter (away-sector tickets). From day 3 they are barred. Other clubs' fans may still enter on days 3–7.

Faded ink on days 7–8 makes names, dates and crests hard to read. The Desk Lamp prints them in full dark ink again, and makes a faint club badge visible without questioning.

## Fixtures

`drawFixtures` in `game/days.ts` (called from `resetRun`):

- Days 1–7: a shuffle of crest clubs that are neither the home club nor its day-8 rival. No repeats in those seven, as long as enough clubs exist.
- Day 8: the home club's rival. Labelled **CLÁSICO** or **PARTIDO CALIENTE** on the fixture card (`rivalOf`, `derbyKind`).
- Shared-ground derby (`sharedGround`): Estudiantes and Gimnasia at the Único. Rival fans can arrive in a home jersey with a ticket that looks home-valid; check the club line and the faint badge.

Fictional mode (`REAL_CLUBS = false`) uses a fixed list: verdinegro, naranja, rojinegro, granate, aurinegro, verdinegro, naranja, rojinegro. Rent is a flat 25 and spawn is ×1.0.

## Queue

The line starts with 4 fans and caps at 9 (`START_QUEUE`, `MAX_QUEUE` in `game/scenes/Play.ts`). Someone in the queue shouts about every 16 seconds (`QUEUE_SHOUT_EVERY`), more often on derby day (terrace line weights in `game/i18n.ts`). The rush adds 3 fans to the line and plays the whistle / roar.

## Heat and place

Heat bills follow the same three blocks as the weather: 8 on sunny days 1–3, 12 on dusk days 4–6, 16 on rain days 7–8.
