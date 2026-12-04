import { test as base, expect } from '@playwright/test';
import { Driver } from './driver';
import type { Lang } from './strings';

/** `game` is a booted Driver on the title screen; any console error, page error or failed request fails the test. */
export const test = base.extend<{ lang: Lang; game: Driver }>({
  lang: ['es', { option: true }],
  game: async ({ page, lang }, use) => {
    const game = new Driver(page, lang);
    await game.boot();
    await use(game);
    expect(game.errors, 'console errors, page errors and failed requests').toEqual([]);
  },
});
export { expect };
