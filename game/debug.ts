import { game } from './engine.js';
import { citationDock, has, resetRun, run, startDay, type FanType, type Upgrade } from './run.js';
import { booth, shift } from './scenes/Play.js';
import { setForcedChant } from './chants.js';
import { playBoothMusic } from './sounds.js';
import { briefOpen, confirmBrief } from './dayBrief.js';
import { lang, setLang, type TerraceKind } from './i18n.js';
import { dayInfo, rampControl } from './days.js';
import { EXCUSE_KINDS } from './fanLines.js';
import { DATE_FIELDS, auditFanGenders, auditFanParts, auditFanVariety, auditFlaws, auditGreetings, auditPapers, fanControl, fansLog, lateControl, type DecoyKind, type DocKind } from './fans.js';
import { varietyStats } from './fanVariety.js';
import { addCapoDebug } from './capoDebug.js';
import { addUpgradesDebug } from './upgradesDebug.js';
import { capo } from './capo.js';
import { addTripDebug } from './tripDebug.js';

/** The design's debug controls (gdd: Debug controls), added at boot so they work from any screen. */
const SAVED_PER_DAY = 14;   // what an average player has put by after each day

const inPlay = (): boolean => game.scenes.stack.includes('play');
const toPlay = (): void => { if (game.scenes.current === 'pause') game.scenes.pop(); if (!inPlay()) game.scenes.go('play'); };

