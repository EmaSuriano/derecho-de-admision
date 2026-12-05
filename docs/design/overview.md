# Overview

*Shipped on `main` as of commit `50f165c`. Pitch and loop as the code plays them.*

## Pitch

You are the clerk at the gate of your club's stadium in the Argentine league. Each morning a new *fecha* (match day) opens, the Daily Rulebook gains a tab, and a line of fans forms at the window. Some papers are genuine. Some are not. You have until kickoff to work the queue, then you take your wages home, pay the rent and save for the trip of your life: the Libertadores final, paid in 5 cuotas of 70.

A run lasts eight fechas. Pay all five cuotas and stay employed and housed, and the last front page says **Estuve ahí**; fall short and you **la viste por la tele**.

It is a Papers, Please–style desk sim in portrait (720×1280), built with Phaser AE. The current title is **Derecho de Admisión** (Right of Admission).

## Pillars

1. **Check papers against a growing rulebook.** One new colour-coded tab each day. Rules persist, except the rival ban, which follows that day's fixture.
2. **The trip versus the booth.** Rent scales with stadium size; pay does not. After rent, a median run can fund the trip (5 × 70) or the full booth shop, not both.
3. **A front page every night.** An Olé-style sports daily with its own masthead runs one headline about your shift; *Compartir tapa* exports it as a PNG. Miss rent three nights in a row and you are evicted.
4. **A club that is yours.** On New Game you pick a club you have a crest and stadium for. That stadium is the gate; day 8 is always a derby against its rival.
5. **A moral squeeze from the barra.** From day 3, El Turco sends muchachos with bad papers. Let them through and the barra likes you; the club may not.

## Core loop

1. **Title.** First launch is always Spanish (es-AR). Start, or *Cómo se juega* for a guided first shift. Start also plays the tutorial until it has been finished once.
2. **Pick a club** (`game/scenes/TeamSelect.ts`). 24 pickable clubs. The choice is saved and offered first next time.
3. **Work the booth** (`game/scenes/Play.ts`). Drag papers from the tray onto the desk (or tap a paper in the tray). Open the Daily Rulebook. Tap two fields (another paper, a rule, or the fan) to question them. Stamp **Approved** or **Denied** on the ticket. A fan with no ticket gets a rejection notice (*Constancia de rechazo*) from the booth printer once their papers are on the desk, and the stamp goes on that; never on the DNI. Slide a stamped paper back to the tray. A kickoff rush can close the later shifts.
4. **Night screen** (`game/scenes/Ledger.ts`). The front page and its headline (`game/frontPage.ts`), then wages banked, El capo's night roll resolved, rent and tonight's trip cuota ticked (`game/trip.ts`), the Alcancía, and booth upgrades on nights 1–7.
5. **Next fecha, or the end screen** (`game/scenes/End.ts`). The last front page: Estuve ahí or La vi por la tele (or fired / evicted), with the capo epilogue as a flavour line.

## Screens

| Scene | File | Role |
| --- | --- | --- |
| Title | `game/scenes/Title.ts` | Start, How to Play, language, mute |
| Team select | `game/scenes/TeamSelect.ts` | Pick the home club |
| Play (booth) | `game/scenes/Play.ts` | The shift |
| Pause | `game/scenes/Pause.ts` | Resume, mute, language, main menu, restart run |
| Ledger (night) | `game/scenes/Ledger.ts` | Front page, pay, rent, trip cuota, Alcancía, shop, capo cards |
| End | `game/scenes/End.ts` | The last front page: trip, TV, or a loss |

A run is only kept in memory. Leaving for the main menu loses the run.

## Win and loss

| Outcome | `run.outcome` | When |
| --- | --- | --- |
| Estuve ahí | `trip` | You finish the night of day 8 still employed and housed, with all 5 cuotas paid |
| La vi por la tele | `tv` | You finish the night of day 8 still employed and housed, with fewer than 5 cuotas |
| Dismissed | `dismissed` | 7 docked citations across the run (`DISMISS_LIMIT` in `game/run.ts`), including an Expediente that is the last strike; a perfect shift wipes one |
| Evicted | `evicted` | Rent unpaid 3 nights in a row (`EVICT_AFTER`) |

## What a club changes

The club you pick is the home team, and the gate is at its stadium (`game/config.ts`, `game/clubs.ts`). Days 1–7 draw other crest clubs (no repeats, never the classic rival). Day 8 is the derby. Stadium capacity sets queue density and rent, not pay per fan and not the cuota (a flat 70). See [clubs-and-stadiums.md](clubs-and-stadiums.md).

## Controls (short)

Mouse or touch: drag papers and stamps, or tap a paper in the tray. Tap two fields to question. Drag a bribe banknote onto the desk to take it. Rulebook tabs: tap, Left / Right or Q / E, or gamepad bumpers / D-pad. Pause: button, Esc, P, or gamepad Start. Gamepad: left stick moves a cursor; A selects; hold A to drag.
