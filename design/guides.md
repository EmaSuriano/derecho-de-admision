## How to build it well

Guides for games of this kind, and for every game. The design above decides what this game is; these say how games of its kind are made to play and look well. They are guidance, not rules: where the design asks for something different, build what it asks.

### Life simulation (this kind of game)

#### What it is
A life sim gives the player a small world with its own clock and a character, creature or job to look after. Meters drain, objects refill them, and the player's choices shape how things turn out. There is usually no fixed enemy. The pressure comes from time passing and from several needs competing for attention.

#### How a session plays
The player reads the state of things (need bars, mood, stock, the clock), picks the most pressing thing to do, and watches it play out. Each action takes visible time, and the matching meter refills while it runs. Between chores there is a longer goal to work toward, such as a promotion, a loan paid off, a species logged, a pet evolved, a trophy won or a tavern reputation earned. Small rewards such as a wish fulfilled, a fish landed or a villager pleased keep the loop turning. A session ends at a soft or hard horizon: a number of days, a lifespan, a quota, a goal reached, or the character or pet dying or leaving. A closing summary (obituary, rank, log, days survived) gives the run a shape.

#### Screen and layout
- Most games fit the whole world on one fixed screen: a cutaway house, a tank, a tavern room, a town map with clickable buildings, or a bank and water view. Larger islands and villages use a gentle follow camera.
- Need bars, mood, money and the clock stay visible at all times, usually in a strip along one edge.
- Objects and buildings are the interface. Clicking one opens a small action menu or sends the character there. Virtual pets use a row of icon buttons around a small screen instead.
- Procedure and fishing games use first-person fixed screens. Each stage, such as ward, scan or theatre, or cast, bite and fight, gets its own screen, with a tension gauge or tool tray on it.
- Speech bubbles, thought icons and status icons (a skull, a green face, an exclamation mark) show internal state without reading a number.

#### Common forms
- **Social life sim** (The Sims): needs, objects, a work shift, wishes, sometimes a visitor. The player directs and the character has some autonomy.
- **Virtual pet** (Tamagotchi): feed, clean and discipline a creature that evolves by care quality. Neglect leads to illness or leaving.
- **Cosy village or island** (Animal Crossing): walk, gather, befriend, sell and decorate. Nothing can fail, and progress is a loan, a rating or a set of fetch requests.
- **Raising and training** (Puppy Love, Princess Maker): shape a ward over time and test it in an event.
- **Habitat and ecosystem** (Aquazone): keep water, temperature, food and population in balance, and watch generations.
- **Shop, tavern or job sim**: serve, price, stock and upgrade over a day cycle.
- **Fishing and hunting**: pick a spot and tackle, wait for a bite, strike on cue, then win a tension fight. Catches pay for better gear.
- **Medical and procedure sim** (Life & Death, Surgery Simulator): diagnose from evidence, then perform steps in the right order under a draining vital sign.
- **Text or menu life sim** (BitLife): advance time by a button press and answer event cards.

#### What makes it satisfying
- Taking care of something and seeing it respond: a mood lifts, a fish is landed, a pet evolves, a town fills up.
- Triage with several needs at once, where every choice costs time.
- Cause and effect that can be read: the player can tell why something went wrong and do better next time.
- Growing capability through better gear, a bigger home, a promotion or a finished collection.
- Small moments of personality in animations, letters, bubbles and canned lines.

