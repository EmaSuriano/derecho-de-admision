> **Outdated:** this is the original v1 design export, kept for history. See [docs/README.md](../README.md) for the current design docs.

# Derecho de Admisión

Work the ticket booth at an Argentinian football stadium, checking fans' IDs and match papers against a rulebook that grows every day, then approve or deny entry. Earn match-day pay, avoid citations, and spend your wages on rent, food and heat to keep your family alive across eight match days.

## The game

- **Platform and screen:** Mobile and desktop, portrait first. On desktop the game sits centered with a stadium backdrop on either side.
- **Graphics:** 2D, 8-bit pixel art.
- **Kind of game:** Desk sim in the manner of Papers, Please (2013), set at an Argentinian football stadium.
- **Audience:** Adults, 18 and over. There is no gory or sexual content. The audience sets limits only and adds nothing to the game.
- **Length:** One sitting of ten to twenty minutes: eight short match days.
- **Sound:** Music and sound effects.
- **Language:** English. Every word a player reads or hears is in English: the title, menus, buttons, HUD labels, tutorials, messages, dialogue, radio chatter, and the names of characters, items and places. The text reads left to right in a pixel font.

## Decisions

1. **Controls.** The brief's original notes say "mouse only". The brief's controls table wins: drag and select on desktop, mobile and gamepad, plus pause.
2. **Documents.** The original's passport, entry permit and vaccination card become the stadium's papers: National ID Card, Match Ticket, Club Membership Pass, VIP Guest Pass, Press Credential and Vaccination Card. That is six document types, the brief's limit.
3. **Where the stamp lands.** The brief stamps the passport, and the pages say "the fan's pass". The stamp goes on the National ID Card, which every fan carries and which stands in for the passport. It then slides back with the other papers.
4. **Rules per day.** The brief says both "one new rule" and "one or two rules per day", and the pages say one or two. Each new match day adds one or two rules, together on one new color-coded tab in the Daily Rulebook.
5. **Unpaid rent.** The pages say skipping rent "risks eviction", but no eviction outcome is defined anywhere. Unpaid rent is an unmet need like food and heat. It harms the family, and a family note warns of it. There is no separate eviction loss.
6. **Accepting a bribe.** No page says how a bribe is taken. Dragging the Bribe Banknote onto the desk accepts it and adds bonus pay to the shift tally. Leaving it in the tray returns it with the papers, which refuses it.
7. **How to Play button.** The Title Screen lists a How to Play control, and the brief wants teaching by doing, not reading. The button replays the guided first shift.
8. **Title screen.** The export's Title Screen page says "No title screen yet", but the screen list includes one. The game keeps the Title Screen as the screen list describes it.
9. **Radio chatter.** Match commentary appears as short English text lines beside the Stadium Radio, with synthesized crowd noise behind them. The prototype has no recorded voice.

## The design

### What it is
This is a fixed, first-person view of a stadium ticket booth desk. Fans come to the barred window one at a time. You check their papers against the Daily Rulebook, question anything that looks wrong, and stamp each fan APPROVED or DENIED. Play runs in real time against a shift clock, over eight match days. Between days you spend your pay on your family.

### Core loop
1. **Fan arrives at gate.** A supporter slides up to the window and places a National ID Card and one or more match papers in the tray.
2. **Check papers on desk.** Drag the documents onto the desk and open the Daily Rulebook. Compare names, dates, photos, issuing city, gates, club badges, ticket details and guest lists.
3. **Question or decide.** Tap two mismatched fields to question the fan. Otherwise, stamp APPROVED or DENIED and slide the papers back.
4. **Earn pay, avoid citations.** A correct call earns match-day pay. A wrong call prints a citation.
5. **Gate closes.** When the shift clock runs out, you finish the current fan, then pay is tallied.
6. **Pay family expenses.** On the End-of-Day Family Ledger, pay rent, food and heat, read family notes, and buy booth upgrades if any money is spare.
7. **Next match day.** A new rulebook tab is added. Last all eight days to win.

