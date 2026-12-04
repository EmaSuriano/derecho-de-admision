import { test, expect } from '../support/fixtures';
import type { Driver } from '../support/driver';

// Desk E, "Boletería de barrio" (game/desk/layout.ts): the booth worker's own rustic desk. No turnstile and no door plaque any more;
// the info slate names the OPPONENT (RIVAL / VS) next to the match day; the three stamp plates are 3-frame strips (normal / pressed /
// disabled) with their labels drawn by the game; every paper stays on the pad.

async function shown(game: Driver, re: RegExp): Promise<{ id: string; image: string; x: number; y: number }[]> {
  return game.page.evaluate(source => {
    const rx = new RegExp(source);
    return (window as any).game.inspect().objects.filter((o: any) => o.visible !== false && typeof o.image === 'string' && rx.test(o.image))
      .map((o: any) => ({ id: o.id, image: o.image, x: o.x, y: o.y }));
  }, re.source);
}
const plate = async (game: Driver, which: 'approve' | 'deny'): Promise<string> => (await shown(game, new RegExp(`^plate-${which}`)))[0].image;

test.describe('desk E: the booth worker\'s desk', () => {
  test('the new desk props stand where the Artist put them, and the turnstile and the door plaque are gone', async ({ game }) => {
    await game.startDay('boca', 2);
    const at = async (re: RegExp) => (await shown(game, re))[0];
    expect(await at(/^desk$/)).toMatchObject({ x: 360, y: 876 });
    for (const key of ['info-slate', 'passes-tab', 'prompt-banner', 'button-tray']) expect(await shown(game, new RegExp(`^${key}$`)), key).toHaveLength(1);
    expect((await at(/^plate-approve/)).x).toBe(114);
    expect((await at(/^plate-wood/)).x).toBe(360);
    expect((await at(/^plate-deny/)).x).toBe(606);
    expect(await shown(game, /turnstile|plaque/i)).toEqual([]);
    expect(await game.hasText(/^PUERTA$/i), 'the first slate cell is the opponent now, not the gate').toBe(false);
  });

  test('the info slate shows the opponent, the match day, the stadium and its city', async ({ game, lang }) => {
    // the slate's own words: the rival label and the opponent's name sit side by side in the first cell
    const rival = async (): Promise<string> => game.page.evaluate(label => {
      const objs = (window as any).game.inspect().objects.filter((o: any) => o.text && o.visible !== false);
      const l = objs.find((o: any) => new RegExp(label).test(o.text.text));
      const v = objs.filter((o: any) => Math.abs(o.y - l.y) < 2 && o.x > l.x && o.x < 330).sort((a: any, b: any) => a.x - b.x)[0];
      return v.text.text;
    }, lang === 'es' ? '^RIVAL$' : '^VS$');
    for (const day of [1, 2]) {
      await game.startDay('boca', day);
      const opp = await rival();
      expect(opp, `day ${day} opponent`).toMatch(/^[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ .'-]{2,}$/);
      expect(opp).not.toMatch(/^(FECHA|MATCH DAY|PUERTA|GATE)$/);
      expect(await game.hasText(lang === 'es' ? /^FECHA$/ : /^MATCH DAY$/), 'day label').toBe(true);
      expect(await game.hasText(new RegExp(`^${day}$`)), 'day number').toBe(true);
      expect(await game.hasText(/BOMBONERA/)).toBe(true);
      expect(await game.hasText(/^CABA$/), 'the stadium\'s city').toBe(true);
    }
  });

  test('the plate labels are the stamps\' own words, drawn by the game', async ({ game, lang }) => {
    await game.startDay('boca', 1);
    for (const re of lang === 'es' ? [/^APROBADO$/, /^RECHAZADO$/, /^REGLAMENTO$/] : [/^APPROVED$/, /^DENIED$/, /^RULEBOOK$/]) expect(await game.hasText(re), String(re)).toBe(true);
  });

  test('the stamp plates go normal -> disabled (nobody to judge) -> pressed (stamp held) -> disabled again once stamped', async ({ game }) => {
    await game.startDay('boca', 1);
    expect(await plate(game, 'approve'), 'nobody at the window').toBe('plate-approve[2]');
    expect(await plate(game, 'deny')).toBe('plate-deny[2]');

    await game.fanAtWindow('home', 'valid');
    expect(await plate(game, 'approve'), 'a fan with papers is waiting').toBe('plate-approve');
    expect(await plate(game, 'deny')).toBe('plate-deny');
    for (const d of await game.docs()) if (!d.onDesk) await game.tap(d.x, d.y);
    await game.advance(0.6);

    // hold the approve stamp: its plate is pressed and the stamp dips 3 px
    const box = (await game.page.locator('canvas').first().boundingBox())!;
    const px = (gx: number, gy: number) => ({ x: box.x + (gx / 720) * box.width, y: box.y + (gy / 1280) * box.height });
    const rest = (await shown(game, /^stamp-approve$/))[0];
    const a = px(110, 1182);
    await game.page.mouse.move(a.x, a.y); await game.advance(0.05);
    await game.page.mouse.down(); await game.advance(0.2);
    expect(await plate(game, 'approve'), 'held').toBe('plate-approve[1]');
    const held = (await shown(game, /^stamp-approve$/))[0];
    expect(held.y - rest.y, 'the stamp dips about 3 px').toBeGreaterThanOrEqual(2);
    expect(held.y - rest.y).toBeLessThanOrEqual(4);
    const away = px(360, 1130);   // drag it off the papers and let go: the stamp goes home (a plain tap would stamp the paper)
    await game.page.mouse.move(away.x, away.y, { steps: 5 }); await game.advance(0.3);
    expect(await plate(game, 'approve'), 'still held while dragged').toBe('plate-approve[1]');
    await game.page.mouse.up(); await game.advance(0.4);
    expect((await game.state()).shift!.stamp, 'nothing was stamped').toBeNull();
    expect(await plate(game, 'approve'), 'let go').toBe('plate-approve');

    await game.stampByHand('approve');
    expect(await plate(game, 'approve'), 'stamped and judged, the window is empty').toBe('plate-approve[2]');
  });

  test('papers dragged anywhere stay on the pad (above the prompt banner, inside the desk)', async ({ game }) => {
    await game.startDay('boca', 1);
    await game.fanAtWindow('home', 'valid');
    for (const d of await game.docs()) if (!d.onDesk) await game.tap(d.x, d.y);
    await game.advance(0.6);
    for (const corner of [{ x: 20, y: 1270 }, { x: 700, y: 1270 }, { x: 700, y: 660 }, { x: 20, y: 660 }]) {
      const d = (await game.docs())[0];
      await game.drag({ x: d.x, y: d.y }, corner);
      const m = (await game.docs()).find(x => x.kind === d.kind)!;
      expect(m.x, `${d.kind} x at ${JSON.stringify(corner)}`).toBeGreaterThan(20);
      expect(m.x).toBeLessThan(700);
      expect(m.y, 'never over the prompt banner').toBeLessThan(1053);
      expect(m.y).toBeGreaterThan(600);
    }
  });

  test('the desk lamp perk stands at the right end of the pad', async ({ game }) => {
    await game.startDay('boca', 2);
    await game.cheat('shop-give desk-lamp');
    await game.cheat('screen play');
    await game.untilScene('play');
    await game.advance(0.4);
    const lamp = await game.object('lamp-1');
    expect(lamp?.visible).toBe(true);
    expect(lamp).toMatchObject({ x: 664, y: 715 });
  });
});