export function addDebugControls(): void
{
    game.cheats.add({ name: 'match-day', does: 'Start match day n as a player would find it', args: 'n: 1-8', run: n => {
        const d = Math.max(1, Math.min(8, Number(n) || 1));
        resetRun(d === 1);
        run.savings += (d - 1) * SAVED_PER_DAY;
        startDay(d);
        game.scenes.go('play');
        return `match day ${d}`;
    } });
    game.cheats.add({ name: 'club', does: 'Support a club (clubs.ts slug: river, talleres, gimnasia...) and start match day n of a new run', args: 'slug, day (default 1)', run: (slug, day) => {
        const d = Math.max(1, Math.min(8, Number(day) || 1));
        resetRun(false, slug);
        run.savings += (d - 1) * SAVED_PER_DAY;
        startDay(d);
        game.scenes.go('play');
        return `club ${run.club}, match day ${d}`;
    } });
    game.cheats.add({ name: 'screen', does: 'Open a screen: title, teams, ledger, pause or end', args: 'name', run: name => {
        const n = name ?? 'title';
        if (n === 'pause') { if (game.scenes.current === 'play') game.scenes.push('pause'); else { booth.openPause = true; game.scenes.go('play'); } }
        else if (n === 'end') { run.outcome = run.outcome ?? 'dismissed'; game.scenes.go('end'); }
        else game.scenes.go(n === 'ledger' ? 'ledger' : n === 'play' ? 'play' : n === 'teams' ? 'teams' : 'title');
        return `screen ${n}`;
    } });
    game.cheats.add({ name: 'end-screen', does: 'Open the End Screen: the trip (Estuve ahí), the TV (La vi por la tele), or a loss', args: 'result: trip (or win), tv, lose (or evict)', run: r => {
        if (r === 'win' || r === 'trip') { run.day = 8; run.cuotas = 5; run.outcome = 'trip'; } else if (r === 'tv') { run.day = 8; run.outcome = 'tv'; } else if (r === 'evict') run.outcome = 'evicted'; else run.outcome = 'dismissed';
        game.scenes.go('end');
        return `end ${run.outcome}`;
    } });
    game.cheats.add({ name: 'doc-sheet', does: 'Show the fan\'s papers at twice the size, three to a page', args: 'page: 0, 1 (the fan\'s own papers), 10, 11 (all six kinds), -1 hides', run: pg => { const n = booth.docSheet(Number(pg ?? 0)); return `${n} papers`; } });
    game.cheats.add({ name: 'lang', does: 'Set the language; a screen already up keeps its words until it is entered again', args: 'language: en or es', run: v => { setLang(v === 'es' ? 'es' : 'en'); return `language ${lang()}`; } });
    game.cheats.add({ name: 'give', does: 'Add a booth upgrade', args: 'item: faster-stamp or desk-lamp', run: item => {
        const u = (item === 'desk-lamp' ? 'desk-lamp' : 'faster-stamp') as Upgrade;
        if (!has(u)) run.upgrades.push(u);
        if (inPlay()) game.scenes.go('play');
        return `gave ${u}`;
    } });
    game.cheats.add({ name: 'give-money', does: 'Add spare wages to the savings', run: () => { run.savings += 100; return `savings ${run.savings}`; } });
    game.cheats.add({ name: 'spawn-fan', does: 'Send that kind of fan to the window next', args: 'type: home, rival, vip, press or bribe; valid, flawed, or a flaw kind (optional)', run: (t, flag) => {
        const type = (['home', 'rival', 'vip', 'press', 'bribe'].includes(t ?? '') ? t : 'home') as FanType;
        const kind = (EXCUSE_KINDS as readonly string[]).includes(flag ?? '') ? flag : undefined;
        const flawed = flag === 'flawed' || kind ? true : flag === 'valid' ? false : undefined;
        run.nextFan = type;
        run.nextFlawed = flawed ?? null;
        run.nextFlawKind = kind ?? null;
        if (!inPlay()) { run.tutorial = false; game.scenes.go('play'); }
        else booth.spawnFan(type, flawed, kind);
        return `next fan ${type}${kind ? ` ${kind}` : flawed === true ? ' flawed' : flawed === false ? ' valid' : ''}`;
    } });
    game.cheats.add({ name: 'chant', does: 'Force the crowd chant for this shift, pick a random one, or list them', args: 'id, random, or none to list', run: (id) => {
        const listing = !id || id === 'list';
        const msg = setForcedChant(id);
        if (!listing && inPlay()) playBoothMusic();
        return msg;
    } });
    game.cheats.add({ name: 'queue-shout', does: 'Make a queue fan shout now', args: 'kind: auto, queue, chant, taunt or flavor (optional)', run: (k) => {
        const kind = (['auto', 'queue', 'chant', 'taunt', 'flavor'].includes(k ?? '') ? k : 'auto') as TerraceKind;
        if (!inPlay()) { run.tutorial = false; game.scenes.go('play'); }
        booth.queueShout(kind);
        return `queue shout ${kind}`;
    } });
    game.cheats.add({ name: 'stamp', does: 'Stamp the papers at the window', args: 'approve or deny', run: (w) => {
        const which = w === 'deny' ? 'deny' : 'approve';
        booth.stamp(which);
        return `stamp ${which}`;
    } });
    game.cheats.add({ name: 'late-paper', does: 'The next fan hands this paper a few seconds late (none: no late paper), whatever the day\'s rate', args: 'kind: ticket, member, vax, vip, press or none', run: k => {
        lateControl.next = (['ticket', 'member', 'vax', 'vip', 'press', 'none'].includes(k ?? '') ? k : 'ticket') as DocKind | 'none';
        return `next late paper ${lateControl.next}`;
    } });
    game.cheats.add({ name: 'ask-paper', does: 'Ask the fan at the window for a paper (from day 5), as a rule then the empty tray would', args: 'kind: ticket, member, vax, vip, press or id', run: k => {
        const kind = (['ticket', 'member', 'vax', 'vip', 'press', 'id'].includes(k ?? '') ? k : 'ticket') as DocKind;
        return `ask ${kind}: ${booth.ask(kind)}`;
    } });
    game.cheats.add({ name: 'rule-at', does: 'Open the rulebook at a rule\'s tab and say where its line is on screen (x,y)', args: 'rule key: basic-docs, member, vax...', run: k => {
        const at = booth.ruleAt(k ?? 'basic-docs');
        return at ? `${at.x},${at.y}` : 'none';
    } });
    game.cheats.add({ name: 'decoy', does: 'The next clean fan carries this edge-valid paper (still valid), whatever the day\'s rate', args: 'expiry-today, accent, renewal-today, new-gate, vax-cutoff or age-cutoff', run: k => {
        const kinds: DecoyKind[] = ['expiry-today', 'accent', 'renewal-today', 'new-gate', 'vax-cutoff', 'age-cutoff'];
        fanControl.decoy = kinds.includes(k as DecoyKind) ? k as DecoyKind : 'expiry-today';
        return `next decoy ${fanControl.decoy}`;
    } });
    game.cheats.add({ name: 'faint', does: 'The next fan has this date field printed faint (none: no faint field)', args: `${DATE_FIELDS.join(', ')} or none`, run: k => {
        fanControl.faint = k === 'none' || (DATE_FIELDS as readonly string[]).includes(k ?? '') ? k! : 'id:expiry';
        return `next faint ${fanControl.faint}`;
    } });
    game.cheats.add({ name: 'subtle', does: 'The next flawed fan\'s flaw is the subtle (on) or the plain (off) form', args: 'on or off', run: k => {
        fanControl.subtle = k !== 'off';
        return `next flaw subtle ${fanControl.subtle}`;
    } });
    game.cheats.add({ name: 'field-at', does: 'Where a paper field sits on screen (x,y), e.g. ticket:date', args: 'field key', run: k => {
        const at = booth.fieldAt(k ?? 'id:expiry');
        return at ? `${at.x},${at.y}` : 'none';
    } });
    game.cheats.add({ name: 'reason', does: 'Pick the deny reason for the fan at the window (from day 6) and close the picker', args: 'rule key, or auto (the fan\'s real one)', run: k => booth.reason(k ?? 'auto') });
    game.cheats.add({ name: 'audit-flaws', does: 'Make n fans a day for eight days: decoys stay valid, flaws still break a rule, subtle dates 1-3 days off, faint fields no tell', args: 'fans per day (default 300)', run: n => auditFlaws(Number(n) || 300) });
    game.cheats.add({ name: 'audit-papers', does: 'Make n fans a day for eight days: who carries the member and vax papers, exemptions, late papers', args: 'fans per day (default 300)', run: n => auditPapers(Number(n) || 300) });
    game.cheats.add({ name: 'last-bubble', does: 'The last speech bubble painted (text, wrap, whether it fits)', run: () => {
        const b = booth.lastBubble;
        return b ? `${b.where}|${b.fits ? 'fits' : 'OVERFLOW'}|${b.size}px|${b.lines.length}l|${b.text}` : 'none';
    } });
    game.cheats.add({ name: 'audit-names', does: 'Generate n fans and report name, face and DNI sex mismatches', args: 'n (default 200)', run: n => auditFanGenders(Number(n) || 200) });
    game.cheats.add({ name: 'audit-parts', does: 'Roll n faces and report women with bald or facial-hair parts, plus photo-mismatch checks', args: 'n (default 20000)', run: n => auditFanParts(Number(n) || 20000) });
    game.cheats.add({ name: 'fans-audit', does: 'Simulate whole runs of fans and report repeated faces, names and same-sex streaks (smart random vs the old picks)', args: 'runs (default 20), fans per day (default 20), legacy', run: (runs, perDay, mode) =>
        auditFanVariety(Number(runs) || 20, Number(perDay) || 20, mode === 'legacy') });
    game.cheats.add({ name: 'audit-greetings', does: 'Greet n fans a day for eight days: nervous share of clean vs flawed fans, and any hello from the old excuse pools', args: 'fans per day (default 200)', run: n => auditGreetings(Number(n) || 200) });
    game.cheats.add({ name: 'fans-dump', does: 'The fans shown at the window this run and their repeat stats (JSON)', run: () => JSON.stringify({ stats: varietyStats(fansLog()), fans: fansLog() }) });
    game.cheats.add({ name: 'kickoff-rush', does: 'Start the Kickoff Rush now', run: () => { toPlay(); booth.rush(); return 'rush'; } });
    game.cheats.add({ name: 'infinite-citations', does: 'Citations print but count for nothing', run: () => { run.infiniteCitations = !run.infiniteCitations; }, on: () => run.infiniteCitations });
    game.cheats.add({ name: 'unlimited-time', does: 'The shift clock stops', run: () => { run.unlimitedTime = !run.unlimitedTime; }, on: () => run.unlimitedTime });
    game.cheats.add({ name: 'free-needs', does: 'Rent costs nothing (the trip cuotas still do)', run: () => { run.freeNeeds = !run.freeNeeds; }, on: () => run.freeNeeds });
    game.cheats.add({ name: 'win-day', does: 'Win the current match day through the game\'s own path', run: () => {
        if (!inPlay()) return 'not at the booth';
        toPlay(); booth.winDay(); return `day ${run.day} won`;
    } });
    game.cheats.add({ name: 'lose-citation', does: 'Print a Citation Slip through the game\'s own path', run: () => {
        if (!inPlay()) return 'not at the booth';
        toPlay(); booth.loseCitation(); return `citations today ${run.today.citations}, strikes ${run.docked}`;
    } });
    game.cheats.add({ name: 'end-run', does: 'End the run with the loss End Screen', run: () => { run.outcome = 'dismissed'; game.scenes.go('end'); return 'run ended'; } });

    game.cheats.add({ name: 'autopilot', does: 'A ~80% accurate clerk plays the shifts, for tuning the economy', args: 'on or off', run: v => {
        run.autopilot = v === 'on' ? true : v === 'off' ? false : !run.autopilot;
        return `autopilot ${run.autopilot ? 'on' : 'off'}`;
    }, on: () => run.autopilot });
    game.cheats.add({ name: 'autopilot-accuracy', does: 'How often the autopilot is right: one share, or day 1 and day 8 with a straight line between (default 0.8)', args: 'a or a1-a8 (e.g. 0.9-0.7)', run: v => {
        const [a1, a8 = a1] = String(v ?? '').split('-').map(Number);
        if (!(a1 >= 0 && a1 <= 1 && a8 >= 0 && a8 <= 1)) return `autopilot accuracy ${run.autoAccuracy.join('-')}`;
        run.autoAccuracy = [a1, a8];
        return `autopilot accuracy ${a1}-${a8}`;
    } });
    game.cheats.add({ name: 'keep-job', does: 'Reaching the strike limit does not dismiss (for tuning runs: the money past it; the state notes dismissedOn)', args: 'on or off', run: v => {
        run.keepJob = v === 'on' ? true : v === 'off' ? false : !run.keepJob;
        return `keep job ${run.keepJob ? 'on' : 'off'}`;
    }, on: () => run.keepJob });
    game.cheats.add({ name: 'shift-tally', does: 'Set today\'s tally and the run\'s strikes (to test the perfect-shift wipe): fans handled, mistakes, slips, strikes so far', args: 'fans wrong slips strikes', run: (f, w, sl, k) => {
        const [fans, wrong, slips, strikes] = [f, w, sl, k].map(x => Math.max(0, Math.floor(Number(x) || 0)));
        Object.assign(run.today, { fans, wrong, correct: Math.max(0, fans - wrong), citations: slips, missed: Array.from({ length: slips }, () => 'test') });
        run.docked = strikes;
        return `today fans ${fans} wrong ${wrong} slips ${slips}, strikes ${strikes}`;
    } });
    game.cheats.add({ name: 'ramp', does: 'The day ramp: new (flaw rates, line speed, 1 free warning and an escalating dock from day 5) or legacy (the numbers before it), for tuning runs', args: 'new or legacy', run: v => {
        if (v === 'legacy' || v === 'new') rampControl.legacy = v === 'legacy';
        const d = dayInfo(run.day);
        return `ramp ${rampControl.legacy ? 'legacy' : 'new'}: day ${d.n} flaw ${d.flawRate} subtle ${d.subtle} arrive ${d.arriveEvery.toFixed(2)} rush ${d.rushEvery.toFixed(2)} warnings ${d.freeWarnings} docks ${[1, 2, 3, 4].map(i => citationDock(d.n, i)).join(',')}`;
    } });
    game.cheats.add({ name: 'sim-report', does: 'The money and fans of each shift played so far (clears with clear)', args: 'day (or clear)', run: a => {
        if (a === 'clear') { run.log.length = 0; return 'cleared'; }
        const rows = run.log.filter(l => !a || l.day === Number(a));
        const n = rows.length || 1, avg = (f: (l: typeof rows[number]) => number): string => (rows.reduce((t, l) => t + f(l), 0) / n).toFixed(1);
        const short = rows.filter(l => l.income < l.cost).length;
        return `${rows.length} shifts: fans ${avg(l => l.fans)}, right ${avg(l => l.correct)}, denials ${avg(l => l.correctDenials ?? 0)}, income ${avg(l => l.income)}, cost ${avg(l => l.cost)}, `
            + `surplus ${avg(l => l.income - l.cost)}, short ${short}/${rows.length}, in 0..5 ${rows.filter(l => l.income - l.cost >= 0 && l.income - l.cost <= 5).length}`;
    } });

    game.cheats.add({ name: 'start-shift', does: 'Confirm the morning rules and start the shift clock', run: () => {
        if (!briefOpen()) return 'no briefing';
        confirmBrief();
        return briefOpen() ? 'still briefing' : 'started';
    } });
    addCapoDebug();
    addUpgradesDebug();
    addTripDebug();

    game.inspect.state(() => ({
        capo: { respeto: capo.respeto, confianza: capo.confianza, plan: capo.today.plan, pending: capo.pending, protection: capo.protection },
        day: run.day, savings: run.savings, upgrades: run.upgrades, docked: run.docked, totalCitations: run.totalCitations,
        today: run.today, dismissedOn: run.dismissedOn, cuotas: run.cuotas, cuotaNights: run.cuotaNights, rentMissed: run.rentMissed, log: run.log.slice(-8), outcome: run.outcome, tutorial: run.tutorial,
        chantOrder: run.chantOrder,
        shift: shift ? { bookTab: shift.bookTab, phase: shift.phase, clock: Math.round(shift.clock), rush: shift.rush, queue: shift.queue, stamp: shift.stamp,
            started: shift.started, briefing: briefOpen(),
            fan: shift.fan ? { type: shift.fan.type, name: shift.fan.name, sex: shift.fan.sex, head: shift.fan.face.head, hairdo: shift.fan.face.hairdo, flaw: shift.fan.flaw?.kind ?? null, docs: shift.fan.docs, hello: shift.fan.hello,
                late: shift.fan.late, docList: shift.fan.docs.join(','), exempt: shift.fan.exempt.join(','), section: shift.fan.papers.ticket.section, birth: shift.fan.papers.id.birth,
                decoy: shift.fan.decoy, faint: shift.fan.faint, squinted: shift.fan.squinted, papers: JSON.stringify(shift.fan.papers) } : null,
            lateLeft: Math.round(shift.lateLeft * 10) / 10,
            docs: shift.docs.map(d => ({ kind: d.kind, onDesk: d.onDesk, x: Math.round(d.sprite.x), y: Math.round(d.sprite.y) })),
            bookOpen: shift.bookOpen, tutorialStep: shift.tut, reason: shift.reason, selected: shift.selected?.key ?? null } : null,
    }));
}
