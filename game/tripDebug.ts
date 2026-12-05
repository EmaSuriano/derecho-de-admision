// Debug controls for the Libertadores trip and the nightly front page (final-run-design.md v2): reach any cuota state
// and any headline without playing eight shifts. window.game.cheats.run('trip-night 5 200 0'), 'tapa-force capo-caught'.
import { game } from './engine.js';
import { run } from './run.js';
import { CUOTAS, cuotaOpen, cuotaStatus, reachable, tripOutcome } from './trip.js';
import { HEADLINES, headlineText, shareTapa, tapaShare, type HeadlineId } from './frontPage.js';
import { tapaDebug } from './scenes/Ledger.js';

const onLedger = (): boolean => game.scenes.current === 'ledger';
const clampN = (v: string | undefined, lo: number, hi: number, d: number): number => { const n = Number(v); return Number.isFinite(n) && v !== undefined ? Math.max(lo, Math.min(hi, Math.floor(n))) : d; };
/** Mark the first n nights before `night` as paid (most recent first if fewer nights than cuotas). */
function setCuotas(n: number, night: number): void
{
    const nights = Array.from({ length: Math.max(0, night - 1) }, (_, i) => i + 1);
    const paid = Math.min(n, nights.length);
    run.cuotas = paid;
    run.cuotaNights = nights.slice(0, paid);
}

export function addTripDebug(): void
{
    game.cheats.add({ name: 'trip-night', does: 'Open the night screen of night n with these coins and cuotas already paid (the day is not banked again)', args: 'n (1-8), coins (default 120), cuotas paid (default 0), rent nights missed (default 0)', run: (n, coins, paid, missed) => {
        run.day = clampN(n, 1, 8, 1);
        run.savings = clampN(coins, 0, 99999, 120);
        setCuotas(clampN(paid, 0, CUOTAS, 0), run.day);
        run.rentMissed = clampN(missed, 0, 2, 0);
        run.today.banked = true;
        game.scenes.go('ledger');
        return `night ${run.day}: ${run.savings} coins, cuotas ${run.cuotas}/${CUOTAS} (${cuotaStatus(run.cuotas, run.day)}), rent missed ${run.rentMissed}`;
    } });
    game.cheats.add({ name: 'cuotas', does: 'Set how many trip cuotas are paid (on earlier nights) and redraw the night screen', args: 'n (0-5)', run: n => {
        setCuotas(clampN(n, 0, CUOTAS, 0), Math.max(run.day, CUOTAS + 1));
        if (onLedger()) game.scenes.go('ledger');
        return `cuotas ${run.cuotas}/${CUOTAS}, reachable on night ${run.day}: ${reachable(run.cuotas, run.day)}`;
    } });
    game.cheats.add({ name: 'tapa-force', does: 'Force tonight\'s front-page headline (off: the priority list decides)', args: `id: ${HEADLINES.join(', ')} or off`, run: id => {
        tapaDebug.force = (HEADLINES as readonly string[]).includes(id ?? '') ? id as HeadlineId : null;
        if (onLedger()) game.scenes.go('ledger');
        return `headline ${tapaDebug.force ?? 'by priority'}`;
    } });
    game.cheats.add({ name: 'tapa-state', does: 'Tonight\'s front page: headline id, variant, text and the last share result (JSON)', run: () => JSON.stringify({
        tapa: tapaDebug.last, text: tapaDebug.last ? headlineText(tapaDebug.last) : null, forced: tapaDebug.force, share: tapaShare.last,
        cuotas: run.cuotas, cuotaNights: run.cuotaNights, status: cuotaStatus(run.cuotas, run.day), open: cuotaOpen(run.cuotas, run.day), ending: tripOutcome(run.cuotas),
    }) });
    game.cheats.add({ name: 'tapa-share', does: 'Press Compartir tapa (share sheet where supported, otherwise a PNG download)', run: () => {
        if (!tapaDebug.last) return 'open the night screen first';
        void shareTapa(tapaDebug.last);
        return 'sharing';
    } });
}
