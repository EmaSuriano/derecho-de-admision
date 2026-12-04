import { test, expect } from '../support/fixtures';
import { word } from '../support/strings';

// After the gate closes: the ledger tallies the pay, the player picks which bills to pay, and the next day begins.
// Boca is a large ground: rent 28, food 5 per family member (15), heating 8 on day 1.

test.describe('the end-of-day ledger', () => {
  test('the ledger shows the day and tallies the pay earned (right call +5, correct denial +5 more)', async ({ game, lang }) => {
    await game.startDay('boca', 1);
    await game.fanAtWindow('home', 'valid');
    await game.stampByHand('approve');
    await game.untilFanGone();
    await game.fanAtWindow('home', 'expired-id');
    await game.stampByHand('deny');
    await game.untilFanGone();
    await game.closeShift();
    expect(await game.scene()).toBe('ledger');
    expect((await game.texts()).some(t => word('ledgerTitle', lang).test(t))).toBe(true);
    await game.advance(2);   // the coins tick up
    const s = await game.state();
    expect(s.today).toMatchObject({ fans: 2, correct: 2, correctDenials: 1, pay: 10, banked: true });
    // 5 start + 10 pay + 5 for the correct denial
    expect(s.savings).toBe(20);
    expect(s.log).toHaveLength(1);
    expect(s.log[0]).toMatchObject({ day: 1, fans: 2, correct: 2, wrong: 0, correctDenials: 1, income: 15 });
    expect(await game.hasText('10')).toBe(true);
  });

  test('Continue pays the bills that fit and starts the next match day', async ({ game, lang }) => {
    await game.startDay('boca', 1);
    // 5 start + 20 saved by the debug start is not touched: give a known amount instead
    await game.cheat('give-money');   // +100
    await game.closeShift();
    await game.advance(1);
    const before = await game.state();
    expect(before.savings).toBe(105);
    await game.click(word('continue', lang));
    await game.untilScene('play');
    const after = await game.state();
    expect(after.day).toBe(2);
    expect(after.today.pay).toBe(0);
    // day 1 bills: rent 28 + food 15 (5 each) + heating 8 = 51
    expect(after.savings).toBe(105 - 51);
    expect(after.rentMissed).toBe(0);
    expect(Object.values(after.family).every(k => k.strain === 0)).toBe(true);
  });

  test('a bill that cannot be paid hurts the family: no rent for a night, then the landlord knocks', async ({ game, lang }) => {
    await game.startDay('boca', 1);
    await game.closeShift();   // savings 5: nothing can be paid
    await game.advance(1);
    await game.click(word('continue', lang));
    await game.untilScene('play');
    const s = await game.state();
    expect(s.day).toBe(2);
    expect(s.rentMissed).toBe(1);
    expect(s.savings).toBe(5);
    // food was not covered either: everyone is a notch weaker
    expect(Object.values(s.family).every(k => k.strain >= 1)).toBe(true);
  });

  test('three nights without rent is eviction and ends the run (food and heat paid, rent switched off)', async ({ game, lang }) => {
    await game.startDay('boca', 1);
    for (let night = 1; night <= 3; night++) {
      await game.cheat('give-money');
      await game.closeShift();
      await game.advance(1);
      await game.toggleBill('rent');
      await game.click(word('continue', lang));
      if (night < 3) {
        await game.untilScene('play');
        const s = await game.state();
        expect(s.day).toBe(night + 1);
        expect(s.rentMissed).toBe(night);
      }
    }
    await game.untilScene('end');
    expect((await game.state()).outcome).toBe('evicted');
  });

  test('the booth shop (PR #19): Abrir la tienda opens it; an upgrade is bought from its detail panel, once', async ({ game }) => {
    await game.startDay('boca', 1);
    await game.cheat('give-money');
    await game.closeShift();
    await game.click(/Abrir la tienda/i);
    await game.advance(0.5);
    expect(JSON.parse(await game.cheat('shop-state')).shopOpen).toBe(true);
    await game.cheat('shop-detail termo-mate');   // the panel the card's "¿Qué hace?" button opens
    await game.advance(0.5);
    await game.click(/Comprar · 12/);
    await game.advance(0.5);
    const st = JSON.parse(await game.cheat('shop-state'));
    expect(st.owned).toEqual(['termo-mate']);
    expect(st.states['termo-mate']).toBe('owned');
    expect(st.savings).toBe(105 - 12);
    expect(st.states['termo-mate-ii'], 'tier II unlocks on night 3').toBe('locked');
  });
});
