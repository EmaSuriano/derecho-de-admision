import { test, expect } from '../support/fixtures';
import { word } from '../support/strings';

// Club-specific behaviour that earlier PRs fixed: Unión and Colón are rivals (#12) and a membership pass is
// painted in the colours of the club printed on it, not the colours of the club the player supports (#14).

test.describe('club rivalries', () => {
  test('Unión\'s derby on team select is Colón, the clásico (not the Rosario Central fallback)', async ({ game, lang }) => {
    await game.click(word('start', lang));
    await game.untilScene('teams');
    await game.tapClub('UNIÓN');
    expect(await game.hasPhrase(lang === 'es' ? 'Fecha 8: COLÓN' : 'Day 8 derby: COLÓN')).toBe(true);
    expect(await game.hasText(/cl[aá]sico/i)).toBe(true);
  });

  test('the Boca - River clásico is on team select for both clubs', async ({ game, lang }) => {
    await game.click(word('start', lang));
    await game.untilScene('teams');
    await game.tapClub('RIVER');
    expect(await game.hasPhrase(lang === 'es' ? 'Fecha 8: BOCA' : 'Day 8 derby: BOCA')).toBe(true);
    await game.tapClub('BOCA');
    expect(await game.hasPhrase(lang === 'es' ? 'Fecha 8: RIVER' : 'Day 8 derby: RIVER')).toBe(true);
  });

  test('on day 8 supporting Unión the radio announces the derby against Colón', async ({ game }) => {
    await game.startDay('union', 8);
    // the radio announces the fixture a few seconds into the shift; it scrolls, so watch for it
    let heard = false;
    for (let t = 0; t < 14 && !heard; t += 0.5) {
      await game.advance(0.5);
      heard = (await game.hasText(/COL[ÓO]N/)) && (await game.hasText(/cl[aá]sico/i));
    }
    expect(heard).toBe(true);
  });
});

test.describe('membership passes carry the colours of the club printed on them', () => {
  // Boca is blue and gold, River red and white. On derby day the away fans are all the rival's.
  const hue = (c: { blue: number; red: number }) => (c.blue > c.red * 2 ? 'blue' : c.red > c.blue * 2 ? 'red' : 'mixed');

  test('supporting Boca: a home fan\'s pass is blue, and a River fan at the gate carries a red one', async ({ game }) => {
    await game.startDay('boca', 8);
    await game.fanAtWindow('home', 'valid');
    expect(hue(await game.paperColours('member'))).toBe('blue');
    await game.stampByHand('approve');
    await game.untilFanGone();
    await game.fanAtWindow('rival');
    expect(hue(await game.paperColours('member')), 'the rival\'s pass is River red, not the Boca blue of the club being followed').toBe('red');
  });

  test('supporting River: the colours swap, so the pass follows its holder\'s club, not the player\'s', async ({ game }) => {
    await game.startDay('river', 8);
    await game.fanAtWindow('home', 'valid');
    expect(hue(await game.paperColours('member'))).toBe('red');
    await game.stampByHand('approve');
    await game.untilFanGone();
    await game.fanAtWindow('rival');
    expect(hue(await game.paperColours('member')), 'the rival\'s pass is Boca blue').toBe('blue');
  });
});
