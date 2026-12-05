import { test, expect } from '../support/fixtures';
import { word } from '../support/strings';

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

test.describe('conditional and late papers, asking for a paper', () => {
  test('member pass only for NORTE/SUR from day 4, vax card only from age 50 from day 6, late papers by day', async ({ game }) => {
    const out = await game.cheat('audit-papers 300');
    console.log(out);
    expect(out).toMatch(/^papers bad 0 /);
    const day = (n: number) => new RegExp(`d${n} late (\\d+)% \\(flawed (\\d+), on flaw (\\d+)\\) exempt member (\\d+)% vax (\\d+)%`).exec(out)!.slice(1).map(Number);
    const [late1, , , m1, v1] = day(1), [late2] = day(2);
    expect([late1, late2, m1, v1]).toEqual([0, 0, 0, 0]);
    const [late3, flawed3, , m3, v3] = day(3);
    expect(late3).toBeGreaterThan(4); expect(late3).toBeLessThan(18);
    expect(flawed3, 'day 3 late papers come from clean fans only').toBe(0);
    expect([m3, v3]).toEqual([0, 0]);
    const [, , , m4, v4] = day(4);
    expect(m4, 'about half the general fans sit in ESTE/OESTE').toBeGreaterThan(20);
    expect(v4).toBe(0);
    const [, , , , v6] = day(6);
    expect(v6, 'most fans are under 50').toBeGreaterThan(40);
    const [late7] = day(7);
    expect(late7).toBeGreaterThan(18);   // and from day 7 a flawed fan's late paper is the flawed one (counted in bad)
  });

  test('a late paper turns up on its own after a few seconds', async ({ game }) => {
    await game.startDay('boca', 4);
    await game.cheat('late-paper ticket');
    const s = await game.fanAtWindow('home', 'valid');
    const fan = (await game.state()).shift!.fan as unknown as { docList: string; late: string };
    expect(fan.late).toBe('ticket');
    expect((await game.docs()).map(d => d.kind)).not.toContain('ticket');
    expect((await game.docs()).length).toBe(fan.docList.split(',').length - 1);
    await game.advance(4.2);   // three seconds of rummaging, and up to one more
    expect((await game.docs()).map(d => d.kind)).toContain('ticket');
    expect(s.phase).toBe('inspect');
    await game.stampByHand('approve');
    const after = await game.untilFanGone();
    expect(after.today).toMatchObject({ correct: 1, wrong: 0 });
  });

  test('a fan with no ticket gets the rejection notice only after a late paper has turned up and gone on the desk', async ({ game }) => {
    await game.startDay('boca', 4);
    await game.cheat('late-paper vax');
    await game.fanAtWindow('home', 'no-ticket');
    expect(((await game.state()).shift!.fan as any).late).toBe('vax');
    for (const d of await game.docs()) if (!d.onDesk) await game.tap(d.x, d.y);   // what was handed goes on the desk
    await game.advance(1);
    expect((await game.docs()).map(d => d.kind), 'no notice while a paper is still in the pocket').not.toContain('notice');
    await game.advance(3.6);
    const vax = (await game.docs()).find(d => d.kind === 'vax');
    expect(vax, 'the late paper turned up').toBeTruthy();
    expect((await game.docs()).map(d => d.kind), 'no notice while the late paper sits on the tray').not.toContain('notice');
    await game.tap(vax!.x, vax!.y);
    await game.advance(0.8);
    const notice = (await game.docs()).find(d => d.kind === 'notice');
    expect(notice, 'the notice prints once everything is on the desk').toBeTruthy();
    expect(Math.round(notice!.x)).toBe(280);
    await game.stampByHand('deny');
    const s = await game.untilFanGone();
    expect(s.today).toMatchObject({ correct: 1, wrong: 0 });
  });

  test('from day 5 a rule then the empty tray asks for the paper: a late one comes at once', async ({ game }) => {
    await game.startDay('boca', 5);
    await game.cheat('late-paper ticket');
    await game.fanAtWindow('home', 'valid');
    for (const d of await game.docs()) if (!d.onDesk) await game.tap(d.x, d.y);   // every paper onto the desk: the tray is empty
    const at = (await game.cheat('rule-at basic-docs')).split(',').map(Number);
    expect(at.length).toBe(2);
    await game.tap(at[0], at[1]);   // the rule in the book
    expect((await game.shift() as any).selected).toBe('rule:basic-docs');
    await game.tap(160, 612);       // the empty pass tray, left of the open book
    await game.advance(0.4);
    const sh = await game.shift() as any;
    expect((await game.docs()).map(d => d.kind)).toContain('ticket');
    expect(sh.lateLeft).toBe(0);
    expect(sh.selected).toBeNull();
  });

  test('"no me corresponde" for an exempt fan and for a fan missing a required paper alike', async ({ game }) => {
    await game.startDay('boca', 6);
    // a young fan: today's rule does not ask them for the vaccination card
    let exempt = false;
    for (let i = 0; i < 12 && !exempt; i++) {
      await game.cheat('late-paper none');
      await game.fanAtWindow('home', 'valid');
      const fan = (await game.state()).shift!.fan as any;
      if (String(fan.exempt).includes('vax')) {
        exempt = true;
        expect(await game.cheat('ask-paper vax')).toBe('ask vax: none');
        const line = await game.cheat('last-bubble');
        expect(line).toMatch(/\|fits\|/);
      }
      await game.stampByHand('approve');
      await game.untilFanGone();
    }
    expect(exempt, 'met a fan under 50 in 12 tries').toBe(true);
    // a fan 50 or older who should carry it and does not
    await game.cheat('late-paper none');
    await game.fanAtWindow('home', 'no-vax');
    expect(await game.cheat('ask-paper vax')).toBe('ask vax: none');
    expect(await game.cheat('ask-paper id')).toBe('ask id: given');
    await game.stampByHand('deny');
    const s = await game.untilFanGone();
    expect(s.today.wrong).toBe(0);
  });

  test('before day 5 the empty tray does not ask', async ({ game }) => {
    await game.startDay('boca', 4);
    await game.cheat('late-paper ticket');
    await game.fanAtWindow('home', 'valid');
    expect(await game.cheat('ask-paper ticket')).toBe('ask ticket: cannot ask');
  });
});

