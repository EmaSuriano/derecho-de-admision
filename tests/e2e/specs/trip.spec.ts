import { test, expect } from '../support/fixtures';
import { word } from '../support/strings';

// The Libertadores trip and the nightly front page (final-run-design.md v2): 5 cuotas of 70 on the night screen, at most
// one a night; from night 5 the card warns when the trip is out of reach; after night 8 "Estuve ahí" or "La vi por la tele".
// Boca is a large ground: rent 28.

type TapaState = { tapa: { id: string; night: number; cuotasAfter: number; rentWarning: boolean } | null; status: string; open: boolean; share: string | null; cuotas: number };
const tapa = async (game: { cheat(c: string): Promise<string> }): Promise<TapaState> => JSON.parse(await game.cheat('tapa-state'));

test.describe('the Libertadores trip', () => {
  test('night 1 is the natural skip: after rent there is not enough for a cuota, and the front page runs', async ({ game, lang }) => {
    await game.startDay('boca', 1);
    await game.cheat('trip-night 1 60 0');
    await game.untilScene('ledger');
    await game.advance(1);
    const st = await tapa(game);
    expect(st.tapa?.night).toBe(1);
    expect(st.tapa?.cuotasAfter, '60 - 28 rent leaves 32: no cuota tonight').toBe(0);
    expect(await game.hasPhrase(word('shareTapa', lang))).toBe(true);
    await game.click(word('continue', lang));
    await game.untilScene('play');
    const s = await game.state();
    expect(s).toMatchObject({ day: 2, cuotas: 0, savings: 60 - 28 });
  });

  test('one cuota a night: paying night 2 takes 70 once and marks the slot', async ({ game, lang }) => {
    await game.startDay('boca', 1);
    await game.cheat('trip-night 2 300 0');
    await game.untilScene('ledger');
    await game.advance(1);
    expect((await tapa(game)).tapa?.cuotasAfter).toBe(1);
    await game.click(word('continue', lang));
    await game.untilScene('play');
    const s = await game.state();
    expect(s).toMatchObject({ day: 3, cuotas: 1, cuotaNights: [2], savings: 300 - 28 - 70 });
  });

  test('night 5 with nothing paid: the card warns the trip is out of reach and no cuota is taken', async ({ game, lang }) => {
    await game.startDay('boca', 1);
    await game.cheat('trip-night 5 300 0');
    await game.untilScene('ledger');
    await game.advance(1);
    expect((await tapa(game)).status).toBe('lost');
    expect((await tapa(game)).open, 'no cuota can be paid tonight').toBe(false);
    await game.click(word('continue', lang));
    await game.untilScene('play');
    expect(await game.state()).toMatchObject({ day: 6, cuotas: 0, savings: 300 - 28 });
  });

  test('the fifth cuota on night 8 is Estuve ahí', async ({ game, lang }) => {
    await game.startDay('boca', 1);
    await game.cheat('trip-night 8 300 4');
    await game.untilScene('ledger');
    await game.advance(1);
    expect((await tapa(game)).tapa?.cuotasAfter).toBe(5);
    await game.click(word('finish', lang));
    await game.untilScene('end');
    const s = await game.state();
    expect(s).toMatchObject({ outcome: 'trip', cuotas: 5 });
    expect(await game.hasPhrase(word('endHeadTrip', lang))).toBe(true);
  });

  test('four cuotas and no money on night 8 is La vi por la tele', async ({ game, lang }) => {
    await game.startDay('boca', 1);
    await game.cheat('trip-night 8 40 4');
    await game.untilScene('ledger');
    await game.advance(1);
    await game.click(word('finish', lang));
    await game.untilScene('end');
    expect(await game.state()).toMatchObject({ outcome: 'tv', cuotas: 4 });
    expect(await game.hasPhrase(word('endHeadTv', lang))).toBe(true);
  });

  test('Compartir tapa exports the front page as a PNG (a download where the browser cannot share files)', async ({ game, lang, page }) => {
    await game.startDay('boca', 1);
    await game.cheat('trip-night 3 120 1');
    await game.untilScene('ledger');
    await game.advance(1);
    const download = page.waitForEvent('download');
    await game.click(word('shareTapa', lang));
    await game.advance(0.5);
    const d = await download;
    expect(d.suggestedFilename()).toBe('tapa-fecha-3-boca.png');
    expect((await tapa(game)).share).toBe('downloaded');
  });

  test('the rent warning prints on the front page after two nights without rent', async ({ game }) => {
    await game.startDay('boca', 1);
    await game.cheat('trip-night 4 120 1 2');
    await game.untilScene('ledger');
    await game.advance(1);
    expect((await tapa(game)).tapa?.rentWarning).toBe(true);
  });
});