### Rules
- **Fan arrival.** The next fan slides into the window with a small bounce and a brief Speech Bubble, then places their papers in the tray. Fans do not animate beyond this slide-in.
- **Documents.** Each fan's papers are either all valid or carry one planted flaw. Examples are an expired date, a wrong gate, a mismatched photo, a banned rival club badge, an unlisted VIP name, or a missing required document.
- **Dragging and inspecting.** Dragging a document onto the desk brings it to the front. Flipping the Daily Rulebook's tabs shows the current rules and guest lists, so you can compare them with the papers side by side.
- **Questioning.** Tap a field: the Field Highlight Marker locks onto it. Then tap a second field that conflicts with it. That second field can be on another paper or be a rulebook entry. Both fields highlight, and the fan answers in a Speech Bubble: they explain, confess a mistake, or reveal a hidden flaw.
- **Stamping and returning.** Drag or tap the Approve Stamp or the Deny Stamp to mark the National ID Card. Slide the papers back to send the fan away. The decision is scored at once.
- **Correct decision.** Approving a valid fan or denying a flawed fan earns match-day pay, and the line moves on.
- **Wrong decision.** Approving a flawed fan or denying a valid fan makes the Citation Printer buzz and print a Citation Slip naming the missed rule. Each day's first two citations are free warnings. Every later citation that day docks your wages.
- **Dismissal.** Too many citations across your shifts gets you dismissed, and the run is lost at once.
- **Bribes.** A Bribe-Offering Fan tucks a Bribe Banknote under their papers and asks you to look the other way. Accepting it adds bonus pay. Approving a flawed fan still earns a citation.
- **Kickoff Rush.** Near the end of some shifts, radio chatter warns of a rush, and fans arrive faster until the gate closes.
- **Rival club ban.** On some match days away supporters are banned. You must spot rival badges on National ID Cards and red-and-black jerseys.
- **VIP and press.** VIP Guests and Press Reporters bring their own pass types. These must match the day's guest list in the rulebook.
- **End of shift.** When the clock runs out, the gate waits until the current fan is stamped. Then it closes, and your pay minus citation penalties is totalled.
- **Rulebook growth.** Each new match day adds one or two rules as a new color-coded tab. Examples are rival club bans, required Vaccination Cards, Club Membership Pass checks, and VIP and press guest lists.
- **Family upkeep.** On the ledger you choose whether to pay rent, food and heat for three family members. An unmet need turns members hungry or cold, then sick. Repeated neglect means a member is lost.
- **Booth upgrades.** Spare wages can buy the faster stamp or the Desk Lamp. Upgrades carry forward into later days.

### Win, lose and score
- **Win:** finish the eighth match day with at least one family member alive and without being dismissed.
- **Lose:** all three family members are lost, or you are dismissed for too many citations.
- **Score:** money saved at the end. A good run has few citations and a healthy family.

### Entities

**Booth and tools**
- **Ticket Booth Desk:** a worn wooden counter with a dark green blotter, a metal pass tray, and a barred glass window onto the stadium gate.
- **Approve Stamp:** a wooden-handled rubber stamp on a bright green ink pad. It stamps APPROVED.
- **Deny Stamp:** a wooden-handled rubber stamp on a bright red ink pad. It stamps DENIED.
- **Daily Rulebook:** a spiral-bound stadium manual with color-coded daily tabs that flip open to the current entry rules and guest lists.
- **Desk Lamp (upgrade):** a brass gooseneck lamp clamped to the booth corner. Its warm pixel spotlight makes faint flaws easier to see.
- **Faster stamp (upgrade):** makes stamping quicker, so the line clears faster.
- **Citation Printer:** a boxy metal slot on the upper desk edge. It buzzes and prints Citation Slips.
- **Stadium Radio:** a compact transistor radio on the side shelf. Pixel sound waves pulse from it while commentary and crowd chatter play.

**Fans and characters**
- **Home Supporter:** wears a blue-and-white striped jersey and scarf, and carries standard match papers.
- **Rival Supporter:** an away fan in a red-and-black jersey, or one hiding a rival club badge on their ID. Barred on rival-ban days.
- **VIP Guest:** wears a sharp suit and dark sunglasses, and carries a gold-trimmed VIP Guest Pass.
- **Press Reporter:** a journalist with a chunky camera strap and media lanyard, carrying a Press Credential.
- **Bribe-Offering Fan:** a nervous supporter with a folded banknote under their papers.
- **Family Member:** three expressive portraits on the ledger, a partner, an elder parent and a child. Each portrait shows one of five states: healthy, hungry, cold, sick or lost.

