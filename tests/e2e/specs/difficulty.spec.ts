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

test.describe('conditional and late papers, asking for a paper', () => {
  test('member pass only for NORTE/SUR from day 4, vax card only from age 50 from day 6, late papers by day', async ({ game }) => {
    const out = await game.cheat('audit-papers 800');
    console.log(out);
    expect(out).toMatch(/^papers bad 0 /);
    const day = (n: number) => new RegExp(`d${n} late (\\d+)% \\(flawed (\\d+), on flaw (\\d+)\\) exempt member (\\d+)% vax (\\d+)%`).exec(out)!.slice(1).map(Number);
    const [late1, , , m1, v1] = day(1), [late2] = day(2);
    expect([late1, late2, m1, v1]).toEqual([0, 0, 0, 0]);
    const [late3, flawed3, , m3, v3] = day(3);
    // ~10% of the clean fans, and fewer than half the day-3 fans are clean (rival bans, bribes): about 2-8%
    expect(late3).toBeGreaterThan(1); expect(late3).toBeLessThan(12);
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

test.describe('subtler flaws, edge-valid fans, faint date fields', () => {
  test('decoys stay valid, flaws still break a rule, subtle dates sit 1-3 days off, faint ink is no tell', async ({ game }) => {
    const out = await game.cheat('audit-flaws 300');
    console.log(out);
    expect(out).toMatch(/^flaws bad 0 \|/);
    const row = (d: number): string => out.split(' | ').find(r => r.startsWith(`d${d} `))!;
    const num = (r: string, re: RegExp): number => Number(r.match(re)![1]);
    for (const d of [1, 2]) expect(num(row(d), /decoy (\d+)%/), `no decoys on day ${d}`).toBe(0);
    expect(num(row(3), /decoy (\d+)%/)).toBeGreaterThan(3);
    expect(num(row(8), /decoy (\d+)%/)).toBeGreaterThan(24);
    for (const d of [1, 2, 3, 4, 5]) expect(num(row(d), /faint clean (\d+)%/), `no faint fields on day ${d}`).toBe(0);
    const fc = num(row(8), /faint clean (\d+)%/), ff = num(row(8), /faint clean \d+% flawed (\d+)%/);
    expect(fc).toBeGreaterThan(20);
    expect(Math.abs(fc - ff), 'faint fields as common on clean fans as on flawed ones').toBeLessThan(14);
    expect(num(row(8), /dates near (\d+)%/), 'most late-game date flaws are 1-3 days off').toBeGreaterThan(60);
    expect(num(row(8), /last-fecha (\d+)/), 'tickets for the last fecha from day 7').toBeGreaterThan(0);
    expect(num(row(1), /dates near (\d+)%/), 'day-1 date flaws are plain').toBe(0);
  });

  test('every edge-valid paper is admitted as correct', async ({ game }) => {
    await game.startDay('boca', 6);
    // each kind needs a fan it fits (a member pass for renewal-today, a vaccination card for vax-cutoff): a few tries each
    const kinds = ['expiry-today', 'renewal-today', 'new-gate', 'vax-cutoff', 'age-cutoff'];
    for (const k of kinds) {
      let met = false;
      for (let i = 0; i < 10 && !met; i++) {
        await game.cheat('late-paper none');
        await game.cheat(`decoy ${k}`);
        await game.fanAtWindow('home', 'valid');
        met = ((await game.state()).shift!.fan as any).decoy === k;
        await game.stampByHand('approve');
        await game.untilFanGone();
      }
      expect(met, `met a fan for the ${k} decoy`).toBe(true);
    }
    // an accented name on the DNI only: the same person
    let accent = false;
    for (let i = 0; i < 14 && !accent; i++) {
      await game.cheat('late-paper none');
      await game.cheat('decoy accent');
      await game.fanAtWindow('home', 'valid');
      const fan = (await game.state()).shift!.fan as any;
      if (fan.decoy === 'accent') {
        accent = true;
        const papers = JSON.parse(fan.papers);
        expect(papers.id.name).not.toBe(papers.ticket.name);
        expect(papers.id.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '')).toBe(papers.ticket.name);
      }
      await game.stampByHand('approve');
      await game.untilFanGone();
    }
    expect(accent, 'met a fan with an accentable name in 14 tries').toBe(true);
    const s = await game.state();
    expect(s.today.wrong, 'no edge-valid fan counted as a wrong admit').toBe(0);
  });

  test('a faint date field reads once the player picks it', async ({ game }) => {
    await game.startDay('boca', 6);
    await game.cheat('late-paper none');
    await game.cheat('faint ticket:date');
    await game.fanAtWindow('home', 'valid');
    let fan = (await game.state()).shift!.fan as any;
    expect(fan.faint).toBe('ticket:date');
    expect(fan.squinted).toBe(false);
    for (const d of await game.docs()) if (!d.onDesk) await game.tap(d.x, d.y);
    await game.advance(0.6);
    const at = (await game.cheat('field-at ticket:date')).split(',').map(Number);
    expect(at.length).toBe(2);
    await game.tap(at[0], at[1]);
    fan = (await game.state()).shift!.fan as any;
    expect(fan.squinted, 'picking the faint field makes it read').toBe(true);
  });

  test('subtle forms: a closed gate next to an open one, the nearest-coloured crest, a one-letter name slip', async ({ game }) => {
    await game.startDay('boca', 7);   // gates B, D open: A and C are both next to an open one
    for (const kind of ['gate', 'ticket-crest', 'name']) {
      await game.cheat('late-paper none');
      await game.cheat('subtle on');
      await game.fanAtWindow('home', kind);
      const fan = (await game.state()).shift!.fan as any;
      const p = JSON.parse(fan.papers);
      if (kind === 'gate') expect(['A', 'C']).toContain(p.ticket.gate);
      if (kind === 'ticket-crest') expect(p.ticket.crest).not.toBe('home');
      if (kind === 'name') {
        const names = [p.ticket.name, p.member?.name, p.vax?.name].filter((n: string) => n !== p.id.name);
        expect(names.length).toBe(1);
        const a = names[0] as string, b = p.id.name as string;
        expect(Math.abs(a.length - b.length)).toBeLessThanOrEqual(1);
      }
      await game.stampByHand('deny');
      await game.untilFanGone();
    }
    expect((await game.state()).today.wrong).toBe(0);
  });
});

test.describe('the deny reason, from day 6', () => {
  /** Stamp DENIED by hand and wait for the reason picker. */
  async function denyToPicker(game: any): Promise<void> {
    for (const d of await game.docs()) if (!d.onDesk) await game.tap(d.x, d.y);
    await game.advance(0.6);
    for (const d of await game.docs()) if (!d.onDesk) await game.tap(d.x, d.y);
    await game.tap(610, 1182);
    await game.until('deny stamp lands', (st: any) => st.shift?.stamp === 'denied', { within: 5, step: 0.1 });
    await game.advance(0.3);
  }

  test('the right reason pays the deny bonus and prints on the rejection notice', async ({ game }) => {
    await game.startDay('boca', 6);
    await game.cheat('late-paper none');
    await game.fanAtWindow('home', 'no-ticket');
    await denyToPicker(game);
    await game.click('Faltaba un papel obligatorio');   // the picker's button for basic-docs (es-AR)
    expect((await game.shift() as any).reason).toBe('basic-docs');
    await game.tapTray();
    const s = await game.untilFanGone();
    expect(s.today).toMatchObject({ correct: 1, wrong: 0, correctDenials: 1, citations: 0 });
  });

  test('a wrong reason is a mistake: a citation (a warning first) and no pay or bonus', async ({ game }) => {
    await game.startDay('boca', 6);
    await game.cheat('late-paper none');
    await game.fanAtWindow('home', 'expired-id');
    await denyToPicker(game);
    await game.click('La foto no coincide');
    await game.tapTray();
    const s = await game.untilFanGone();
    expect(s.today).toMatchObject({ correct: 0, wrong: 1, correctDenials: 0, citations: 1, pay: 0 });
  });

  test('before day 6 a deny needs no reason', async ({ game }) => {
    await game.startDay('boca', 5);
    await game.cheat('late-paper none');
    await game.fanAtWindow('home', 'expired-id');
    await game.stampByHand('deny');
    const s = await game.untilFanGone();
    expect(s.today).toMatchObject({ correct: 1, wrong: 0, correctDenials: 1 });
    expect(((await game.state()).shift as any).reason ?? null).toBeNull();
  });
});

test.describe('the day ramp: line speed, warnings and the dock', () => {
  const ramp = async (game: any): Promise<Record<string, string>> => {
    const out = await game.cheat('ramp');
    return Object.fromEntries([...out.matchAll(/(\w+) ([\d.,]+)/g)].map(m => [m[1], m[2]]));
  };

  test('the numbers climb day by day: flaw rate, subtle share, a faster line (the docs table at spawn x1.0)', async ({ game }) => {
    const rows: Record<string, string>[] = [];
    for (const day of [1, 5, 8]) {
      await game.startDay('racing', day);   // a mid-size ground: spawn x1.0
      rows.push(await ramp(game));
    }
    expect(rows.map(r => r.flaw)).toEqual(['0.36', '0.55', '0.66']);
    expect(rows.map(r => r.subtle)).toEqual(['0', '0.6', '0.95']);
    expect(rows.map(r => r.arrive)).toEqual(['7.60', '5.20', '3.40']);
    expect(rows.map(r => r.rush)).toEqual(['2.75', '1.75', '1.00']);
    expect(rows.map(r => r.warnings)).toEqual(['2', '1', '1']);
  });

  test('up to day 4: two free warnings, then a flat 5 for each docked citation', async ({ game }) => {
    await game.startDay('racing', 4);
    for (let i = 0; i < 4; i++) await game.cheat('lose-citation');
    const s = await game.state();
    expect(s.today).toMatchObject({ citations: 4, dock: 10 });
    expect(s.docked).toBe(2);
  });

  test('from day 5: one free warning, then the day\'s docks grow 5, 5, 10, 15 (and dismissal comes at seven docks)', async ({ game }) => {
    await game.startDay('racing', 5);
    await game.cheat('lose-citation');
    let s = await game.state();
    expect(s.today).toMatchObject({ citations: 1, dock: 0 });
    for (const [n, dock] of [[2, 5], [3, 10], [4, 20], [5, 35], [6, 50], [7, 65]] as const) {
      await game.cheat('lose-citation');
      s = await game.state();
      expect(s.today, `citation ${n}`).toMatchObject({ citations: n, dock });
    }
    expect(s.docked).toBe(6);
    expect(s.outcome).toBeNull();
    await game.cheat('lose-citation');
    s = await game.state();
    expect(s.today.dock).toBe(80);   // the last step repeats
    expect(s.docked).toBe(7);
    expect(s.outcome).toBe('dismissed');
  });

  test('the escalating dock starts over the next day', async ({ game }) => {
    await game.startDay('racing', 6);
    for (let i = 0; i < 3; i++) await game.cheat('lose-citation');
    expect((await game.state()).today).toMatchObject({ citations: 3, dock: 10 });
    await game.startDay('racing', 7);
    for (let i = 0; i < 2; i++) await game.cheat('lose-citation');
    expect((await game.state()).today).toMatchObject({ citations: 2, dock: 5 });
  });

  test('the day-5 briefing says one warning and the growing dock', async ({ game, lang }) => {
    await game.cheat('club racing 5');
    await game.untilScene('play', 45_000, { keepBrief: true });
    await game.until('the briefing is up', st => !!st.shift?.briefing, { within: 5 });
    expect(await game.hasPhrase(lang === 'en' ? 'one warning per shift' : 'una sola advertencia por turno')).toBe(true);
  });
});
