import { test, expect } from '../support/fixtures';
import { word } from '../support/strings';

test.describe('title -> team select -> booth', () => {
  test('Start opens team select and Back returns to the title', async ({ game, lang }) => {
    await game.click(word('start', lang));
    await game.untilScene('teams');
    expect(await game.hasText(word('teamsTitle', lang))).toBe(true);
    await game.findButton(word('confirm', lang));
    // the back arrow is the only button without a label besides the club crests
    const back = (await game.widgets()).filter(w => w.kind === 'button' && w.x < 100 && w.y < 100)[0];
    expect(back).toBeTruthy();
    await game.tap(back.x, back.y);
    await game.untilScene('title');
  });

  test('How to Play also goes through team select', async ({ game, lang }) => {
    await game.click(word('how', lang));
    await game.untilScene('teams');
  });

  test('team select lists the pickable clubs and shows the stadium and derby of the highlighted one', async ({ game, lang }) => {
    await game.click(word('start', lang));
    await game.untilScene('teams');
    const crests = (await game.widgets()).filter(w => w.kind === 'button' && Math.round(w.w) === 156 && Math.round(w.h) === 92);
    expect(crests.length).toBeGreaterThanOrEqual(8);
    // Boca is offered first on a fresh install: its stadium and its clásico with River are on the panel
    expect(await game.hasText('BOCA')).toBe(true);
    expect(await game.hasText(/Bombonera/i)).toBe(true);
    expect(await game.hasText(/RIVER/)).toBe(true);
  });

  test('picking a club and confirming starts a run at that club\'s ground', async ({ game, lang }) => {
    await game.click(word('start', lang));
    await game.untilScene('teams');
    await game.tapClub('RIVER');
    expect(await game.scene()).toBe('teams');   // one tap only highlights
    expect(await game.hasText(/Monumental/i)).toBe(true);
    expect(await game.hasText(/Fecha 8: BOCA|Day 8 derby: BOCA/)).toBe(true);
    await game.click(word('confirm', lang));
    await game.untilScene('play');
    const s = await game.state();
    expect(s.day).toBe(1);
    expect(s.savings).toBe(5);
    expect(s.shift?.phase).toBe('waiting');
    expect(await game.hasText(/MONUMENTAL/)).toBe(true);   // the gate is River's ground
    expect(JSON.parse((await game.localStorage('club'))!)).toBe('river');   // remembered for the next launch
  });

  test('tapping the highlighted club a second time confirms it', async ({ game, lang }) => {
    await game.click(word('start', lang));
    await game.untilScene('teams');
    await game.tapClub('RACING');
    expect(await game.scene()).toBe('teams');
    await game.tapClub('RACING');
    await game.untilScene('play');
    expect(JSON.parse((await game.localStorage('club'))!)).toBe('racing');
  });

  test('a first-ever shift is the guided one; later runs are not', async ({ page, lang }) => {
    const { Driver } = await import('../support/driver');
    const first = new Driver(page, lang);
    await first.boot({ seenTutorial: false });
    await first.click(word('start', lang));
    await first.untilScene('teams');
    await first.click(word('confirm', lang));
    await first.untilScene('play');
    const s = await first.state();
    expect(s.tutorial).toBe(true);
    expect(s.shift?.tutorialStep).toBe(0);
    expect(first.errors).toEqual([]);
  });

  test('Start with the tutorial already seen goes straight to a normal shift', async ({ game, lang }) => {
    await game.click(word('start', lang));
    await game.untilScene('teams');
    await game.click(word('confirm', lang));
    await game.untilScene('play');
    const s = await game.state();
    expect(s.tutorial).toBe(false);
    expect(s.shift?.tutorialStep).toBe(-1);
  });
});