#### Building it well
- Drive the game with a few clear needs or meters. Give each one an obvious source that refills it, and show it on screen as a bar or icon. Drain slowly enough that the player can plan and act without panic.
- When actions take time, show progress (a bar, an animation, a walking character) and let the player queue or cancel. A refill should always visibly happen.
- When the game has autonomy, such as an idle character choosing the lowest need, make that choice visible so it reads as life and not as a bug.
- When there is a failure state, warn first: a flashing icon, a mood change, a beep. Let the player recover from the first lapse. Give a run a clear way to restart, and show what went wrong.
- When the game has a tension fight, give the gauge a safe band plus a danger zone on each side. Make the fish's pull pattern readable, and let the player's ease-off or hold be the whole skill.
- When the game is a procedure (medical, cooking, desk work), use discrete steps with a correct order and immediate feedback on errors. Teach the rules through a debrief or hint, not a wall of text.
- When the game has an economy, make income, upkeep and upgrades cohesive: upgrades should speed up or soften the chores the player already knows.
- Keep the content small but complete. A few objects, species or customers, each with distinct behavior, serve better than a long list of shallow ones. Keep every system that defines the genre working.
- Use calm clarity: soft colors, readable icons, gentle sound cues, small particle bursts for rewards. Heavy screen shake and flashes do not suit the genre, apart from comedic physics games.
- Offer pause and a speed toggle where the clock matters, and pace days so a session reaches its ending in a sitting.

### What every small game gets right

- **Every input answers.** Each action gets an immediate, visible response, and a sound when the game has sound. The player sees what they did and learns from it.
- **Readable at a glance.** From one screenshot, a stranger can tell what they control and what they are trying to do: one familiar verb, one clear goal.
- **One idea of its own.** The best small games take a familiar shape and change one thing — a rule, a constraint, a relationship between two things on screen — that can be said in a sentence. The brief says what that idea is; build around it.
- **Teach by playing.** The opening moments are safe and teach the main verb through play, with at most a line or two of text.
- **Fair challenge.** Threats are telegraphed before they land, and randomness sets up situations the player can read. Losses feel like the player's own mistake, which makes them want another go.
- **Something grows.** Speed, score, board, count or stakes rise through a session, so tension builds toward a clear ending.
- **Quick to try again.** Failure leads to a new attempt in a moment, with one input. The result shows beside the best result.
- **Tuned by playing.** Keep gameplay values together in one named config object, choose starting values from the feel the brief describes, and adjust them by playing. The juice, balance and difficulty guides cover each layer.

### Pressure and losing

A game is tense only when something pushes back. Decide what that is before building, make sure a careless player meets it, and make it rise as the player gets better.

#### Know what pushes back

Every game has one or two of these at its heart. Name them.

- **Threats that come for the player:** enemies, traffic, projectiles, hazards that move. The player loses by being caught or hit. Shooters, platformers, road-crossers, brawlers.
- **The clock:** a countdown, a rising tide, a closing wall. The player loses by running out of time. Arcade timers, races, survival.
- **Running out:** health, lives, ammo, money, moves, oxygen, tiles. The player loses when something they spend is gone. Tower defense, roguelikes, puzzle games with move limits.
- **An opponent:** a player or AI with the same goal. The player loses by being outscored or outplayed. Card, board, sports and fighting games.
- **The board filling up:** pieces stacking, a queue overflowing, a screen crowding. The player loses when there is no room. Tetris, match-3 with a limit, time management.

#### Make the threat real

- **Threats reach the player.** Enemies that never come close, or never shoot, are scenery. In a shooter something fires back; in a defense game something gets through an undefended path.
- **A careless player loses.** Someone who stands still, taps at random or ignores the main threat should lose, and soon enough to learn from it. If they can't, the game has no tension.
- **A good player is tested.** A strong run should come close to losing at least once. If the best players never feel danger, the top end needs more.
- **Losing is the player's own doing.** Threats are visible and telegraphed, hit areas match what is drawn, and nothing spawns on top of the player. A death the player didn't cause feels like a bug.

#### Make it rise

- **Raise one thing at a time:** speed, how many, how often, how many kinds at once, how little room is left. The player should be able to tell what changed.
- **Introduce, then combine.** A new threat appears alone and safely first, then alongside the others.
- **Rise and ease.** A hard stretch, then a breather: a calm after a boss, a slower wave, a bonus. Then higher than before.
- **The player grows too.** Upgrades, new moves and better routes let them meet the rising pressure. If the pressure rises and the player can't, the game becomes a wall; if the player grows and the pressure doesn't, it becomes a stroll.

