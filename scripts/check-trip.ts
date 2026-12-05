// The Libertadores trip and the front-page headline rules (game/trip.ts), checked without the engine:
//   node scripts/check-trip.ts   (Node 22+ runs the TypeScript as is)
import { CUOTAS, CUOTA_COST, HEADLINES, cuotaOpen, cuotaStatus, pickHeadline, reachable, skipsLeft, tripOutcome, warnsLost, type TapaFacts } from '../game/trip.ts';

let checks = 0;
const ok = (cond: boolean, msg: string): void => { checks++; if (!cond) throw new Error(msg); };

// the numbers Ema decided (5 Dec 2026): a flat 70, five of them
ok(CUOTA_COST === 70 && CUOTAS === 5, 'the trip is 5 cuotas of 70');

// reachability: paid + nights left (tonight included) >= 5
ok(reachable(0, 1) && reachable(0, 4), 'nights 1-4 with nothing paid can still reach the trip');
ok(!reachable(0, 5), 'night 5 with nothing paid is out of reach (night 4 was the point of no return)');
ok(reachable(1, 5) && !reachable(1, 6), 'one paid: night 5 ok, night 6 lost');
ok(reachable(4, 8) && !reachable(3, 8), 'night 8: only a fourth cuota paid can still make five');
ok(reachable(5, 8) && !cuotaOpen(5, 8), 'all five paid: nothing more to pay');
ok(cuotaOpen(0, 1) && !cuotaOpen(0, 5) && !cuotaOpen(2, 9), 'a cuota is open while owed, reachable, nights 1-8');
ok(skipsLeft(0, 1) === 2 && skipsLeft(1, 1) === 3, 'skip night 1: two more skips allowed after it');

// the card's warning shows from night 5 on, only when the trip is lost
ok(cuotaStatus(0, 4) === 'last-chance' && !warnsLost(0, 4), 'night 4, nothing paid: no skips left, no warning yet');
ok(cuotaStatus(0, 5) === 'lost' && warnsLost(0, 5), 'night 5, nothing paid: the warning');
ok(cuotaStatus(3, 6) === 'on-track' && cuotaStatus(2, 6) === 'last-chance' && cuotaStatus(1, 6) === 'lost', 'night 6 statuses');
ok(cuotaStatus(5, 7) === 'all-paid', 'all paid');

// every way through eight nights: the ending is the trip exactly when all five were paid
for (let mask = 0; mask < 256; mask++) {
    let paid = 0;
    for (let night = 1; night <= 8; night++) if (mask & (1 << (night - 1)) && cuotaOpen(paid, night)) paid++;
    const bits = mask.toString(2).split('').filter(b => b === '1').length;
    ok(paid <= Math.min(5, bits), `mask ${mask}: one cuota a night, never more than five`);
    ok(tripOutcome(paid) === (bits >= 5 ? 'trip' : 'tv'), `mask ${mask}: the trip needs at most 3 skipped nights`);
}

// the headline priority list
const base: TapaFacts = { night: 3, requested: 0, letThrough: 0, denied: 0, caught: 0, admittedFlawed: 0, fans: 0, wrong: 0, citations: 0, dock: 0,
    correctDenials: 0, bestDenialsBefore: 0, docked: 0, dismissAt: 5, cuotasBefore: 0, payingTonight: false };
const h = (f: Partial<TapaFacts>): string => pickHeadline({ ...base, ...f });
ok(h({ caught: 1, night: 8, requested: 3, letThrough: 1, citations: 1 }) === 'capo-caught', '1. capo caught beats everything');
ok(h({ night: 8, requested: 3, denied: 3 }) === 'flare-job', '2. the day-8 flare job, whatever the choice');
ok(h({ night: 8, requested: 3, letThrough: 3 }) === 'flare-job', '2. ...let through and not caught too');
ok(h({ requested: 2, denied: 2, admittedFlawed: 1 }) === 'capo-denied', '3. capo denied beats one got through');
ok(h({ requested: 2, denied: 1, letThrough: 1, admittedFlawed: 1, wrong: 1, citations: 1 }) === 'one-got-through', '4. one got through');
ok(h({ fans: 12, correctDenials: 2 }) === 'perfect-shift', '5. no mistakes');
ok(h({ fans: 12, wrong: 1, citations: 1, correctDenials: 4, bestDenialsBefore: 3 }) === 'perfect-shift', '5. a record of correct denials');
ok(h({ fans: 12, wrong: 1, citations: 1, correctDenials: 3, bestDenialsBefore: 3 }) === 'messy-shift', '6. a citation, no record');
ok(h({ docked: 4 }) === 'messy-shift', '6. close to being fired');
ok(h({ payingTonight: true }) === 'cuota-first', '7. first cuota');
ok(h({ cuotasBefore: 4, payingTonight: true, night: 7 }) === 'cuota-all', '7. all five');
ok(h({ cuotasBefore: 1, night: 4 }) === 'cuota-behind', '7. falling behind (no skips left)');
ok(h({ night: 1 }) === 'quiet-night', '8. night 1 skipped is a quiet night, not "behind"');
ok(h({ cuotasBefore: 2, night: 3 }) === 'quiet-night', '8. on track and skipping: quiet');
ok(HEADLINES.length === 10, 'eight cases, cuota news split three ways');

console.log(`check-trip: ${checks} checks passed`);
