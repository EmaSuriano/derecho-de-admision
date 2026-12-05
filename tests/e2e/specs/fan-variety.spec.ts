import { test, expect } from '../support/fixtures';

// The smart random for fans (game/fanVariety.ts): no repeated face or name in a run, no same head or name back to
// back, and at most three fans of the same sex in a row. Measured with the `fans-audit` and `fans-dump` debug controls.

const parse = (s: string): Record<string, number> =>
  Object.fromEntries([...s.matchAll(/(\w+) (\d+(?:\.\d+)?)/g)].map(m => [m[1], Number(m[2])]));

test.describe('fan variety (smart random)', () => {
  test('whole simulated runs: no repeated face or name, no back-to-back head, sex streaks capped at 3', async ({ game }) => {
    const smart = await game.cheat('fans-audit 10 20');
    const legacy = await game.cheat('fans-audit 10 20 legacy');
    console.log(`${smart}\n${legacy}`);
    const s = parse(smart);
    expect(s.dupFace, smart).toBe(0);
    expect(s.dupName, smart).toBe(0);
    expect(s.b2bHead, smart).toBe(0);
    expect(s.b2bFirst, smart).toBe(0);
    expect(s.b2bLast, smart).toBe(0);
    expect(s.sexStreaksOver3, smart).toBe(0);
    expect(s.maxSexStreak, smart).toBeLessThanOrEqual(5);   // only a guest-list VIP (sex fixed by the list) can stretch a streak past 3
    expect(s.women, 'roughly balanced').toBeGreaterThan(40);
    expect(s.women).toBeLessThan(60);
  });

  test('a played shift: the fans at the window do not repeat', async ({ game }) => {
    await game.startDay('boca', 2);
    await game.cheat('autopilot on');   // the economy clerk stamps every fan, so the line keeps moving
    await game.until('14 fans through the window', st => st.today.fans >= 14, { within: 400, step: 1 });
    const { stats, fans } = JSON.parse(await game.cheat('fans-dump'));
    expect(fans.length).toBeGreaterThanOrEqual(14);
    expect(stats.dupFace).toBe(0);
    expect(stats.dupName).toBe(0);
    expect(stats.b2bHead).toBe(0);
    expect(stats.sexStreaksOver3).toBe(0);
  });

  test('a fan still matches their own DNI (name, sex and photo)', async ({ game }) => {
    expect(await game.cheat('audit-names 300')).toMatch(/, 0 mismatches/);
  });
});
