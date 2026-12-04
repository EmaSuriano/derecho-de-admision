# End-to-end tests

Playwright + WebKit, driving the built game (`dist/`) through `window.game`, its debug controls (`game/debug.ts`) and
`game.inspect()`. See the main README, "End-to-end tests", for how to run them.

```
playwright.config.ts   four projects: iphone-es, iphone-en, desktop-es, desktop-en; serves dist/ via support/serve.mjs
support/driver.ts      Driver: boot, advance(), until(), tap/drag/key, state(), widgets(), docs(), journeys
support/fixtures.ts    `game` fixture: a booted Driver; fails the test on any console error / failed request
support/strings.ts     the few on-screen words the tests rely on, [en, es-AR]
support/pixels.ts      coarse colour counts for the membership-pass check
specs/*.spec.ts        boot, menus, shift, fans, ledger, progression, pause, clubs
```

## Writing a spec

```ts
import { test, expect } from '../support/fixtures';

test('a correct denial pays the bonus', async ({ game }) => {
  await game.startDay('boca', 1);                  // cheat: `club boca 1`, clock stopped
  await game.fanAtWindow('home', 'expired-id');    // cheat: `spawn-fan home expired-id`, wait for the papers
  await game.stampByHand('deny');                  // real taps: papers to the desk, the pad, the tray
  const s = await game.untilFanGone();
  expect(s.today.correctDenials).toBe(1);
});
```

- **No sleeps.** The clock is held after boot: time moves only through `game.advance(seconds)` / `game.until(...)`.
  Wait for state (`until`, `untilScene`), never for a number of milliseconds. The one wall-clock wait is
  `untilScene`, because loading a scene's art is real async work.
- **Taps need frames.** Widgets read the pointer on drawn frames, and the game ignores presses for 0.25 s after a
  scene change; `tap()` and `untilScene()` already allow for both.
- **Choose the fan, don't hope for one.** `spawn-fan <home|rival|vip|press|bribe> [valid|flawed|<flaw kind>]`. Use a
  flaw kind (for example `expired-id`) when the test needs a fan who still brings two papers; `no-ticket` and a few
  others remove a paper. `fanAtWindow` only works while the window is free, so finish each fan first.
- **Prefer state over pixels.** `game.state()` is `game.inspect().state` (see `State` in `driver.ts`; nested arrays
  are summarised as `"[2 items]"`, so read papers with `game.docs()`). Canvas text is available through
  `game.texts()` / `hasText()` / `hasPhrase()`; text painted into a texture (the citation slip, the papers) is not.
- **New mechanics bring their own spec** and, if they need a new debug control, add it to `game/debug.ts` in the
  same PR.