**Documents and props**
- **National ID Card:** a laminated card with a portrait photo, full name, birth date, issuing city and club badge. It takes the stamp.
- **Match Ticket:** a perforated paper stub with the stadium section, match date, gate letter and a barcode.
- **Club Membership Pass:** a plastic fan card with a member number, renewal date and home club crest.
- **VIP Guest Pass:** a gold-trimmed pass with the guest name, access tier and host signature.
- **Press Credential:** a media badge with the outlet name, match date and portrait photo.
- **Vaccination Card:** a folded health card with a clinic seal and vaccination dates.
- **Citation Slip:** a narrow pink-and-white strip showing the missed rule or warning status.
- **Bribe Banknote:** a folded green bill.
- **Speech Bubble:** a crisp pixel dialogue box above the fan, used for arrivals, questioning answers and reactions.

**Hazards and specials**
- **Kickoff Rush:** a late-shift crowd surge outside the window that speeds up the line.
- **Flawed Document:** any paper carrying a planted discrepancy.

**Screen icons**
- **Pause Button:** a corner icon that opens the Pause Menu.
- **Mute Button:** a speaker icon. One press turns all sound off or on, and the choice is remembered next time.
- **Coin Icon:** a gold coin marking pay and savings.
- **Warning Icon:** a red triangle tracking the day's citations against the two free warnings.
- **Clock Icon:** a stadium clock showing how much of the shift remains.
- **Rent / Food / Heat Icons:** a house key, a bread loaf and a radiator flame, shown on the ledger.
- **Field Highlight Marker:** a glowing frame on the first tapped field.

### Places
All inspection happens on one fixed Ticket Booth Screen. The view through the barred window changes across the eight match days:
- **Sunny Gatehouse:** a bright afternoon sky, a sunlit concrete stadium arch, and blue-and-white pennants fluttering.
  - Match Day One: Opening Fixture
  - Match Day Two: Midweek Qualifier
  - Match Day Three: Neighborhood Derby
- **Floodlit Dusk:** amber floodlights cutting through twilight, denser crowd silhouettes along the barriers, and louder radio chatter.
  - Match Day Four: Cup Quarterfinal
  - Match Day Five: Rival Club Night
  - Match Day Six: VIP Showcase
- **Rain-Swept Night:** a dark stormy sky, diagonal rain streaking the glass, glaring spotlights, and a roaring crowd.
  - Match Day Seven: Semifinal Clash
  - Match Day Eight: Championship Final

### Screens and flow
- **Title Screen:** pixel key art of the stadium gatehouse, with Start, How to Play and Mute. Start goes to Match Day One. How to Play replays the guided first shift.
- **Ticket Booth Screen:** the desk, with the papers, both stamps, the Daily Rulebook, the Citation Printer and the Stadium Radio within reach. The HUD shows the Coin, Warning and Clock icons, plus the Pause and Mute buttons. When the gate closes, play moves to the ledger. A dismissal goes straight to the End Screen.
- **End-of-Day Family Ledger Screen:** an evening tally. It shows pay earned and citation deductions, toggles for rent, food and heat, the family portraits with short family notes on their mood and health, and the booth upgrades. Coins clink onto the table as pay is tallied. Continue starts the next match day. After Match Day Eight, or if all three members are lost, it goes to the End Screen.
- **Pause Menu:** a compact overlay with Resume, Mute and Restart Run.
- **End Screen:** a newspaper-style summary of savings, citations and family fate, with a button to play again.

### Controls

| Action | Desktop | Mobile | Gamepad |
| --- | --- | --- | --- |
| Drag (documents, stamps, banknote) | Click and drag | Drag with a finger | Left stick moves a cursor; hold A to drag |
| Select (tap fields, rulebook tabs, stamps, buttons) | Left click | Tap | A |
| Pause | Escape or P | On-screen Pause Button | Start |

On-screen controls appear only on touch screens.

### How a new player learns
Match Day One begins as a short guided first shift. Each step is taught by doing, not reading, with a prompt beside the thing to touch:
1. The first fan arrives, and the player drags the papers onto the desk.
2. The player opens the Daily Rulebook.
3. A fan with an obvious mismatch arrives, and the player taps the two conflicting fields to question them.
4. The player stamps a fan and slides the papers back.

The shift then carries on normally. How to Play on the Title Screen replays this guided shift.

## Difficulty & Feel

