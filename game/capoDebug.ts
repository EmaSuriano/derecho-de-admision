// Debug controls for El capo de la barra (window.game.cheats.run('capo-…')). Add ?debug to the page URL to log every
// night's meters, roll table and outcomes to the console (or toggle it with capo-debug); ?capoSeed=123 repeats a run's rolls.
import { game } from './engine.js';
import { run, startDay } from './run.js';
import { booth, shift } from './scenes/Play.js';
import { closeTopNote, noteOpen } from './capoNote.js';
import { capo, capoNight, epilogueOf, muchachoOf, upcoming } from './capo.js';
import { BANDS, MUCHACHOS, type ConsequenceId, type MuchachoId } from './capo-data.js';

const inPlay = (): boolean => game.scenes.stack.includes('play');
const CONSEQUENCES = BANDS.flatMap(b => b.table.map(([id]) => id));

export function addCapoDebug(): void
{
    game.cheats.add({ name: 'capo-debug', does: 'Log El capo\'s meters, night rolls and outcomes to the console', args: 'on or off', run: v => {
        capo.debug = v === 'on' ? true : v === 'off' ? false : !capo.debug;
        return `capo debug ${capo.debug ? 'on' : 'off'}`;
    }, on: () => capo.debug });
    game.cheats.add({ name: 'capo-meters', does: 'Set the hidden meters (0-10)', args: 'respeto confianza', run: (r, c) => {
        if (r !== undefined) capo.respeto = Math.max(0, Math.min(10, Number(r)));
        if (c !== undefined) capo.confianza = Math.max(0, Math.min(10, Number(c)));
        return `respeto ${capo.respeto}, confianza ${capo.confianza}`;
    } });
    game.cheats.add({ name: 'capo-muchacho', does: 'Send this muchacho to the window next', args: MUCHACHOS.map(m => m.id).join(', '), run: id => {
        const m = MUCHACHOS.find(x => x.id === id) ?? MUCHACHOS[0];
        capo.forceNext = m.id as MuchachoId;
        if (!inPlay()) { run.tutorial = false; game.scenes.go('play'); }
        else booth.spawnFan('home');   // takes the next place; capoFan() turns it into the muchacho
        return `next muchacho ${m.id}`;
    } });
    game.cheats.add({ name: 'capo-consequence', does: 'Queue a consequence to land on a night (default: tonight)', args: `${CONSEQUENCES.join(', ')}; night (default today)`, run: (id, night) => {
        const c = (CONSEQUENCES.includes(id as ConsequenceId) ? id : 'amenaza') as ConsequenceId;
        const due = Number(night) || run.day;
        capo.pending.push({ id: c, due, rolled: run.day });
        return `${c} lands on night ${due}`;
    } });
    game.cheats.add({ name: 'capo-next-day', does: 'Set up tomorrow\'s shift as a consequence would (fila, infiltrado, soplo, inspeccion, vista, sinpaga), then restart today', args: 'effect', run: e => {
        const n = capo.next;
        if (e === 'fila') n.fila = true; else if (e === 'infiltrado') n.infiltrado = true; else if (e === 'soplo') n.soplo = true;
        else if (e === 'inspeccion') n.inspeccion = true; else if (e === 'vista') n.vistaGorda++; else if (e === 'sinpaga') n.sinPaga = 5;
        startDay(run.day);
        game.scenes.go('play');
        return `day ${run.day} with ${e}`;
    } });
    game.cheats.add({ name: 'capo-next', does: 'From the ledger, start the next match day without paying bills (to reach a delayed consequence quickly)', run: () => {
        if (run.day >= 8) return 'last day';
        startDay(run.day + 1);
        game.scenes.go('play');
        return `day ${run.day}`;
    } });
    game.cheats.add({ name: 'capo-night', does: 'Run tonight\'s capo roll now (prints the table with capo-debug on)', run: () => {
        capo.nightDone = 0;
        const r = capoNight(run.day);
        return r ? `R ${r.respeto} C ${r.confianza}; resolved ${r.cards.map(c => c.id).join(', ') || '-'}; rolled ${r.rolls.filter(x => x.hit).map(x => `${x.hit}@${x.due}`).join(', ') || '-'}` : 'no capo tonight';
    } });
    game.cheats.add({ name: 'capo-note-close', does: 'Close the note from El Turco that is up', run: () => (closeTopNote() ? 'closed' : 'no note') });
    game.cheats.add({ name: 'capo-peek', does: 'The booth as the capo sees it: the fan at the window, the line, the meters (JSON)', run: () => JSON.stringify({
        note: noteOpen(), phase: shift?.phase ?? null, queue: shift?.queue ?? 0, stamp: shift?.stamp ?? null,
        fan: shift?.fan ? { type: shift.fan.type, flaw: shift.fan.flaw?.kind ?? null, muchacho: muchachoOf(shift.fan)?.id ?? null } : null,
        arrivals: capo.today.arrivals, upcoming: upcoming(), respeto: capo.respeto, confianza: capo.confianza, citations: run.today.citations, docked: run.docked, savings: run.savings,
    }) });
    game.cheats.add({ name: 'capo-state', does: 'El capo\'s state: meters, today\'s request, pending results', run: () =>
        JSON.stringify({ seed: capo.seed, respeto: capo.respeto, confianza: capo.confianza, protection: capo.protection, today: capo.today, next: capo.next, pending: capo.pending,
            choices: capo.choices.length, epilogue: epilogueOf() }) });
    game.cheats.add({ name: 'capo-epilogue', does: 'Open the End Screen with the epilogue for these meters', args: 'respeto confianza', run: (r, c) => {
        if (r !== undefined) capo.respeto = Number(r);
        if (c !== undefined) capo.confianza = Number(c);
        run.day = 8; run.outcome = run.cuotas >= 5 ? 'trip' : 'tv';
        game.scenes.go('end');
        return `epilogue ${epilogueOf()}`;
    } });
}
