import { test, expect } from '../support/fixtures';

// The difficulty ramp (docs/design/rules-and-documents.md, Ema's decisions of 5 Dec 2026): the booth stops giving
// flaws away. These tests drive the shipped rules through debug controls and the real tap path.

const TRAY_SLOTS = [180, 280, 380, 480, 580];

test.describe('hiding the tells', () => {
  test('clean and flawed fans open with the same mix of neutral and nervous hellos, never an excuse', async ({ game }) => {
    const out = await game.cheat('audit-greetings 250');
    console.log(out);
    expect(out).toMatch(/tells 0$/);
    const clean = Number(/clean \d+ nervous ([\d.]+)%/.exec(out)![1]);
    const flawed = Number(/flawed \d+ nervous ([\d.]+)%/.exec(out)![1]);
    expect(Math.abs(clean - flawed), out).toBeLessThan(6);
    expect(clean).toBeGreaterThan(20);
    expect(clean).toBeLessThan(40);
  });

  test('papers land on the tray in a shuffled order, on random places', async ({ game }) => {
    await game.startDay('boca', 3);
    const orders = new Set<string>();
    const places = new Set<string>();
    for (let i = 0; i < 6; i++) {
      await game.fanAtWindow('home', i % 2 ? 'valid' : 'no-ticket');
      const docs = (await game.docs()).sort((a, b) => a.x - b.x);
      for (const d of docs) expect(TRAY_SLOTS, `${d.kind} sits on a tray place`).toContain(Math.round(d.x));
      orders.add(docs.map(d => d.kind).join(','));
      places.add(docs.map(d => Math.round(d.x)).join(','));
      await game.stampByHand(i % 2 ? 'approve' : 'deny');
      await game.untilFanGone();
    }
    expect(orders.size, [...orders].join(' | ')).toBeGreaterThan(1);
    expect(places.size, [...places].join(' | ')).toBeGreaterThan(1);
  });

  test('the stamp lands on the ticket, or on the rejection notice the printer drops for a fan with no ticket, never on the DNI', async ({ game }) => {
    await game.startDay('boca', 2);
    await game.fanAtWindow('home', 'valid');
    const ticket = (await game.docs()).find(d => d.kind === 'ticket')!;
    await game.tap(ticket.x, ticket.y);   // only the ticket goes on the desk; the DNI stays on the tray
    await game.tap(110, 1182);
    const s = await game.until('approve stamp lands', st => st.shift?.stamp === 'approved', { within: 5, step: 0.1 });
    expect(s.shift!.stamp).toBe('approved');
    expect((await game.docs()).map(d => d.kind)).not.toContain('notice');
    await game.tapTray();
    await game.untilFanGone();

    await game.fanAtWindow('home', 'no-ticket');
    expect((await game.docs()).map(d => d.kind)).toEqual(['id']);
    await game.advance(1);
    expect((await game.docs()).map(d => d.kind), 'no notice while the papers are still on the tray').toEqual(['id']);
    const id = (await game.docs())[0];
    await game.tap(id.x, id.y);           // the DNI onto the desk
    await game.tap(610, 1182);            // the deny stamp: nothing to stamp yet, the notice is still coming
    await game.advance(0.8);
    expect((await game.shift()).stamp, 'the stamp never lands on the DNI').toBeNull();
    const notice = (await game.docs()).find(d => d.kind === 'notice');
    expect(notice, 'the printer drops a rejection notice once the papers are on the desk').toBeTruthy();
    expect(Math.round(notice!.x), 'the notice has a fixed place on the tray').toBe(280);
    await game.stampByHand('deny');
    const s2 = await game.untilFanGone();
    expect(s2.today).toMatchObject({ correct: 2, wrong: 0, correctDenials: 1 });

    await game.fanAtWindow('home', 'no-ticket');   // admitting a fan with no ticket on the notice is a wrong admit
    await game.stampByHand('approve');
    const s3 = await game.untilFanGone();
    expect(s3.today).toMatchObject({ correct: 2, wrong: 1 });
  });
});

test.describe('asking for a paper', () => {
  test('from day 5, a rule then the empty tray asks for a paper already handed over', async ({ game }) => {
    await game.startDay('boca', 5);
    await game.fanAtWindow('home', 'valid');
    const at = (await game.cheat('rule-at basic-docs')).split(',').map(Number);
    expect(at).toHaveLength(2);
    await game.tap(at[0], at[1]);
    expect((await game.shift()).selected).toBe('rule:basic-docs');
    await game.tap(160, 612);
    await game.advance(0.4);
    expect(await game.cheat('last-bubble')).toMatch(/Ya te lo di|Está ahí nomás/);
    expect((await game.shift()).selected).toBeNull();
  });

  test('a paper the fan does not have gets the same “no me corresponde” response', async ({ game }) => {
    await game.startDay('boca', 5);
    await game.fanAtWindow('home', 'no-ticket');
    expect(await game.cheat('ask-paper ticket')).toBe('ask ticket: none');
    expect(await game.cheat('last-bubble')).toMatch(/No me corresponde/i);
  });
});