### Targets
- **Careless player:** uses up both free warnings early in a shift, then has wages docked by more Citation Slips. They cannot cover rent, food and heat, and they lose family members or are dismissed before the late match days.
- **Average run:** makes occasional mistakes during Kickoff Rush surges and faces hard choices between food, heat and rent. They reach the final match days on a tight budget with at least one family member alive.
- **Good run:** catches nearly every flaw and uses booth upgrades well. They survive all eight days with all three family members healthy and modest savings, while still feeling real time pressure in the Championship Final's Kickoff Rush.

### What gets harder
- **Early days (Opening Fixture, Midweek Qualifier):** the guided first shift, few rules, simple National ID Card and Match Ticket checks, obvious flaws and a forgiving pace.
- **Middle days (Neighborhood Derby to VIP Showcase):** rulebook tabs stack up. They bring rival club bans, Vaccination Cards, Club Membership Passes, VIP Guest Passes checked against the guest list, and Press Credentials. Kickoff Rushes speed up the line before closing. Bribe-Offering Fans tempt players who are short on rent or heat.
- **Final days (Semifinal Clash, Championship Final):** fans carry several documents to cross-check, and the flaws are subtle: mismatched dates, wrong gates, unlisted VIP names and hidden rival badges. The Kickoff Rush is intense, and budgets are tight, so docked wages threaten the family at once.
- **Across the run:** the rulebook grows, fans carry more papers, flaws get subtler, rushes get faster, and household strain gets heavier.
- **Counterplay:** the player learns the rulebook tabs, questions mismatches quickly, and buys upgrades. The faster stamp clears lines quicker, and the Desk Lamp shows faint flaws.

### Feel
- **Stamps:** heavy rubber stamps press down with a crisp, weighty thud and leave a bright ink mark.
- **Papers:** documents slide smoothly and settle neatly when dropped.
- **Rulebook:** tabs flip with a soft paper rustle.
- **Citations:** a wrong call brings a sharp printer buzz and a pink-and-white slip, an unmistakable jolt.
- **Radio:** it hums with commentary and crowd noise, and swells to signal rowdy fans, rule changes or an incoming rush.
- **Ledger:** clinking coins, family notes and the portraits make every rent, food and heat choice feel personal.

## The look
- **Style:** 8-bit pixel art of a cramped Argentinian stadium ticket booth, seen first-person over a worn desk through a barred window.
- **Palette:**
  - Booth: worn wood, a dark green blotter and metal.
  - Ink: bright green for approval and bright red for denial.
  - Clubs: blue-and-white home colors against red-and-black rivals.
  - Papers and icons: gold for VIP and coins, pink-and-white citation slips.
  - Window light: shifts from sunny afternoon to amber floodlit dusk to rain-swept night.
- **Key words:** worn, tactile, stadium, match day, bureaucratic pressure, family at stake. Title wording: "Derecho de Admisión".

---

## A prototype

This build is a prototype: the design's whole game, playable from the title to the win and lose screens, made quickly to find out whether it is fun. No art, sounds or music were made for it. `assets.json` loads nothing and the contact sheet is blank: everything the game shows and plays is made in code, with the engine, by this build. Wherever the briefs speak of the art, the art is what you draw.

