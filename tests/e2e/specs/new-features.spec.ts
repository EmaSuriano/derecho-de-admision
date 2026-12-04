import { test, expect } from '../support/fixtures';

// Features merged to main after the suite was first written (PRs #16-#23). Each test names its PR.

test.describe('features merged since the first suite', () => {
  test('PR #23: every match day opens on the rules briefing, and the clock waits for Empezar', async ({ game }) => {
    await game.cheat('club boca 2');
    await game.untilScene('play', 45_000, { keepBrief: true });
    let s = await game.until('the briefing is up', st => !!st.shift?.briefing, { within: 5 });
    const clock = s.shift!.clock;
    await game.advance(5);
    s = await game.state();
    expect(s.shift!.briefing).toBe(true);
    expect(s.shift!.started).toBe(false);
    expect(s.shift!.clock, 'the clock is frozen during the briefing').toBe(clock);
    await game.click('Empezar');
    s = await game.until('the shift has started', st => !!st.shift?.started && !st.shift.briefing, { within: 3 });
    await game.advance(3);
    expect((await game.state()).shift!.clock).toBeLessThan(clock);
  });

  test('PR #22: a paper can be dragged anywhere on the table, and stays on screen', async ({ game }) => {
    await game.startDay('boca', 1);
    await game.fanAtWindow('home', 'valid');
    for (const d of await game.docs()) if (!d.onDesk) await game.tap(d.x, d.y);
    await game.advance(0.5);
    const d = (await game.docs())[0];
    await game.drag({ x: d.x, y: d.y }, { x: 40, y: 1000 });   // the far left edge of the pad (desk E has no turnstile strip)
    let moved = (await game.docs()).find(x => x.kind === d.kind)!;
    expect(moved.x, "all the way to the pad's left edge").toBeLessThan(200);
    await game.drag({ x: moved.x, y: moved.y }, { x: 360, y: 1279 });   // off the bottom: clamped to the pad, above the prompt banner
    moved = (await game.docs()).find(x => x.kind === d.kind)!;
    expect(moved.y, 'a paper never covers the prompt banner (y 1053)').toBeLessThan(1050);
    expect(moved.onDesk).toBe(true);
  });

  test('PR #18: from day 3 El Turco asks for his muchachos; denying one pays the bonus and shifts the meters', async ({ game }) => {
    await game.cheat('club boca 3');
    await game.untilScene('play', 45_000, { keepBrief: true });
    await game.startShift();   // reads El Turco's note away too
    const s0 = await game.state() as any;
    expect(s0.capo.plan.length, 'today\'s request names 1-3 muchachos').toBeGreaterThan(0);
    const m = s0.capo.plan[0];
    await game.cheat(`capo-muchacho ${m}`);
    await game.until('the muchacho at the window', st => st.shift?.phase === 'inspect' && !!st.shift.fan, { within: 20 });
    await game.advance(0.8);
    await game.dismissNotes();
    await game.stampByHand('deny');
    const s1 = await game.untilFanGone() as any;
    expect(s1.today.correctDenials).toBe(1);
    expect(s1.capo.respeto).toBe(s0.capo.respeto - 1);
    expect(s1.capo.confianza).toBe(s0.capo.confianza + 1);
  });

  test('PR #17: Colón and Ferro are pickable on team select', async ({ game }) => {
    await game.click('Empezar');
    await game.untilScene('teams');
    for (const name of ['COLÓN', 'FERRO']) {
      await game.tapClub(name);
      await game.advance(0.3);
      expect(await game.hasText(name)).toBe(true);
    }
    await game.click('Confirmar');
    await game.untilScene('play');
  });

  test('PR #16: fans come in both sexes with matching faces and DNI (audits clean)', async ({ game }) => {
    const names = await game.cheat('audit-names 200');
    const parts = await game.cheat('audit-parts 200');
    expect(names).toMatch(/, 0 mismatches/);
    expect(parts).toMatch(/\(100 women, 100 men\).*, 0 violations/);
  });

  test('PR #21: the booth HUD shows the match date, and it moves on with the next match day', async ({ game }) => {
    await game.startDay('boca', 1, { freeNeeds: true });
    const date = /^\d{1,2} de [a-záéíóú]+ de \d{4}$/;
    const first = (await game.texts()).find(t => date.test(t));
    expect(first, 'a "12 de marzo de 2026"-style date on the HUD').toBeTruthy();
    await game.closeShift();
    await game.click('Seguir');
    await game.untilScene('play');
    const next = (await game.texts()).find(t => date.test(t));
    expect(next).toBeTruthy();
    expect(next).not.toBe(first);
  });
});
