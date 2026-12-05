import { test, expect } from '../support/fixtures';

// Each match day brings a new rule tab and new kinds of fan. These tests send a chosen kind of fan to the
// window with `spawn-fan` and check the papers they carry and how the game judges the call.

test.describe('kinds of fan and their papers', () => {
  test('day 3: a home fan also carries a membership pass; day 4 adds the vaccination card', async ({ game }) => {
    await game.startDay('boca', 3);
    await game.fanAtWindow('home', 'valid');
    expect((await game.docs()).map(d => d.kind).sort()).toEqual(['id', 'member', 'ticket']);
    await game.startDay('boca', 4);
    await game.fanAtWindow('home', 'valid');
    // from day 4 the membership pass is only asked of the NORTE and SUR stands
    const section = ((await game.state()).shift!.fan as any).section as string;
    const want = ['NORTE', 'SUR'].includes(section) ? ['id', 'member', 'ticket', 'vax'] : ['id', 'ticket', 'vax'];
    expect((await game.docs()).map(d => d.kind).sort(), section).toEqual(want);
  });

  test('a Vitalicio holder brings the Vitalicio card with a ticket, and the press a press credential instead of a match ticket', async ({ game }) => {
    await game.startDay('boca', 5);
    await game.cheat('late-paper none');
    const vip = await game.fanAtWindow('vip', 'valid');
    expect(vip.fan!.type).toBe('vip');
    expect((await game.docs()).map(d => d.kind).sort()).toEqual(['id', 'ticket', 'vax', 'vip']);
    await game.stampByHand('approve');
    await game.untilFanGone();
    await game.cheat('late-paper none');
    const press = await game.fanAtWindow('press', 'valid');
    expect(press.fan!.type).toBe('press');
    expect((await game.docs()).map(d => d.kind).sort()).toEqual(['id', 'press', 'vax']);
  });

  test('the derby: an away fan of the rival is always barred, so denying is right and approving earns a citation', async ({ game }) => {
    await game.startDay('boca', 8);
    const fan = await game.fanAtWindow('rival');
    expect(fan.fan).toMatchObject({ type: 'rival' });
    expect(fan.fan!.flaw, 'rival fans on derby day always carry the rival-ban flaw').not.toBeNull();
    await game.stampByHand('deny');
    const s = await game.untilFanGone();
    expect(s.today).toMatchObject({ fans: 1, correct: 1, correctDenials: 1, wrong: 0, citations: 0 });

    await game.fanAtWindow('rival');
    await game.stampByHand('approve');
    const s2 = await game.untilFanGone();
    expect(s2.today).toMatchObject({ fans: 2, correct: 1, wrong: 1, citations: 1 });
  });

  test('a bribe slipped under the window can be taken into the drawer for cash', async ({ game }) => {
    await game.startDay('boca', 3);
    await game.fanAtWindow('bribe');
    const note = await game.object('banknote-1');
    expect(note?.visible).toBe(true);
    await game.drag({ x: note!.x, y: note!.y }, { x: 540, y: 820 });
    const s = await game.state();
    expect(s.today.bribes).toBe(15);
  });

  test('a fan is judged on their papers whatever club they support (a valid away fan on day 1 gets in)', async ({ game }) => {
    await game.startDay('river', 1);
    await game.fanAtWindow('rival', 'valid');   // days 1-2: the opponent\'s fans are welcome in the away sector
    await game.stampByHand('approve');
    const s = await game.untilFanGone();
    expect(s.today).toMatchObject({ correct: 1, wrong: 0, citations: 0 });
  });
});