#### Losing well

- **Show why.** A clear moment of loss: what hit them, what ran out. A short pause before the end screen, not an instant cut.
- **Partial losses first.** Lives, health or a shield give the player a warning before the end, where the form allows it.
- **The way back is quick.** One input to try again. The longer the retry, the gentler the game must be.
- **The end screen says how far they got:** the score, the wave, the level, the best so far.

#### Games without losing

Toys, sandboxes, cosy, idle and some puzzle games have no way to lose, and that is fine. Their tension comes from somewhere else: a goal to reach, a score to beat, a choice with a cost, a puzzle that resists. Name it, and make it rise in the same way.

#### Checking it by playing

Play three ways and watch what happens:
- **Do nothing,** or tap at random. Does the game end, or put the player in clear danger, in a reasonable time?
- **Play carelessly,** ignoring the main threat. Does the player lose a life or the round early on?
- **Play well.** Does the run come close to losing at least once, and does it feel fair when it does?

Remember that an agent playing step by step, reading every position and stopping time, finds every game easier than a person does. Judge the pressure as a person would meet it.

### Difficulty ramps

#### Choose what grows

Pick the one or two things that make this game harder, and raise those:

- **Action:** speed, spawn rate, enemy count, enemy types, fewer safe spaces.
- **Puzzle:** more pieces, more colors, more constraints, more steps to a solution.
- **Strategy and management:** stronger opponents, tighter resources, more things to watch at once.

Raise one axis at a time so the player can tell what changed.

#### Shape the curve like a sawtooth

Challenge rises, then eases briefly, then rises higher: a calm stretch after a boss, a new area that opens gently, a bonus round. The breathers let the player enjoy their new skill.

#### Introduce, then combine

Show each new element on its own, in a safe situation, before it appears alongside the others. The first time the player meets a new enemy or rule, they learn it; later they are tested on it.

#### Open with a win

The opening is easy enough that a newcomer succeeds and learns the one main verb by doing it. Challenge starts to build once they have it.

#### Fit the ramp to the structure

- **Endless games** ramp continuously toward a ceiling that stays humanly playable, so a great run is long and score keeps rising.
- **Level-based games** order levels from easy to hard; each level teaches or tests one idea.
- **Puzzle games** get harder through more complex setups. Add a timer when the genre is about speed.
- **Games against opponents** make the opponent stronger or smarter as the player improves.

#### Close the session clearly

Every session ends with a clear result — a win screen, or game over showing the score and the best score — and a new attempt starts with one input.

### Balance

#### Start from the experience, then derive values

Decide what the player should feel first, then work out values from it:

- "A round lasts about a minute" gives the spawn rate and the score target.
- "A jump clears three tiles" gives jump speed and gravity together.
- "The player can cross the screen in two seconds" gives movement speed.

Express values relative to the screen and the player: speeds in screens per second, sizes relative to the player sprite, timings relative to human reaction time. Relationships survive a change of resolution; raw numbers do not.

#### Treat every value as a starting guess

- Keep all tuning values together in one named config object, so they are easy to find and change.
- Tune by playing. The first values are a guess; the right values are the ones that make play feel as intended.
- Change one value at a time, then play again.

#### Make choices matter

- Riskier actions earn bigger rewards: getting close to danger, chaining, spending a scarce resource.
- In games with options (weapons, units, upgrades, cards), give each one a situation where it is the best choice.
- Upgrades change how the player plays — a new ability or a new trade-off — as well as making numbers bigger.

#### Be generous to the player

In action games, tolerance favors the player:

- Hitboxes are generous for things the player wants to touch (pickups, targets) and slightly smaller than the art for things that hurt.
- A jump still works for a moment after walking off a ledge, and a jump pressed just before landing still happens.
- Warnings come before damage.

#### Shape randomness

- Use a shuffled bag for spawn and piece sequences, so every option appears regularly and droughts stay short.
- Generated boards, deals and levels are checked to be solvable.
- Randomness sets up situations; the player's skill resolves them.