![Concept art](https://cdn.phaser.games/projects/8gbEE5DBL7G/concept/989be552fd47cc17.jpg) (reference picture: look at it, it is not a game asset)

The concept art: one picture of how the game could look in play. Open it before you plan. Use it for the look, the layout and how much is on screen; the design decides what is in the game.

- **The look.** Draw the game the way The look describes and the concept art shows: its palette, its shapes, its mood. Keep one style throughout. Give every entity a clear silhouette and a color of its own, so a player tells everything apart at a glance, at phone size.
- **Pictures.** Paint each entity, tile, background, button and panel once, as the game starts, with `game.paint(name, width, height, ctx => …)` and the Canvas 2D API (an animation is `{ frames }`, drawn with `(ctx, i)`); a sprite shows it with `texture: name`, at its size. Name each picture for what it is (`player`, `enemy-bat`, `tile-grass`, `button-play`), as a full build's Assets section names its files: when real art is made later, it replaces your pictures by those names. `game.background` gives a scene its color, gradient or stars; `game.graphics()` draws what changes while the game runs (trails, glows, meters).
- **Words.** The title and every word on screen are `game.text`, with a stroke or shadow where they sit over the scene. The title screen is the game's name over a scene drawn like the rest of the game.
- **Effects.** `game.particles` (its shapes are `particle:spark`, `particle:soft` and more, or your own pictures), `game.tween` and `game.feel` add the juice the guides ask for.
- **Sound.** Define every sound effect by name as a synthesized sound with `game.sound.defineAll`, and play it by name. Where the design has music, it is a short chiptune in the audio pack's notation, played with `game.sound.loop`.
- **What stays whole.** Everything in the design above: every rule, entity, level, screen and control. A prototype is plain in its art, never in its game.

---

## Debug controls

These let the team and the designer reach any match day, screen, fan situation or family state at once, without playing through the shifts before it.

| Control | Takes | Does |
| --- | --- | --- |
| match-day | n: 1 to 8 | Starts match day n as a player would find it. Earlier days count as played, their rulebook tabs are in the Daily Rulebook, and the family, savings, upgrades and citation record are as a player would have them there. The guided first shift runs only for day 1. |
| screen | name: title, ledger, pause or end | Opens that screen. The ledger shows the current day's tally, and the end screen shows the current run's summary. |
| end-screen | result: win or lose | Opens the End Screen as a finished run would, as a win (eight days finished) or as a loss (dismissed, or all family lost). |
| give | item: faster-stamp or desk-lamp | Adds that booth upgrade to the booth, and it carries into later days. |
| give-money | nothing | Adds spare wages to the savings, so the ledger and upgrades can be tried. |
| set-family | member: partner, parent or child; state: healthy, hungry, cold, sick or lost | Puts that family member in that state, so the portraits, family notes and loss paths can be seen. |
| spawn-fan | type: home, rival, vip, press or bribe | Sends that kind of fan to the window next, with a planted flaw or valid papers as chosen by the engine. A bribe fan brings a Bribe Banknote. |
| kickoff-rush | nothing | Starts the Kickoff Rush now, with the radio warning and faster arrivals until the gate closes. |
| infinite-citations | nothing (toggle) | Wrong calls still print a Citation Slip, but no warnings are used up, no wages are docked and no dismissal follows. |
| unlimited-time | nothing (toggle) | The shift clock stops, so the gate stays open until the tester ends the shift. |
| free-needs | nothing (toggle) | Rent, food and heat cost nothing on the ledger, and the family stays healthy. |
| win-day | nothing | Wins the current match day through the game's own path. The gate closes, the pay tally runs with its coin sounds, and the ledger opens. After match day 8 it goes to the win End Screen. |
| lose-citation | nothing | Prints a Citation Slip through the game's own path, with the Citation Printer buzz, the missed-rule slip, the warning count and any wage dock. Enough of them dismiss the player to the End Screen. |
| end-run | nothing | Ends the run through the game's own path, with the loss End Screen. |

In the engine each is added once at boot with `game.cheats.add({ name, does, args, run })` (the kernel manual says how); `bake play` lists them with `cheat` and runs one with `cheat <name> [args]`; a person opens them in a panel with the backquote key (`), or with `?cheats` in the address.

---

## Recommended packs

| Pack | For | Notes |
| --- | --- | --- |
| `customers` | The fans: each one arrives at the window, waits in the line, and the Kickoff Rush speeds up how fast they come. | Check that it handles arrivals, a queue and a shift clock. It does not know about papers, stamping or flaws. Write the document checks, the questioning, the citations and the wrong-call scoring yourself. It is the closest fit for this game, but it is a restaurant-style pack, so use only its arrival and queue parts. |
| `flow` | The Title Screen, the Pause Menu (Resume, Mute, Restart Run) and the End Screen with play again. | Check that it covers the scenes and the score that carries between them. The Family Ledger and the How to Play replay are the game's own screens. |
| `dialogue` | The Speech Bubbles: a fan's arrival line, their answers when questioned, and the radio chatter lines. | Use it for the text boxes only. The game decides what each fan says. |
| `scoreboard` | The meters: pay, savings, and citations counted against the two free warnings. | Check that it handles meters and the dismissal limit. Rent, food and heat, the family's health and the upgrades are the game's own code. |

From a search of the pack library for this design, made before the build: recommendations for the lead, who checks each (`packs.mjs get <id>`), chooses, and adds what fits. A pack that doesn't fit the game is left out. `core-2d` and the packs it brings (maths, color, typography, audio, ui, tween, save, backdrops, backdrop-sky, backdrop-stars, feel, render-auto, world-screen, world-side, rig-follow, render-texture, particle-textures, particles-2d, collision, pointer) are in the game already.