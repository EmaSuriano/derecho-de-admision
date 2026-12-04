# Overview

*Shipped on `main` as of commit `50f165c`. Pitch and loop as the code plays them.*

## Pitch

You are the clerk at the gate of your club's stadium in the Argentine league. Each morning a new *fecha* (match day) opens, the Daily Rulebook gains a tab, and a line of fans forms at the window. Some papers are genuine. Some are not. You have until kickoff to work the queue, then you take your wages home and try to cover rent, food and heat for your family.

A run lasts eight fechas. Survive them all, still employed and still housed, with at least one family member still at home, and you win.

It is a Papers, Please–style desk sim in portrait (720×1280), built with Phaser AE. The current title is **Derecho de Admisión** (Right of Admission); the repo and live URL still use **stamp-the-barra**.

## Pillars

1. **Check papers against a growing rulebook.** One new colour-coded tab each day. Rules persist, except the rival ban, which follows that day's fixture.
2. **A tight money night.** A solid player (~80% correct) is meant to net about 0 to +5 coins after bills. Rent scales with stadium size; pay does not.
3. **A family to keep.** Partner, mother and child. Skip food, heat or rent and they take strain. Miss rent three nights in a row and you are evicted.
4. **A club that is yours.** On New Game you pick a club you have a crest and stadium for. That stadium is the gate; day 8 is always a derby against its rival.
5. **A moral squeeze from the barra.** From day 3, El Turco sends muchachos with bad papers. Let them through and the barra likes you; the club may not.

## Core loop

1. **Title.** First launch is always Spanish (es-AR). Start, or *Cómo se juega* for a guided first shift. Start also plays the tutorial until it has been finished once.
2. **Pick a club** (`game/scenes/TeamSelect.ts`). 24 pickable clubs. The choice is saved and offered first next time.
3. **Work the booth** (`game/scenes/Play.ts`). Drag papers from the tray onto the desk (or tap a paper in the tray). Open the Daily Rulebook. Tap two fields (another paper, a rule, or the fan) to question them. Stamp **Approved** or **Denied** on the ticket (or on the DNI if the fan has no ticket). Slide a stamped paper back to the tray. A kickoff rush can close the later shifts.
4. **Night ledger** (`game/scenes/Ledger.ts`). Wages are banked, El capo's night roll is resolved, bills are chosen (rent, food, heat, medicine), and leftover coins can buy booth upgrades on nights 1–7.
5. **Next fecha, or the end screen** (`game/scenes/End.ts`). A newspaper summary, plus the capo epilogue on a win.

## Screens

| Scene | File | Role |
| --- | --- | --- |
| Title | `game/scenes/Title.ts` | Start, How to Play, language, mute |
| Team select | `game/scenes/TeamSelect.ts` | Pick the home club |
| Play (booth) | `game/scenes/Play.ts` | The shift |
| Pause | `game/scenes/Pause.ts` | Resume, mute, language, main menu, restart run |
| Ledger | `game/scenes/Ledger.ts` | Pay, family, shop, capo cards |
| End | `game/scenes/End.ts` | Win or loss newspaper |

A run is only kept in memory. Leaving for the main menu loses the run.

## Win and loss

| Outcome | `run.outcome` | When |
| --- | --- | --- |
| Win | `win` | You finish the night of day 8 still employed, housed, and with at least one family member not lost |
| Dismissed | `dismissed` | 5 docked citations across the run (`DISMISS_LIMIT` in `game/run.ts`), including an Expediente that is the last strike |
| Evicted | `evicted` | Rent unpaid 3 nights in a row (`EVICT_AFTER`) |
| Family | `family` | Every family member reaches strain 5 (lost). One lost member does not end the run |

## What a club changes

The club you pick is the home team, and the gate is at its stadium (`game/config.ts`, `game/clubs.ts`). Days 1–7 draw other crest clubs (no repeats, never the classic rival). Day 8 is the derby. Stadium capacity sets queue density and rent, not pay per fan and not heating. See [clubs-and-stadiums.md](clubs-and-stadiums.md).

## Controls (short)

Mouse or touch: drag papers and stamps, or tap a paper in the tray. Tap two fields to question. Drag a bribe banknote onto the desk to take it. Rulebook tabs: tap, Left / Right or Q / E, or gamepad bumpers / D-pad. Pause: button, Esc, P, or gamepad Start. Gamepad: left stick moves a cursor; A selects; hold A to drag.