test.describe('the Vitalicio pass', () => {
  type Vip = { name: string; number: string; typo: boolean };
  type Listed = { name: string; number: string };
  const fanVip = async (game: any): Promise<{ fan: any; list: Listed[] }> => {
    const s: any = await game.state();
    const fan = { ...s.shift.fan, vip: JSON.parse(s.shift.fan.vip) };   // the card comes as JSON: inspect() caps the nesting depth
    return { fan, list: s.vitalicio };
  };

  test('a valid holder: on the run\'s list with the same number, a ticket and an ID; no membership pass even in NORTE/SUR', async ({ game }) => {
    await game.startDay('racing', 5);
    for (let i = 0; i < 4; i++) {
      await game.cheat('late-paper none');
      await game.fanAtWindow('vip', 'valid');
      const { fan, list } = await fanVip(game);
      const vip: Vip = fan.vip;
      expect(list.length).toBe(4);
      expect(list).toContainEqual({ name: vip.name, number: vip.number });
      expect(vip.typo).toBe(false);
      expect(fan.docList.split(',')).toContain('ticket');   // docList: the flat form (inspect() caps the nesting depth)
      expect(fan.docList.split(',')).not.toContain('member');   // the Vitalicio card counts as the membership pass, NORTE and SUR too
      await game.stampByHand('approve');
      const s = await game.untilFanGone();
      expect(s.today, `holder ${i} (${fan.section})`).toMatchObject({ correct: i + 1, wrong: 0, citations: 0 });
    }
  });

  test('the list persists through the run and grows by 1-2 names a match day', async ({ game, lang }) => {
    await game.startDay('racing', 5, { freeNeeds: true });
    const day5: Listed[] = ((await game.state()) as any).vitalicio;
    expect(day5).toHaveLength(4);
    await game.closeShift();
    await game.advance(0.5);
    await game.click(word('continue', lang));
    await game.untilScene('play');
    const day6: Listed[] = ((await game.state()) as any).vitalicio;
    expect(day6.length).toBeGreaterThanOrEqual(5);
    expect(day6.length).toBeLessThanOrEqual(6);
    expect(day6.slice(0, 4)).toEqual(day5);
  });

  test('a fake early on: the name is not on the list; denying it is right', async ({ game }) => {
    await game.startDay('racing', 5);
    await game.cheat('late-paper none');
    await game.fanAtWindow('vip', 'unlisted');
    const { fan, list } = await fanVip(game);
    expect(fan.flaw).toBe('unlisted');
    expect(list.map(v => v.name)).not.toContain(fan.vip.name);
    await game.stampByHand('deny');
    const s = await game.untilFanGone();
    expect(s.today).toMatchObject({ correct: 1, correctDenials: 1, wrong: 0 });
  });

  test('from day 7: a listed name with the wrong number, or the word misspelt', async ({ game }) => {
    await game.startDay('racing', 7);
    await game.cheat('late-paper none');
    await game.fanAtWindow('vip', 'vip-number');
    let { fan, list } = await fanVip(game);
    expect(fan.flaw).toBe('vip-number');
    const listed = list.find(v => v.name === fan.vip.name);
    expect(listed, 'the name is on the list').toBeTruthy();
    expect(fan.vip.number).not.toBe(listed!.number);
    await game.stampByHand('approve');
    let s = await game.untilFanGone();
    expect(s.today).toMatchObject({ wrong: 1, citations: 1 });
    await game.cheat('late-paper none');
    await game.fanAtWindow('vip', 'vip-word');
    ({ fan, list } = await fanVip(game));
    expect(fan.flaw).toBe('vip-word');
    expect(fan.vip.typo).toBe(true);
    expect(list).toContainEqual({ name: fan.vip.name, number: fan.vip.number });
    await game.stampByHand('deny');
    s = await game.untilFanGone();
    expect(s.today).toMatchObject({ correct: 1, correctDenials: 1 });
  });

  test('before day 7 no fake carries a listed name', async ({ game }) => {
    await game.startDay('racing', 6);
    for (let i = 0; i < 6; i++) {
      await game.cheat('late-paper none');
      await game.fanAtWindow('vip', 'flawed');
      const { fan, list } = await fanVip(game);
      if (fan.flaw === 'unlisted') expect(list.map(v => v.name)).not.toContain(fan.vip.name);
      expect(['vip-number', 'vip-word']).not.toContain(fan.flaw);
      expect(fan.vip.typo).toBe(false);
      await game.stampByHand('deny');
      await game.untilFanGone();
    }
  });
});
