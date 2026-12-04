// El capo de la barra: every number the mechanic uses, in one place, so the Game designer can retune from the
// playtest logs (?debug prints the meters, the rolls and the coins per night) without touching the rules in capo.ts.
// Spec: /workspace/sella-la-barra/capo-design.md (Game designer, 4 Dec 2026). The existing economy is untouched:
// rent 22/25/28 (clubs.ts), BRIBE_PAY 15 (run.ts), the +5 correct-denial bonus (config.ts DENY_BONUS).

export type MuchachoId = 'el-tano' | 'chueco' | 'la-pulga' | 'gordo-mario';
export type ConsequenceId =
    | 'amenaza' | 'vidrio-roto' | 'impuesto-barra' | 'fila-caliente' | 'infiltrado'
    | 'soplo' | 'proteccion' | 'sobre' | 'olla-popular'
    | 'multa' | 'inspeccion' | 'sin-paga' | 'expediente'
    | 'bono-del-club' | 'vista-gorda' | 'inspector-amigo';
export type BandId = 'barra-retaliation' | 'barra-favor' | 'club-police' | 'club-favor';
export type EpilogueId = 'intocable' | 'respetado-en-la-tribuna' | 'hombre-del-club' | 'sin-amigos' | 'uno-mas-en-la-boleteria';

// ---------------------------------------------------------------- when the capo appears
export const CAPO_FROM_DAY = 3;          // day 3 is the intro note, then a request every day through day 8
export const CAPO_LAST_DAY = 8;
/** Muchachos per day: [min, max] (inclusive). Day 8 is the derby flare job: exactly 3. */
export const MUCHACHOS_PER_DAY: Record<number, [number, number]> = { 3: [1, 1], 4: [1, 1], 5: [1, 2], 6: [1, 2], 7: [2, 3], 8: [3, 3] };
/** Where in the line a muchacho (or a planted fan from a consequence) shows up: the n-th fan at the window, 0-based. */
export const SLOT_RANGE: [number, number] = [1, 9];

// ---------------------------------------------------------------- the muchachos
export type MuchachoDef = { id: MuchachoId; flaw: string; bribe: boolean; tell: string };
/** Each recurring muchacho, the real flaw he always carries (a fans.ts flaw kind) and the tell drawn on him (capoArt.ts). */
export const MUCHACHOS: MuchachoDef[] = [
    { id: 'el-tano', flaw: 'expired-id', bribe: false, tell: 'scarf-knot' },
    { id: 'chueco', flaw: 'no-ticket', bribe: false, tell: 'cap' },
    { id: 'la-pulga', flaw: 'ticket-crest', bribe: false, tell: 'flea-tattoo' },
    { id: 'gordo-mario', flaw: 'name', bribe: true, tell: 'toothpick-envelope' },
];
/** Day 8: the muchachos carry flares, a new visible flaw (rule 'flares' on the FINAL tab). */
export const DERBY_FLAW = 'flare';

// ---------------------------------------------------------------- the choice, per muchacho
export const LET_THROUGH = { respeto: +1 };
export const CAUGHT = {
    base: 0.25,             // chance the police/club catch a muchacho you let through
    perOtherLetThrough: 0.10, // + for each other muchacho already let through this shift
    inspection: 0.15,       // + on an Inspection day
    derby: 0.10,            // + on day 8
    confianza: -2,          // the club's trust when caught
    // a caught let-through is a citation at once: it skips the day's free warnings
};
export const DENY = { respeto: -1, confianza: +1 };   // plus the normal pay and the +5 deny bonus
export const DENY_ALL_EXTRA = { respeto: -1 };        // denying every muchacho of the day (who reached the window)

// ---------------------------------------------------------------- hidden meters
export const METER_MIN = 0, METER_MAX = 10, METER_START = 5;
export const LOW_AT = 3, HIGH_AT = 7;                 // low <= 3, high >= 7 (the night note's tone, the ledger stamp)

// ---------------------------------------------------------------- the night roll
/** A triggered result lands 1 or 2 nights later: [nights, weight]. */
export const DELAY: [number, number][] = [[1, 50], [2, 50]];
export const MAX_RESOLVE_PER_NIGHT = 2;               // extras wait for the next night
export type Band = {
    id: BandId;
    meter: 'respeto' | 'confianza';
    when: (v: number) => boolean;
    chance: (v: number) => number;
    table: [ConsequenceId, number][];                 // [result, weight]
};
export const BANDS: Band[] = [
    { id: 'barra-retaliation', meter: 'respeto', when: r => r <= 3, chance: r => (4 - r) * 0.2,
        table: [['amenaza', 30], ['vidrio-roto', 25], ['impuesto-barra', 20], ['fila-caliente', 15], ['infiltrado', 10]] },
    { id: 'barra-favor', meter: 'respeto', when: r => r >= 7, chance: r => (r - 6) * 0.2,
        table: [['soplo', 35], ['proteccion', 25], ['sobre', 25], ['olla-popular', 15]] },
    { id: 'club-police', meter: 'confianza', when: c => c <= 3, chance: c => (4 - c) * 0.2,
        table: [['multa', 30], ['inspeccion', 30], ['sin-paga', 25], ['expediente', 15]] },
    { id: 'club-favor', meter: 'confianza', when: c => c >= 7, chance: c => (c - 6) * 0.2,
        table: [['bono-del-club', 40], ['vista-gorda', 35], ['inspector-amigo', 25]] },
];

// ---------------------------------------------------------------- what each result does
export const EFFECTS = {
    vidrioRoto: -8,          // coins
    impuesto: -5,            // coins a night...
    impuestoNights: 2,       // ...for this many nights
    filaSpawn: 1.15,         // next day's line arrives this much faster
    filaForged: 1,           // and this many extra forged fans
    sobre: +10,
    ollaStrain: -1,          // on the most strained family member
    multa: -10,
    inspectionWarnings: 0,   // an Inspection day has no free warnings
    sinPagaAdmits: 5,        // the next shift's first admits pay nothing
    expediente: 1,           // permanent docked citations
    bonoClub: +8,
    vistaGorda: +1,          // extra free warnings next day
};
/** Which band a result belongs to (Inspector amigo removes one pending club-police result). */
export const BAND_OF: Record<ConsequenceId, BandId> = Object.fromEntries(BANDS.flatMap(b => b.table.map(([id]) => [id, b.id]))) as Record<ConsequenceId, BandId>;

// ---------------------------------------------------------------- the epilogue (end of the run), first match wins
export const EPILOGUES: { id: EpilogueId; when: (r: number, c: number) => boolean }[] = [
    { id: 'intocable', when: (r, c) => r >= 6 && c >= 6 },
    { id: 'respetado-en-la-tribuna', when: r => r >= 7 },
    { id: 'hombre-del-club', when: (_r, c) => c >= 7 },
    { id: 'sin-amigos', when: (r, c) => r <= 3 && c <= 3 },
    { id: 'uno-mas-en-la-boleteria', when: () => true },
];
