import { chantAtDay, fisherYates, reconcileOrder } from '../game/chantOrder.ts';

const CHANTS = ['chant-01.mp3', 'chant-02.mp3', 'chant-03.mp3', 'chant-04.mp3', 'chant-05.mp3', 'chant-06.mp3', 'chant-07.mp3'];

function lcg(seed: number): (n: number) => number
{
    let s = seed | 0;
    return (n: number) => {
        s = (Math.imul(s, 1664525) + 1013904223) | 0;
        return ((s >>> 0) % n);
    };
}

function shuffleWith(seed: number): (a: string[]) => string[]
{
    return a => fisherYates(a, lcg(seed));
}

let checks = 0;
const ok = (cond: boolean, msg: string): void => { checks++; if (!cond) throw new Error(msg); };

for (let seed = 1; seed <= 200; seed++) {
    let order: string[] = [];
    const days: string[] = [];
    const shuf = shuffleWith(seed * 17 + 3);
    for (let d = 1; d <= 7; d++) {
        const r = chantAtDay(order, CHANTS, d, shuf);
        order = r.order;
        ok(r.file !== null, `seed ${seed} day ${d} missing`);
        days.push(r.file!);
    }
    ok(new Set(days).size === 7, `seed ${seed} repeated in first 7 days: ${days.join(', ')}`);
    const eighth = chantAtDay(order, CHANTS, 8, shuf);
    ok(eighth.file !== null, `seed ${seed} day 8 missing`);
    ok(eighth.file !== days[6], `seed ${seed} day 8 repeated day 7 (${eighth.file})`);
    ok(CHANTS.includes(eighth.file!), `seed ${seed} day 8 unknown ${eighth.file}`);
}

const shuf = shuffleWith(1);
ok(reconcileOrder(['gone.mp3', 'chant-01.mp3'], CHANTS, shuf)[0] === 'chant-01.mp3', 'dropped unknown');
ok(reconcileOrder(['gone.mp3', 'chant-01.mp3'], CHANTS, shuf).length === 7, 'appended the rest');
ok(new Set(reconcileOrder(['gone.mp3', 'chant-01.mp3'], CHANTS, shuf)).size === 7, 'no dupes after reconcile');
ok(chantAtDay([], [], 1, shuf).file === null, 'empty list');
ok(chantAtDay([], ['only.mp3'], 3, shuf).file === 'only.mp3', 'single chant repeats');

console.log(`ok ${checks} checks`);
