import { test, expect } from '../support/fixtures';
import type { Driver } from '../support/driver';

// The booth perks you can see (game/perkProps.ts): desk props for what you own, by tier, the estampita greyed out the morning after it
// saved you, and the effects when a perk kicks in. Perks are given with the shop's own debug control (`shop-give`) so no test depends
// on what the seeded RNG would roll; the odds are forced with `shop-force`. Props are read off the drawn objects by their picture.

/** Every object on screen whose picture is `re` (strips read `perk-estampita-ready[2]`). */
async function shown(game: Driver, re: RegExp): Promise<{ id: string; image: string; x: number; y: number }[]> {
  return game.page.evaluate(source => {
    const rx = new RegExp(source);
    return (window as any).game.inspect().objects.filter((o: any) => o.visible !== false && typeof o.image === 'string' && rx.test(o.image))
      .map((o: any) => ({ id: o.id, image: o.image, x: o.x, y: o.y }));
  }, re.source);
}
const perk = async (game: Driver): Promise<any> => JSON.parse(await game.cheat('perk-state'));
const shop = async (game: Driver): Promise<any> => JSON.parse(await game.cheat('shop-state'));
/** Advance game time in small steps until the booth's perk state satisfies `done` (the effects last a fraction of a second, so look as soon as they start). */
async function untilPerk(game: Driver, label: string, done: (p: any) => boolean, step = 0.05, within = 8): Promise<any> {
  let p = await perk(game);
  for (let t = 0; !done(p); t += step) {
    if (t >= within) throw new Error(`timed out after ${within} game seconds waiting for: ${label}\nlast: ${JSON.stringify(p)}`);
    await game.advance(step, 4);
    p = await perk(game);
  }
  return p;
}
/** Re-enter the booth for the same day, so what was just given is stood on the desk. */
async function backToBooth(game: Driver): Promise<void> {
  await game.cheat('screen play');
  await game.untilScene('play');
  await game.advance(0.4);
}

test.describe('the perks on the booth', () => {
  test('with no perks bought there is nothing on the desk', async ({ game }) => {
    await game.startDay('boca', 2);
    expect((await perk(game)).booth).toMatchObject({ photo: 0, termo: 0, estampita: 'hidden', collar: false });
    expect(await shown(game, /^perk-/)).toEqual([]);
  });

  test('what you own stands on the booth, and tier II replaces tier I', async ({ game }) => {
    await game.startDay('boca', 2);
    await game.cheat('shop-give termo-mate'); await game.cheat('shop-give foto-mattioli'); await game.cheat('shop-give estampita-gauchito');
    await backToBooth(game);
    expect((await perk(game)).booth).toMatchObject({ photo: 1, termo: 1, estampita: 'ready' });
    expect((await shown(game, /^perk-photo-\d/)).map(o => o.image)).toEqual(['perk-photo-1']);
    expect((await shown(game, /^perk-termo-\d/)).map(o => o.image)).toEqual(['perk-termo-1']);
    expect(await shown(game, /^perk-steam-1/)).toHaveLength(1);
    expect(await shown(game, /^perk-estampita-ready/)).toHaveLength(1);
    // the photo hangs on the right pane's glass, the estampita on the left border (the Artist's spots; sprite centres)
    const photo = (await shown(game, /^perk-photo-1/))[0], card = (await shown(game, /^perk-estampita-ready/))[0];
    expect(photo.x).toBeCloseTo(564, 0); expect(photo.y).toBeCloseTo(262, 0);
    expect(card.x).toBeCloseTo(69, 0); expect(card.y).toBeCloseTo(292, 0);

    await game.cheat('shop-give termo-mate-ii'); await game.cheat('shop-give foto-autografiada');
    await backToBooth(game);
    expect((await perk(game)).booth).toMatchObject({ photo: 2, termo: 2 });
    expect((await shown(game, /^perk-photo-\d/)).map(o => o.image)).toEqual(['perk-photo-2']);
    expect((await shown(game, /^perk-termo-\d/)).map(o => o.image)).toEqual(['perk-termo-2']);
    expect(await shown(game, /^perk-steam-2/)).toHaveLength(1);
  });

  test('the Sello rápido collar sits on both stamps and stays with them', async ({ game }) => {
    await game.startDay('boca', 2);
    expect(await shown(game, /^perk-stamp-fast/)).toEqual([]);
    await game.cheat('give faster-stamp');
    await backToBooth(game);
    const collars = await shown(game, /^perk-stamp-fast/);
    expect(collars).toHaveLength(2);
    const stamps = await shown(game, /^stamp-(approve|deny)/);
    for (const c of collars) expect(stamps.some(s => Math.abs(s.x - c.x) < 1 && Math.abs(s.y - c.y) < 1)).toBe(true);
    // a stamp thump pulses the collar and it settles back to its first frame
    await game.fanAtWindow('home', 'valid');
    await game.stampByHand('approve');
    await game.advance(1);
    expect((await shown(game, /^perk-stamp-fast$/)).length).toBe(2);
  });

  test('the estampita is greyed out the morning after it saved you, then lights again', async ({ game }) => {
    await game.startDay('boca', 4);
    await game.cheat('shop-give estampita-gauchito');
    await backToBooth(game);
    expect((await perk(game)).booth.estampita).toBe('ready');

    await game.cheat('perk-morning-after on');           // it saved you last night: this shift starts with the flame snuffed
    await game.untilScene('play', 45_000, { keepBrief: true });   // stay on the morning briefing, as a player would before pressing Empezar
    await game.advance(1.5);
    expect((await perk(game)).booth.estampita).toBe('ready');   // the morning briefing is up and the booth is frozen: still lit
    await game.cheat('start-shift');                            // the rules are confirmed, and a beat later the flame goes out in front of the player
    await untilPerk(game, 'the flame snuffs out', p => p.booth.estampita === 'snuff');
    await untilPerk(game, 'the card stays greyed out', p => p.booth.estampita === 'spent');
    expect(await shown(game, /^perk-estampita-spent/)).toHaveLength(1);
    expect(await shown(game, /^perk-estampita-ready/)).toHaveLength(0);

    await game.cheat('perk-morning-after off');          // a night it did not save you: lit again
    await game.untilScene('play', 45_000, { keepBrief: true });
    await game.cheat('start-shift');
    await untilPerk(game, 'the flame relights', p => p.booth.estampita === 'ready');
    expect(await shown(game, /^perk-estampita-ready/)).toHaveLength(1);
  });

  test('a night the estampita saves you: the booth greys it only on the NEXT shift, and the charge still allows one block a night', async ({ game }) => {
    await game.startDay('boca', 4);
    await game.cheat('shop-give estampita-gauchito');
    await game.cheat('perk-ledger');                      // a multa and an amenaza land tonight; the estampita cancels the multa
    await game.untilScene('ledger');
    const s = await shop(game);
    expect(s.stats.find((n: any) => n.day === 4).blocked).toEqual(['multa']);
    expect(s.gauchitoUsedTonight).toBe(1);                // one block a night
    const p = await perk(game);
    expect(p.estampita).toMatchObject({ lastSavedNight: 4, gauchitoUsedTonight: 1 });
    // running tonight's roll again does not spend a second charge (the night is rolled once)
    await game.cheat('capo-night');
    expect((await shop(game)).gauchitoUsedTonight).toBeLessThanOrEqual(1);
  });
});