#### Economies

When the game has currency or resources, give every source a matching sink. Prices rise with what they unlock, so the player is always saving toward something.

#### Scoring

Score rewards skill: speed, precision, chains, risk. Show the current score beside the best score.

### Juice

Juice is feedback beyond what the rules need: motion, particles, shake, sound. It is a pass applied after the core loop works, and each game decides how much it wants.

#### Decide how much the game wants

- **Full juice** suits real-time action: shooters, platformers, brawlers, arcade scoring, destruction, chain reactions. Speed and impact are the reward.
- **Light juice** suits puzzles where the player thinks between moves: one clean, satisfying response per move — a piece settles with a small bounce, a cleared line flashes, a soft sound confirms.
- **Little or none** suits word games, deduction, reading-led and turn-based strategy games. Clarity and calm are the reward: a clear state change and a gentle sound are enough. Wordle's tile flip is the whole of its juice.

#### Tools, and where each fits

- **Motion on the thing that acted.** Squash on landing, stretch on a jump, a scale pop when an item is collected, tweened movement between positions.
- **Impact.** A brief hit-stop on heavy hits and a small screen shake sized to the event. Save the biggest shake for the biggest moments: an explosion, a boss hit, losing a life.
- **Particles.** A burst at the point of contact, colored like its source. Trails on fast-moving objects.
- **Traces.** Marks that stay — scorch, debris, painted tiles — so the world records what the player did.
- **Sound.** A distinct sound for each meaningful event. Slight random pitch on repeated sounds; rising pitch through a combo or chain.
- **Score feedback.** Points float up from where they were earned; a combo counter grows as the chain grows.
- **Anticipation.** A flash, wind-up or warning line before a threat lands. This also makes the game fairer.

#### Scale feedback to the event

Common, small events get small, quick feedback. Rare, important events get the largest. The hierarchy tells the player what matters.

#### Keep play readable

Effects are short and fade fast. The player, threats and targets stay clearly visible through every effect. Shake moves the camera, and the HUD stays still.

#### Order of work

1. Build the loop plain and make it playable.
2. Add juice to the events that happen most and matter most.
3. Play after each addition and keep what makes the game clearer or better to play.

### Presentation

Players judge a game by how it looks in the first few seconds. Polished games get these things right by default, and they are easy to miss because nothing breaks when they are wrong. Check for them in every screenshot.

#### Layout that never breaks

- **Text fits.** No label runs past its button or panel, and none is cut off at the edge of the screen. Long words, big numbers and the longest score the game can reach still fit.
- **Nothing overlaps by accident.** Buttons, labels and HUD items don't sit on top of each other, and the HUD doesn't cover the play area where the action happens.
- **Room between things.** Buttons are far enough apart that a thumb hits the one it meant, and big enough to hit on a phone. Related items are grouped; unrelated ones have space between them.
- **Inside the screen.** Everything important stays clear of the edges and corners, where phones cut into the screen.
- **Lined up.** Items in a row share a baseline; items in a column share an edge. Things are centred when they look centred.
- **Readable at phone size.** Text is big enough and has enough contrast against what is behind it. Over a busy picture, text sits on a panel or has an outline or shadow.

#### One look

- **One visual style on a screen.** Fonts, buttons, panels, icons and colours come from one family. A plain default button beside pixel art, or two fonts doing the same job, looks unfinished.
- **The same across screens.** The title, play, pause and end screens look like one game: the same button style, the same fonts, the same palette.
- **Match the art.** Code-drawn shapes, panels and effects take their colours and style from the game's art and palette, not from defaults.

#### Smooth in, smooth out

- **Nothing pops.** Screens, panels, buttons and messages fade, slide or scale in and out instead of appearing and vanishing in one frame.
- **Scene changes have a transition:** a short fade or wipe between title, play and end screens.
- **Music fades** between tracks and out at the end, rather than cutting.
- **Keep it quick.** Transitions are short, and the player can act as soon as the next screen is readable.

