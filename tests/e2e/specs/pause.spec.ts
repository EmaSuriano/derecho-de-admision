import { test, expect } from '../support/fixtures';
import { word } from '../support/strings';

// The pause menu over the booth: Resume, Mute, language, Main menu (with a confirm) and Restart Run.

test.describe('the pause menu', () => {
  test.beforeEach(async ({ game }) => {
    await game.startDay('boca', 1);
  });

  test('Escape opens the menu over the booth and Escape closes it again', async ({ game, lang }) => {
    expect(await game.stack()).toEqual(['play']);
    await game.key('Escape');
    expect(await game.stack()).toEqual(['play', 'pause']);
    expect(await game.hasText(word('pauseTitle', lang))).toBe(true);
    await game.key('Escape');
    expect(await game.stack()).toEqual(['play']);
  });

  test('the shift clock is frozen while paused', async ({ game }) => {
    await game.cheat('unlimited-time');   // clock running for real
    await game.advance(3);
    await game.key('Escape');
    const frozen = (await game.shift()).clock;
    await game.advance(10);
    expect((await game.shift()).clock).toBe(frozen);
    await game.key('Escape');
    await game.advance(3);
    expect((await game.shift()).clock).toBeLessThan(frozen);
  });

  test('the pause button on the HUD opens it and Resume closes it', async ({ game, lang }) => {
    const hud = (await game.widgets()).filter(w => w.kind === 'button' && w.y < 100).sort((a, b) => b.x - a.x);
    await game.tap(hud[0].x, hud[0].y);   // the round pause button is the right-most one on the HUD (mute is next to it)
    expect(await game.stack()).toEqual(['play', 'pause']);
    await game.advance(0.8);   // the window slides in
    await game.click(word('resume', lang));
    expect(await game.stack()).toEqual(['play']);
  });

  test('the language button in the menu switches the game and keeps the menu open', async ({ game, lang }) => {
    const other = lang === 'es' ? 'en' : 'es';
    await game.openPause();
    await game.click(word('langButton', lang));
    await game.advance(1);   // the menu closes and opens again in the new language
    expect(await game.stack()).toEqual(['play', 'pause']);
    expect(await game.hasText(word('pauseTitle', other))).toBe(true);
    expect(JSON.parse((await game.localStorage('lang'))!)).toBe(other);
  });

  test('Main menu asks for confirmation; Cancel keeps the run, Leave goes back to the title and loses it', async ({ game, lang }) => {
    await game.openPause();
    await game.click(word('mainMenu', lang));
    expect(await game.hasText(word('leaveTitle', lang))).toBe(true);
    await game.click(word('cancel', lang));
    expect(await game.hasText(word('pauseTitle', lang))).toBe(true);
    expect(await game.stack()).toEqual(['play', 'pause']);

    await game.click(word('mainMenu', lang));
    await game.click(word('leave', lang));
    await game.untilScene('title');
    expect(await game.stack()).toEqual(['title']);
  });

  test('Restart Run starts again from day 1 with the starting savings', async ({ game, lang }) => {
    await game.cheat('give-money');
    await game.cheat('lose-citation');
    expect((await game.state()).savings).toBe(105);
    await game.openPause();
    await game.click(word('restart', lang));
    await game.untilScene('play');
    expect(await game.stack()).toEqual(['play']);
    const s = await game.state();
    expect(s).toMatchObject({ day: 1, savings: 5, totalCitations: 0 });
    expect(s.today.citations).toBe(0);
  });
});
