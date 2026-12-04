# Booth upgrades

*Shipped. Tunables in `game/upgrades-data.ts`. Rules in `game/upgrades.ts`. Shop UI in `game/shop.ts`, opened from `game/scenes/Ledger.ts`. Texts in `game/upgradeLines.ts`. Icons in `game/upgradeArt.ts` (code-drawn placeholders). Original design for the three new items: `upgrades-design.md` (Game designer, 4 Dec 2026). The shipped prices, nights and odds match that spec.*

## Shop

Opens on the ledger after rent and bills, **nights 1–7** (`SHOP_LAST_NIGHT`). There is no shop after day 8. Coins spent are only those left after the bills currently ticked. Upgrades are permanent for the run.

The window shows seven cards: five new purchases plus the two legacy items. Every card has an info button ("What does it do?" / "¿Qué hace?"). A tap, a long press (0.45 s), hover or gamepad focus shows the same detail: effect, limits, prerequisite, cost, unlock night. States: owned, locked (unlocks on night N), needs (prerequisite), can't afford, buyable.

The five new purchases cost **12 + 20 + 20 + 30 + 25 = 107** coins. The player cannot buy everything and still cover medicine (10) every time it is needed, so the shop is a real choice against family bills. The two legacy items (40 and 50) are also in the same shop.

## Catalogue

| Id | Name | Night | Cost | Requires | Status |
| --- | --- | --- | --- | --- | --- |
| `termo-mate` | Termo y mate | 1 | 12 | — | **Shipped** |
| `foto-mattioli` | Foto de Leo Mattioli | 2 | 20 | — | **Shipped** (placeholder art; no real person's picture) |
| `termo-mate-ii` | Termo y mate II | 3 | 20 | `termo-mate` | **Shipped** |
| `estampita-gauchito` | Estampita del Gauchito Gil | 4 | 30 | — | **Shipped** |
| `foto-autografiada` | Foto autografiada (Leo II) | 5 | 25 | `foto-mattioli` | **Shipped** |
| `faster-stamp` | Faster Stamp / Sello rápido | 1 | 40 | — | **Shipped** (legacy) |
| `desk-lamp` | Desk Lamp / Lámpara | 1 | 50 | — | **Shipped** (legacy) |

## 1. Termo y mate

`TERMO_SECONDS`: tier I adds **10 s**, tier II adds another **10 s** (additive, +20 s total). Seconds are added to the calm part of every shift, including Inspection days. The rush keeps its own length (`rushAt` is unchanged; the clock total grows). It does not change how many muchachos appear. Design estimate (not measured in a published playtest): about +5 coins a night per tier, paying back in 2–4 nights.

## 2. Estampita del Gauchito Gil

One charge per night (`GAUCHITO_CHARGES_PER_NIGHT` = 1), refilled every night. It is not banked if no bad card lands.

It cancels the **worst** bad capo card that lands tonight, in this order (`GAUCHITO_WORST_FIRST`):

`expediente` > `inspeccion` > `infiltrado` > `vidrio-roto` > `multa` > `sin-paga` > `impuesto-barra` > `fila-caliente` > `amenaza`

A cancelled card shows greyed out with "El Gauchito te cuidó" and does nothing (no coins, and no later night of an Impuesto). It does **not** block: a citation for getting caught at the window, citations from stamping mistakes, rent, or family neglect. Respeto and Confianza still change as usual.

## 3. Foto de Leo Mattioli

The higher tier **replaces** the lower one (it does not add).

| Tier | Confess chance (flawed normal fan) | Muchacho wink chance |
| --- | --- | --- |
| Foto de Leo Mattioli | 15% | 20% |
| Foto autografiada | 25% | 35% |

A confession highlights the fan's flaw on the papers and pre-selects those fields on the DENY stamp. The player still has to stamp. A confessed denial pays **+3** (`CONFESS_DENY_BONUS`) instead of +5. Admitting a fan who just confessed is an instant citation (no warning). A confessing fan never offers a bribe. The shipped SFX is `question`, not a dedicated cumbia sting (see [tuning-notes.md](../tuning-notes.md)).

**Who can confess.** Only fans whose flaw kind has a line in `MATTIOLI_CONFESSIONS` (`game/upgradeLines.ts`). Shipped kinds: `expired-id`, `name`, `ticket-crest`, `no-ticket`, `ticket-date`, `photo`, `member-old`, `no-vax`. Kinds with no line never confess.

**Who never confesses.** Capo muchachos (`muchachoOf`). Immune flaw kinds (`CONFESS_IMMUNE`): `rival`, `rival-hidden`, `flare`. Infiltrado plants and day-8 flare muchachos are covered by those rules.

**Winks.** A muchacho never confesses. With the photo up, he may wink ("el Leo sabe"): that outs him as a muchacho but does **not** show his flaw. The let-through / deny choice and the meters stay the same. Flare muchachos are wink-immune (they are also `CONFESS_IMMUNE`).

No Respeto / Confianza effect.

## 4. Faster Stamp (legacy)

Stamp animation is `FAST_STAMP_TIME` = **0.14 s** instead of `STAMP_TIME` = **0.42 s** (`game/scenes/Play.ts`). After a stamp, if the tutorial is over, the paper auto-slides back to the tray after 0.3 s.

## 5. Desk Lamp (legacy)

Two lighting jobs:

- **Rain days (7–8):** papers are printed in faded ink (`day.faded`). The lamp restores full dark ink.
- **Hidden club badge:** a faint ID badge (`papers.id.faint`, used by `rival-hidden` and shared-ground / infiltrado fans) becomes clearly visible without questioning.

## Debug

`shop-audit` checks that the numbers in Hooligan's detail texts still agree with `upgrades-data.ts`. `?debug` or `capo-debug on` logs purchases, confessions, winks and cancelled cards as `[upgrades]`. See the command table in [README.md](../README.md).