#### A screen that is alive

A still screen looks broken. Something should always be moving a little.
- **Idle motion:** the player character breathes or bobs, water ripples, lights flicker, background layers drift.
- **Shine and shimmer** on things worth having: pickups glint, the logo shimmers, a button the player should press pulses.
- **Prompts move:** "press to start" pulses or bobs instead of sitting still.
- **Responses to input:** buttons react when hovered and pressed, and every tap or key gets a visible answer.
- **Keep it calm where it should be.** Motion is gentle and never hides what the player needs to see. A calm puzzle game wants less of it than an arcade game, but not none.

#### Checking it in screenshots

Look at every shot, at the size it will be played, and ask:
- Is any text cut off, overflowing or too small to read?
- Does anything overlap, or sit too close to something else?
- Is everything inside the screen and lined up?
- Is there one visual style, the same as the other screens?
- Does anything on screen move, shine or respond?
- Between two shots, did things fade in and out, or pop?

### Common mistakes

These come up again and again in small games. None of them is a rule. Each is a question worth asking of a build, and each says when the answer can be "that's on purpose". The game's own design always wins: when it asks for something on this list, build what it asks.

#### Play

- **Nothing can beat the player.** You see a careless player survive anything, or a player who stands still win. Usually the threats don't reach the player, or never speed up. Fine in toys, sandboxes, cosy and idle games, where the tension comes from something else: a goal, a timer, a choice.
- **The player can't win.** You see a level that can't be finished, or a goal nobody reached in testing. Usually it is a state the code never expected: an item that can't be collected after a miss, a spawn behind a wall. Play to the end at least once.
- **Progress gets stuck.** You see a step that can't happen any more: a second pickup refused, a door that stays shut, a recipe that can't complete. Usually an order of events the code didn't allow for. Check what happens after each kind of mistake.
- **The first minute is the hardest.** You see newcomers lose before they understand the verb. Usually the game opens at full speed. Arcade games that are meant to bite from the start are the exception, as long as the retry is instant.
- **Unfamiliar rules, no teaching.** You see a player who doesn't know what to do. A card game or a new mechanic needs its rules shown in play, a step at a time. A well-known form (a Frogger, a Breakout) needs less.
- **Same start every time.** You see an identical opening on every run. Usually a fixed seed or spawn table. Fine for puzzles and hand-made levels, where the sameness is the point.

#### Fit and fairness

- **The art and the rules disagree.** You see a hit that didn't touch, a miss that should have hit, pins too wide for the gap between them, lanes off the painted lanes. Usually the collision was sized separately from the picture. Make them agree, or move the code to fit the art.
- **A control does the opposite of what it says.** You see a drag left that throws right, or up that moves down. Usually an inverted sign. Check each control once, in each direction.
- **One press does two things.** You see a press that starts the game and also hops, or a menu tap that also fires. Usually input from one scene leaking into the next.
- **A death the player didn't cause.** You see a spawn on top of the player, a threat with no warning, a hit while invulnerable. Usually spawns that ignore where the player is. Every loss should feel like the player's own mistake.

#### State and flow

- **Restart doesn't reset everything.** You see timers, music, speed-ups or leftover objects carrying into the new run. Usually state kept outside the scene that resets it.
- **Pause doesn't stop everything.** You see a timer still counting, or enemies still moving, under the pause screen.
- **Things pile up.** You see the game slow down over a long run, or objects collecting off-screen. Usually things that spawn with nothing to remove them.
- **Debug left in.** You see a key that skips levels or grants lives in the finished game. Remove it, or keep it behind something no player would press.

#### Sound

- **Silence until the first tap.** Browsers start audio only after the first input. The title can't rely on sound before it.
- **Sounds that stack.** You see the same sound played many times at once, or two music tracks after a restart. Stop the old one before starting the new one.

#### How to use this

Read it before reviewing, then play. When a build does one of these things, ask whether the design meant it. When it did, leave it.
