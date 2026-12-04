import { test, expect } from '../support/fixtures';
import { Driver } from '../support/driver';
import { word } from '../support/strings';

test.describe('boot and title', () => {
  test('boots to the title screen with no console errors', async ({ game, lang }) => {
    expect(await game.scene()).toBe('title');
    expect(await game.hasText(word('titleLine1', lang))).toBe(true);
    expect(await game.hasText(word('titleLine2', lang))).toBe(true);
    await game.findButton(word('start', lang));
    await game.findButton(word('how', lang));
    await game.findButton(word('langButton', lang));
  });

  test('a first launch is in Spanish (es-AR) whatever the browser language is', async ({ page }) => {
    // an English browser, nothing saved yet
    const game = new Driver(page, 'es');
    await game.boot({ savedLang: null });
    expect(await game.hasText(word('titleLine1', 'es'))).toBe(true);
    expect(await game.hasText(word('titleLine2', 'es'))).toBe(true);
    expect(await game.localStorage('lang')).toBeNull();   // nothing is saved just by looking at the title
    expect(game.errors).toEqual([]);
  });

  test('the language button switches the whole title and the choice is remembered', async ({ game, lang }) => {
    const other = lang === 'es' ? 'en' : 'es';
    await game.click(word('langButton', lang));
    expect(await game.scene()).toBe('title');
    expect(await game.hasText(word('titleLine1', other))).toBe(true);
    expect(await game.hasText(word('titleLine2', other))).toBe(true);
    expect(JSON.parse((await game.localStorage('lang'))!)).toBe(other);

    // a reload keeps it: the saved choice wins over the es-AR default
    await game.page.reload();
    await game.page.waitForFunction(() => (window as any).game?.isReady === true && (window as any).game.scenes.current === 'title');
    expect(await game.hasText(word('titleLine1', other))).toBe(true);

    // and the button flips it back
    await game.page.evaluate(() => (window as any).game.clock.hold());
    await game.advance(0.3);
    await game.click(word('langButton', other));
    expect(await game.hasText(word('titleLine1', lang))).toBe(true);
  });

  test('the Mute button silences the game and the choice is remembered after a reload', async ({ game, lang }) => {
    const muted = () => game.page.evaluate(() => (window as any).game.sound.muted as boolean);
    expect(await muted()).toBe(false);
    await game.click(lang === 'es' ? 'Silencio' : 'Mute');
    expect(await muted()).toBe(true);
    expect(JSON.parse((await game.localStorage('muted'))!)).toBe(true);
    await game.page.reload();
    await game.page.waitForFunction(() => (window as any).game?.isReady === true && (window as any).game.scenes.current === 'title');
    expect(await muted()).toBe(true);
  });
});
