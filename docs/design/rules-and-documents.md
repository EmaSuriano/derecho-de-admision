# Rules and documents

*Shipped. Sources: `game/fans.ts` (document kinds, planted flaws), `game/papers.ts` (layouts), `game/days.ts` (rulebook tabs and rule text), `game/i18n.ts` (wording).*

## What the booth does not give away

*Difficulty ramp, Ema's decisions of 5 Dec 2026.*

- **No excuse greetings.** Every fan, clean or flawed, opens with a neutral or a nervous hello (`greeting` in `game/fans.ts`): nervous at the same rate for everyone (`NERVOUS_RATE` = 0.3), otherwise a neutral line or one of the fan type's own `hello.<type>` lines. The old `excuse.<flaw>` and `arrival.valid` pools are no longer drawn. Flaw-specific lines only come out when the player questions the fan (`confess.<kind>`). `greet.neutral` and `greet.nervous` are placeholder pools in `game/placeholderLines.ts` until Hooligan writes them. Check with `cheat audit-greetings`.
- **Shuffled tray.** A fan's papers land in a shuffled order on random places of the tray's five places (`TRAY_SLOTS` in `game/scenes/Play.ts`; a banknote keeps the last place), so a short row has no gap in a fixed spot.
- **Rejection notice, Papers, Please style.** The stamp lands on the ticket. A fan with no ticket (the press, or a fan who forgot it) gets a blank slip from the booth printer, *Constancia de rechazo* / *Rejection notice*, with the fan's name and today's date, and both stamps work on it. It prints only once every paper the fan handed is on the desk, and it always drops on the same tray place (`NOTICE_X` = 280 in `game/scenes/Play.ts`), so it cannot hint at a missing ticket before the player has looked. The stamp never goes on the DNI. Admitting a fan with no ticket on the notice is still a wrong admit. The notice goes back with the papers. Text keys `doc.notice`, `notice.name`, `notice.date`, `hint.notice*` are placeholders in `game/placeholderLines.ts`.

## Conditional papers, late papers, asking for a paper

*Difficulty ramp, Ema's decisions of 5 Dec 2026. Code: `makeFan`, `lateFor`, `askFor` in `game/fans.ts`; `handLate`, `askPaper` in `game/scenes/Play.ts`; constants in `game/days.ts`.*