test.describe('the effects when a perk kicks in', () => {
  test('a confession: the photo glints with a halo and a green check, and the denial pays +3', async ({ game }) => {
    await game.startDay('boca', 2);
    await game.cheat('shop-give foto-mattioli');
    await backToBooth(game);
    await game.cheat('shop-force confess');
    await game.fanAtWindow('home', 'expired-id');
    await untilPerk(game, 'the fan confesses', p => p.booth.fx.confess === 1);
    expect(await shown(game, /^fx-photo-halo\b/)).toHaveLength(1);         // the halo plays for 0.4 s: look as it starts
    expect(await shown(game, /^fx-photo-halo-wink/)).toHaveLength(0);
    await game.advance(0.3);
    expect(await shown(game, /^fx-check/)).toHaveLength(1);                // the green check floats up for 0.7 s
    const s = await shop(game);
    expect(s.fan).toMatchObject({ confessed: true, flaw: 'expired-id', bribeShown: false });
    await game.stampByHand('deny');
    await game.untilFanGone();
    expect((await shop(game)).confessedDenials).toBe(1);
    expect((await game.state()).today.correctDenials).toBe(1);
  });

  test('an unconfessing fan leaves the photo quiet', async ({ game }) => {
    await game.startDay('boca', 2);
    await game.cheat('shop-give foto-mattioli');
    await backToBooth(game);
    await game.cheat('shop-force none');
    await game.fanAtWindow('home', 'expired-id');
    await game.advance(1.5);
    expect((await perk(game)).booth.fx).toEqual({ confess: 0, wink: 0 });
    expect(await shown(game, /^fx-/)).toEqual([]);
  });

  test('a muchacho winks at the photo: the cool glint and a gold star, never a check', async ({ game }) => {
    await game.startDay('boca', 3);
    for (let i = 0; i < 8; i++) { if ((await game.cheat('capo-note-close')) === 'no note') { if (i > 0) break; } await game.advance(0.8); }
    await game.cheat('shop-give foto-mattioli');
    await backToBooth(game);
    for (let i = 0; i < 8; i++) { if ((await game.cheat('capo-note-close')) === 'no note') { if (i > 0) break; } await game.advance(0.8); }
    await game.cheat('shop-force wink');
    await game.cheat('capo-muchacho chueco');
    await untilPerk(game, 'the muchacho winks', p => p.booth.fx.wink === 1, 0.05, 30);
    expect((await shop(game)).fan).toMatchObject({ winked: true });
    expect(await shown(game, /^fx-photo-halo-wink/)).toHaveLength(1);
    await game.advance(0.3);
    expect((await perk(game)).booth.fx).toEqual({ confess: 0, wink: 1 });
    expect(await shown(game, /^fx-star/)).toHaveLength(1);
    expect(await shown(game, /^fx-check/)).toHaveLength(0);
  });

  test('the ledger: the estampita card flies onto the cancelled card, a flash goes off, then the stamp thuds in', async ({ game }) => {
    await game.startDay('boca', 4);
    await game.cheat('perk-ledger');
    await game.untilScene('ledger');
    expect(await shown(game, /^fx-estampita-fly/)).toHaveLength(1);        // t 0.4 s: still flying
    await game.advance(0.2);
    expect(await shown(game, /^fx-ledger-flash/)).toHaveLength(1);        // t 0.6 s: the flash is up and the card is gone
    expect(await shown(game, /^fx-estampita-fly/)).toHaveLength(0);
    expect((await game.object('up-save-stamp-1'))?.visible ?? true).toBe(false);   // the stamp has not thudded in yet
    await game.advance(0.5);
    expect(await game.hasText(/Multa|Fine/i)).toBe(true);
    expect((await game.object('up-save-stamp-1'))?.visible).not.toBe(false);
    await game.advance(1.2);                                               // then the night's note comes up, with the card greyed out
    expect((await game.texts()).some(t => /EL GAUCHITO|THE GAUCHITO|GAUCHITO/i.test(t))).toBe(true);
  });
});
