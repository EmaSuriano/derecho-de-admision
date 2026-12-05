import { test, expect } from '../support/fixtures';
import { word } from '../support/strings';

test.describe('progression through the eight match days', () => {
  test('playing each day through the night screen walks from day 1 to the end screen: no cuotas paid is La vi por la tele (free rent, no citations)', async ({ game, lang }) => {
    await game.startDay('boca', 1, { freeNeeds: true });
    for (let day = 1; day <= 8; day++) {
      const s = await game.state();
      expect(s.day).toBe(day);
      expect(s.shift!.bookTab, 'one new rulebook tab each day').toBe(day - 1);
      await game.closeShift();
      expect((await game.state()).log).toHaveLength(day);
      await game.advance(0.5);
      await game.click(word(day === 8 ? 'finish' : 'continue', lang));
      if (day < 8) await game.untilScene('play');
    }
    await game.untilScene('end');
    const s = await game.state();
    expect(s.outcome).toBe('tv');
    expect(s.cuotas).toBe(0);
    expect(await game.hasPhrase(word('endHeadTv', lang))).toBe(true);
    expect((await game.texts()).some(t => word('daysWorked', lang).exec(t)?.[1] === '8')).toBe(true);
  });

  test('losing the job: five docked strikes show the dismissal end screen, and Play again starts a fresh run', async ({ game, lang }) => {
    await game.startDay('boca', 1);
    for (let i = 0; i < 7; i++) await game.cheat('lose-citation');
    await game.untilScene('end');
    expect((await game.state()).outcome).toBe('dismissed');
    expect(await game.hasPhrase(word('endHeadDismissed', lang))).toBe(true);
    await game.click(word('playAgain', lang));
    await game.untilScene('play');
    const s = await game.state();
    expect(s).toMatchObject({ day: 1, savings: 5, docked: 0, totalCitations: 0, outcome: null });
    expect(s.upgrades).toEqual([]);
  });

  test('the end-screen cheat for both trip endings and a loss opens the end screen', async ({ game }) => {
    await game.cheat('end-screen trip');
    await game.untilScene('end');
    await game.cheat('end-screen tv');
    await game.untilScene('end');
    await game.cheat('end-screen lose');
    await game.untilScene('end');
  });

  test('match-day jumps start the day as a player would find it (savings put by, day set)', async ({ game }) => {
    await game.cheat('match-day 5');
    await game.untilScene('play');
    const s = await game.state();
    expect(s.day).toBe(5);
    expect(s.savings).toBe(5 + 4 * 14);
    expect(s.shift!.bookTab).toBe(4);
  });
});