- **Conditional papers.** From **day 4** the membership pass is asked only of general fans whose ticket says **NORTE** or **SUR** (`MEMBER_SECTORS_FROM`, `MEMBER_SECTIONS`); ESTE and OESTE fans carry none and need none. From **day 6** the vaccination card is asked only of fans aged **50 or more** on the DNI birth date (`VAX_AGE_FROM`, `VAX_AGE`, `ageCutoff`); younger fans carry none. So a short row can be a valid one: only the ticket's section and the DNI's birth date decide. `no-member` / `no-vax` (and the other membership / vax flaws) only land on fans the rule asks that paper of. The rulebook and the morning briefing print the narrowed rule from the day it changes (`rule.member.sections`, `rule.vax.age`, under a "Changed today" head).
- **Late papers.** `lateRate` of fans (by day: 0, 0, .10, .15, .20, .25, .30, .30) hand one paper (never the DNI) about **3 s** later (`LATE_SECONDS` + up to 1 s of rummaging), with a `late.found` line. Day 3: clean fans only. Days 4-6: any fan, any paper. From **day 7** (`LATE_FLAW_FROM`) a flawed fan whose flaw sits on a paper hands that very paper late, so seeing it arrive clears nothing. Its tray place stays free until it lands. A fan who leaves before it turns up keeps it. A fan with no ticket gets the rejection notice only once the late paper has turned up and gone on the desk too (a late ticket means no notice at all).
- **Pedir papel (from day 5, `ASK_FROM_DAY`).** Tap a rule in the book, then the **empty** pass tray: the fan is asked for that rule's paper (`RULE_PAPER`: ticket rules ask for the ticket, `member` the membership pass, `vax` the card, `guest-list` the Vitalicio card, `press-list` the credential, ID rules the DNI). A late paper comes at once (`late.found`); a paper already handed gets `ask.given`; anything the fan does not have gets **`ask.none`, "no me corresponde"**, the same pool whether today's rules exempt them or they should have it. Only the rulebook decides. The rule and the tray are framed like a questioned pair. A tap on the empty tray with no rule picked shows `hint.ask`. Before day 5 the tray does nothing until the stamp is down.
- Debug: `late-paper <kind|none>` (the next fan's late paper), `ask-paper <kind>`, `rule-at <rule>` (opens the book there, for tests), `audit-papers [n]`. `inspect` shows the fan's `late`, `docList`, `exempt`, ticket `section`, `birth`, and the shift's `lateLeft`.
- All new lines are placeholders in `game/placeholderLines.ts` until Hooligan writes them.

There is **no deny-reason picker**. Stamping **Denied** on a fan who has a real flaw is a correct denial. Questioning two fields can catch a flaw (and reveal a hidden badge); it does not choose a reject reason. See [tuning-notes.md](../tuning-notes.md).

## Document types

Every fan always has a DNI. General fans and Vitalicio holders also show a match ticket. The press shows its own credential instead of a ticket. Later days add a membership pass and a vaccination card, each asked only of some fans from days 4 and 6 (see above).

| `DocKind` | Paper | Who shows it | Fields that matter | Stamp lands here? |
| --- | --- | --- | --- | --- |
| `id` | National ID card (DNI) | Everyone | name, sex, birth, city, expiry, club badge, photo | No |
| `ticket` | Match ticket | Home, rival and bribe fans (unless the `no-ticket` flaw removes it) | name, date, gate, section, code, crest, club line, away-sector flag | **Yes** |
| `notice` | Rejection notice (booth printer) | Any fan with no ticket, once their papers are on the desk | name, today's date (nothing to question) | **Yes**, when there is no ticket |
| `member` | Club membership pass | Home, rival and bribe fans from **day 3**; from **day 4** only those with a NORTE or SUR ticket | name, number, renewal, crest | No |
| `vax` | Vaccination card | Everyone from **day 4**; from **day 6** only fans aged 50 or more | name, clinic, date | No |
| `vip` | Vitalicio card (*Socio vitalicio* / *Lifetime member*) | Vitalicio holders from **day 5**, **with** a ticket and the DNI | name, member number, and VITALICIO / LIFETIME where the renewal date goes (the home club's membership pass art) | No |
| `press` | Press credential | Press fans from **day 6** (no ticket) | name, outlet, date, photo | No |

Papers are generated in `makeFan` (`game/fans.ts`). A valid set matches the fan and today's rules. A flawed fan carries **one** planted flaw.

Each day 3 outlets are drawn from the press pool (`game/run.ts`). The **Vitalicio list** is the run's, not the day's (`growVitalicio`): 4 names with member numbers on day 5 (`VITALICIO_FROM`, `VITALICIO_START`), then 1-2 more each match day, and a name never leaves it (day 8: 7-10 names):
- Vitalicio names (`VIP_SEX`): Ruben Castillo, Ines Bianchi, Carlos Ferro, Delfina Ortiz, Mauro Paz, Elena Vidal, Tomas Quiroga, Lara Montes, Victor Sanz, Pilar Rey, Hugo Benitez, Norma Acosta, Raul Gimenez, Silvia Rojas, Oscar Medina, Beatriz Sosa, Alberto Luna, Graciela Ponce (each has a fixed sex; more than the list holds, so an unlisted card can carry a real-looking name). Numbers are 4 digits.
- Outlets: EL TABLÓN, TYC RADIO, LA PELOTA, GOL TV, RADIO CANCHA, EL GRAFICO.

## Rulebook tabs

One new tab is added each morning. Earlier tabs stay. The rival-ban wording always names **today's** opponent.

| Day | Tab (`TABS` in `game/days.ts`) | Colour | Rules added that morning |
| --- | --- | --- | --- |
| 1 | ENTRY | `#e8d26a` | `basic-docs`, `ticket-date`, `id-expiry`, `names`, `photo` |
| 2 | GATES | `#7fc8f0` | `gates`, `ticket-crest` |
| 3 | DERBY | `#e05a5a` | `rival-ban`, `member` |
| 4 | HEALTH | `#7ed07e` | `vax` |
| 5 | VITALICIOS (`tab.VITALICIO`) | `#f0c040` | `guest-list` |
| 6 | PRESS | `#6a96ec` | `press-list` |
| 7 | FORGERY | `#c890ec` | `city-ban` |
| 8 | FINAL | `#f09a48` | `sections`, `flares` |

Day 8's `flares` rule is El Turco's derby job (see [capo.md](capo.md)).

## Rules (as the book prints them)

`CELESTE` in a rule string is rewritten to the home club by `brand()` in `game/config.ts`. Dates use `formatDate`.

| `RuleKey` | From day | English gist (`game/i18n.ts`) |
| --- | --- | --- |
| `basic-docs` | 1 | Every fan shows a DNI and a match ticket. The press shows its credential instead of a ticket (`rule.basic-docs.press`). |
| `ticket-date` | 1 | Tickets must be for today's match (`{date}`). |
| `id-expiry` | 1 | ID cards must not be expired. |
| `names` | 1 | The name must match on every paper. |
| `photo` | 1 | The ID photo must match the fan's face. |
| `gates` | 2 | Gates open today: `{gates}`. Other gates are closed. |
| `ticket-crest` | 2 | Every ticket carries the home crest. A ticket with another club's crest is forged. |
| `rival-ban` | 3 | Away fans of today's opponent are barred (badge, jersey, ticket club line). Other clubs' fans may enter. **The ban follows the day's fixture**; it is not a single season-long rival. Days 1–2 allow away fans (away-sector tickets). |
| `member` | 3 | General fans need a membership pass: renewal not passed, correct crest. From day 4 (`rule.member.sections`): only fans in the NORTE and SUR stands; other stands need none. |
| `vax` | 4 | A vaccination card is required, with a dose on or after `{date}` (today minus 365 days). From day 6 (`rule.vax.age`): only fans aged 50 or more (born on or before `{born}`); younger fans need none. |
| `guest-list` | 5 | The Vitalicio list (`rule.vitalicio`): a card that says VITALICIO, plus DNI and ticket; it counts as the membership pass; name and number on the list `{list}` (`NAME 1234, ...`). |
| `press-list` | 6 | Press outlets today: `{list}`. Credential date must be today. |
| `city-ban` | 7 | IDs issued in **CORDOBA** are suspended (forgeries). |
| `sections` | 8 | Only sections NORTE and SUR are open. |
| `flares` | 8 | No flares or pyrotechnics past the gate. |

## Flaws (reject reasons)

Each maker is in the `FLAWS` table in `game/fans.ts`, except rival flaws (`rivalFlaw`) and the day-8 flare (set in `game/capo.ts`). `from` is the first day the flaw can be planted. Later days weight newer makers more heavily. A bribe fan is 75% likely to be flawed; other fans use that day's `flawRate`.

| Flaw kind | From | Breaks rule | What is wrong | Citation short (`short.*`) |
| --- | --- | --- | --- | --- |
| `expired-id` | 1 | `id-expiry` | DNI expiry is before today | Expired ID card |
| `ticket-date` | 1 | `ticket-date` | Ticket date is not today | Ticket not for today |
| `name` | 1 | `names` | Name on one non-ID paper does not match the DNI (a misspelling when subtle, otherwise another full name of the same sex) | Names did not match |
| `photo` | 1 | `photo` | ID photo is another face of the same sex | Photo did not match |
| `no-ticket` | 1 | `basic-docs` | The ticket is missing (not used on bribe fans) | Missing a required paper |
| `gate` | 2 | `gates` | Ticket gate is one of today's closed gates | Gate closed today |
| `ticket-crest` | 2 | `ticket-crest` | Ticket crest is another club's, not the home crest | Forged ticket crest |
| `rival` | 3 | `rival-ban` | Visible away fan of today's opponent (jersey, badge) | Barred away fan |
| `rival-hidden` | 3 | `rival-ban` | Same, but the fan wears a home jersey and the ID badge is faint (Desk Lamp or questioning reveals it). On a **shared-ground derby**, the ticket is also marked as a home-sector ticket, so only the ticket's club line and the faint badge give them away | Barred away fan |
| `member-old` | 3 | `member` | Membership renewal is before today | Membership not valid |
| `member-crest` | 3 | `member` | Pass crest is not the holder's club | Membership not valid |
| `no-member` | 3 | `member` | The membership pass is missing | Membership not valid |
| `vax-old` | 4 | `vax` | Dose date is before today minus 365 days | Vaccination not valid |
| `no-vax` | 4 | `vax` | The vaccination card is missing | Vaccination not valid |
| `unlisted` | 5 | `guest-list` | Vitalicio card with a name not on the list (same sex) | Lifetime card not on the list (`short.vitalicio`) |
| `vip-number` | 7 | `guest-list` | Vitalicio card with a listed name but the wrong number (subtle: one digit off, or two neighbours swapped) | Lifetime card not on the list |
| `vip-word` | 7 | `guest-list` | Vitalicio card that says VITALISIO / LIFETIEM | Lifetime card not on the list |
| `press-outlet` | 6 | `press-list` | Outlet is not on today's accredited list | Press credential not valid |
| `press-date` | 6 | `press-list` | Credential date is not today | Press credential not valid |
| `city` | 7 | `city-ban` | DNI city is set to `CORDOBA` | Suspended issuing city |
| `section` | 8 | `sections` | Ticket section is ESTE or OESTE | Section closed today |
| `flare` | 8 | `flares` | A day-8 muchacho carrying a flare (visible; fields `fan` + `rule:flares`) | Carrying a flare |

`city` is always Córdoba — that is the only suspended city in the shipped rule.

## Questioning

Tap one field, then a second field. A catch requires both keys to be in the flaw's `fields` list (and not both be `id:…` fields). `id:*` matches any ID field. A catch plays the `confess.<kind>` line and can reveal a hidden badge. A miss plays a bluff (flawed) or a fine (valid) line from `game/fanLines.ts`.

Hidden (`hidden: true`) marks — the faint club badge on a `rival-hidden` ID — stay faint until questioned or lit by the Desk Lamp (`game/papers.ts` `DocLook`).

## Fan mix (`makeFan` weights)

| Type | Weight | When |
| --- | --- | --- |
| `home` | 6 | Always |
| `rival` | 0.8 / 1.6 / 2.6 | Days 1–2 / days 3–7 / day 8 |
| `vip` | 1.2 | From day 5: a Vitalicio holder (the internal kind keeps the name `vip`) |
| `press` | 1.2 | From day 6 |
| `bribe` | 0.9 | From day 3 |

On a ban day, 70% of `rival`-type fans are today's opponent (barred); 30% are other clubs (may enter). On the derby, every `rival` fan is the classic rival. Days 1–2, every `rival` fan is today's opponent and is welcome.

Jerseys: home kit, away kit, press vest. Vitalicio holders wear the home kit like any fan (the VIP suit is no longer used). About one home fan in five wears a plain shirt in the club colour (`game/kits.ts`).

## The Vitalicio pass (Ema, 5 Dec 2026)

Replaces the VIP guest pass and the VIP-pass decoy. A **Vitalicio** (es-AR) / **Lifetime** (en) holder is a lifetime club member: the same card as the membership pass, of the home club, with **VITALICIO / LIFETIME** where the renewal date goes, so there is no expiry to check. They still show a **ticket and a matching DNI** like anyone (every ticket and ID rule applies), and the card **counts as the membership pass** for the NORTE/SUR rule, so they never carry a separate one. No age check: the list already covers it.

- **The list** is in the rulebook's VITALICIOS tab (`rule.vitalicio`): names with member numbers, the run's own list, growing 1-2 names a day from 4 on day 5.
- **Fakes** (`guest-list` rule): days 5-6, the name is not on the list (`unlisted`). From day 7 (`VITALICIO_FAKES_FROM`) also a listed name with the wrong number (`vip-number`) or the word misspelt, VITALISIO / LIFETIEM (`vip-word`). Question a fake by tapping its field and the rule. Leo's confession pool has no line for the two new kinds yet, so those fans never confess.
- Debug: `spawn-fan vip valid|unlisted|vip-number|vip-word`; `game.inspect().state.vitalicio` is the list, `shift.fan.vip` the card.
- Text keys (placeholders in `game/placeholderLines.ts`): `doc.vitalicio`, `cap.vitalicio`, `vitalicio.word`, `vitalicio.typo`, `tab.VITALICIO`, `rule.vitalicio`, `rule.basic-docs.press`, `short.vitalicio`, `confess.vip-number`, `confess.vip-word`.

