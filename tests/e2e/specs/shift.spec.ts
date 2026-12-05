import { test, expect } from '../support/fixtures';
import { word } from '../support/strings';

// Match day 1 at the booth: fans, papers, the two stamps, pay and citations. Days 1-2 are the gentle days:
// no rival ban, no membership pass yet. Fans are sent with the game's own `spawn-fan` debug control so no test
// depends on which fan the seeded RNG would have drawn.

test.describe('a shift at the booth', () => {
  test.beforeEach(async ({ game }) => {
    await game.startDay('boca', 1);
  });

  test('the morning: day 1, the gate is open, the line is waiting and the clock is running', async ({ game, lang }) => {
    const s = await game.state();
    expect(s.day).toBe(1);
    expect(s.savings).toBe(5);
    expect(s.today).toMatchObject({ pay: 0, fans: 0, citations: 0, correct: 0, wrong: 0 });
    expect(s.shift).toMatchObject({ phase: 'waiting', queue: 4, bookOpen: false, tutorialStep: -1 });
    expect(await game.hasText(lang === 'es' ? /^FECHA$/ : /^MATCH DAY$/), 'the slate names the match day').toBe(true);   // desk E: the info slate, not a banner
    expect(await game.hasText(/BOMBONERA/)).toBe(true);
  });

  test('the shift clock counts down with game time, and unlimited-time stops it', async ({ game }) => {
    await game.cheat('unlimited-time');   // off again: it was on from startDay
    const before = (await game.shift()).clock;
    await game.advance(10);
    const after = (await game.shift()).clock;
    expect(before - after).toBeGreaterThanOrEqual(9);
    expect(before - after).toBeLessThanOrEqual(11);

    await game.cheat('unlimited-time');
    const frozen = (await game.shift()).clock;
    await game.advance(10);
    expect((await game.shift()).clock).toBe(frozen);
  });

  test('a fan walks up with an ID and a ticket on the tray', async ({ game }) => {
    const sh = await game.fanAtWindow('home', 'valid');
    expect(sh.fan).toMatchObject({ type: 'home', flaw: null });
    expect(sh.fan!.name.length).toBeGreaterThan(3);
    const docs = await game.docs();
    expect(docs.map(d => d.kind).sort()).toEqual(['id', 'ticket']);   // a member pass comes in on day 3, vaccination on day 4
    expect(docs.every(d => !d.onDesk)).toBe(true);
    expect(sh.queue).toBe(3);   // one fan left the line to come to the window
  });

  test('approving a fan with valid papers pays and the fan leaves (real taps: papers to the desk, stamp, tray)', async ({ game }) => {
    await game.fanAtWindow('home', 'valid');
    await game.stampByHand('approve');
    const s = await game.untilFanGone();
    expect(s.today).toMatchObject({ fans: 1, correct: 1, wrong: 0, correctDenials: 0, pay: 5, citations: 0 });
    expect(s.docked).toBe(0);
  });

  test('denying a fan with a flawed paper pays the pay and the correct-denial bonus', async ({ game }) => {
    const sh = await game.fanAtWindow('home', 'expired-id');
    expect(sh.fan!.flaw).not.toBeNull();
    await game.stampByHand('deny');
    const s = await game.untilFanGone();
    expect(s.today).toMatchObject({ fans: 1, correct: 1, wrong: 0, correctDenials: 1, pay: 5, citations: 0 });
  });

  test('approving a flawed fan is a wrong call: the first citations only warn', async ({ game, lang }) => {
    const sh = await game.fanAtWindow('home', 'expired-id');
    const flaw = sh.fan!.flaw;
    expect(flaw).not.toBeNull();
    await game.stampByHand('approve');
    const s = await game.untilFanGone();
    expect(s.today).toMatchObject({ fans: 1, correct: 0, wrong: 1, pay: 0, citations: 1, dock: 0 });
    expect(s.today.missed).toHaveLength(1);
    expect(s.today.missed[0]).toMatch(word('slipMissed', lang));
    expect(s.docked).toBe(0);
    expect((await game.object('citation-1'))?.visible).toBe(true);   // the citation slip is on the desk
  });

  test('denying a fan with valid papers is a wrong call too', async ({ game, lang }) => {
    await game.fanAtWindow('home', 'valid');
    await game.stampByHand('deny');
    const s = await game.untilFanGone();
    expect(s.today).toMatchObject({ fans: 1, correct: 0, wrong: 1, pay: 0, citations: 1 });
    expect(s.today.missed).toEqual([word('slipWrongDeny', lang)]);
  });

  test('a stamp cannot land until the paper is on the desk, and a fan cannot leave unstamped', async ({ game }) => {
    await game.fanAtWindow('home', 'valid');
    // tap the tray without stamping: nothing is judged
    await game.tapTray();   // an empty place on the pass tray (desk E)
    await game.advance(1);
    let s = await game.state();
    expect(s.shift!.stamp).toBeNull();
    expect(s.shift!.phase).toBe('inspect');
    expect(s.today.fans).toBe(0);
    // the approve pad on its own does not stamp a paper that is still on the tray
    await game.tap(110, 1182);   // the approve stamp on its plate
    await game.advance(1);
    s = await game.state();
    expect(s.shift!.stamp).toBeNull();
  });

  test('citations: two warnings, then every one docks wages, and five docked strikes dismiss you', async ({ game }) => {
    await game.cheat('lose-citation');
    await game.cheat('lose-citation');
    let s = await game.state();
    expect(s.today).toMatchObject({ citations: 2, dock: 0 });
    expect(s.docked).toBe(0);
    await game.cheat('lose-citation');
    s = await game.state();
    expect(s.today).toMatchObject({ citations: 3, dock: 5 });
    expect(s.docked).toBe(1);
    for (let i = 0; i < 4; i++) await game.cheat('lose-citation');
    s = await game.state();
    expect(s.docked).toBe(5);
    expect(s.outcome).toBe('dismissed');
    expect(s.shift!.phase).toBe('closed');
    await game.untilScene('end');
  });

  test('fans reach the window by themselves as the line moves up', async ({ game }) => {
    const start = await game.shift();
    expect(start.fan).toBeNull();
    const s = await game.until('the first fan arrives', st => st.shift?.phase === 'inspect', { within: 10 });
    expect(s.shift!.fan!.name.length).toBeGreaterThan(3);
    expect(s.shift!.queue).toBeLessThan(start.queue);
  });

  test('the Faster Stamp upgrade sends the fan off as soon as the stamp lands', async ({ game }) => {
    await game.cheat('give faster-stamp');
    await game.untilScene('play');
    await game.cheat('unlimited-time');
    await game.cheat('unlimited-time');   // the scene restarted with the clock as it was: make sure it is stopped
    expect((await game.state()).upgrades).toEqual(['faster-stamp']);
    await game.fanAtWindow('home', 'valid');
    for (const d of await game.docs()) await game.tap(d.x, d.y);
    await game.cheat('stamp approve');
    const s = await game.until('judged without sliding the papers back', st => st.today.fans === 1, { within: 5, step: 0.1 });
    expect(s.today).toMatchObject({ correct: 1, pay: 5 });
  });

  test('the rulebook opens and closes from the book on the desk', async ({ game }) => {
    await game.fanAtWindow('home', 'valid');
    expect((await game.shift()).bookOpen).toBe(false);
    await game.tap(360, 1190);   // the closed book (game/desk/layout.ts BOOK_POS)
    expect((await game.shift()).bookOpen).toBe(true);
    await game.tap(360, 1190);
    expect((await game.shift()).bookOpen).toBe(false);
  });
});

test.describe('the shift clock and the rush', () => {
  test('the Kickoff Rush starts in the last seconds of a day with a rush, and the line grows', async ({ game }) => {
    await game.startDay('boca', 3, { unlimitedTime: false });
    const before = await game.shift();
    expect(before.rush).toBe(false);
    await game.until('the rush starts', s => s.shift?.rush === true, { within: 110, step: 5 });
    const after = await game.shift();
    expect(after.clock).toBeLessThanOrEqual(30);
    expect(after.queue).toBeGreaterThanOrEqual(3);
  });
});
