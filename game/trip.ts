// The Libertadores trip (final-run-design.md v2, Game designer, 5 Dec 2026): the run's goal after day 8. The trip is paid
// in 5 cuotas of 70, flat for every club, on the night screen: at most one a night, never ahead, no interest. Skipping is
// allowed (night 1 usually is), but once `paid + nights left (tonight included) < 5` the trip can no longer be reached,
// and from night 5 on the cuota card says so. All 5 paid: "Estuve ahí"; fewer: "La vi por la tele".
// The nightly front page's headline is picked here too (frontPage.ts paints it).
// Pure rules, no imports, so the ledger, the front page, the debug controls and scripts/check-trip.ts share them.

export const CUOTA_COST = 70;          // flat for every club (Ema, 5 Dec: it does not scale with the rent tier)
export const CUOTAS = 5;               // the trip: 5 × 70 = 350
export const TRIP_NIGHTS = 8;          // a cuota can be paid after any fecha 1-8
export const WARN_FROM_NIGHT = 5;      // from this night on the card warns when the trip is out of reach

export type TripOutcome = 'trip' | 'tv';

/** Nights still to come, tonight included (night n of 8). */
export const nightsLeft = (night: number): number => Math.max(0, TRIP_NIGHTS - night + 1);

/** The trip can still be reached on night n with `paid` cuotas paid before tonight. */
export const reachable = (paid: number, night: number): boolean => paid >= CUOTAS || paid + nightsLeft(night) >= CUOTAS;

/** Tonight a cuota can be paid at all (before money): one a night, nights 1-8, while some are owed and the trip is reachable. */
export const cuotaOpen = (paid: number, night: number): boolean => night >= 1 && night <= TRIP_NIGHTS && paid < CUOTAS && reachable(paid, night);

/** Skips still allowed after tonight's choice (negative: the trip is lost). */
export const skipsLeft = (paidAfter: number, night: number): number => paidAfter + (TRIP_NIGHTS - night) - CUOTAS;

/** What the cuota card says under the slots. */
export type CuotaStatus = 'all-paid' | 'lost' | 'last-chance' | 'on-track';
export function cuotaStatus(paid: number, night: number): CuotaStatus
{
    if (paid >= CUOTAS) return 'all-paid';
    if (!reachable(paid, night)) return 'lost';
    if (paid + nightsLeft(night) === CUOTAS) return 'last-chance';   // every night from tonight has to be paid
    return 'on-track';
}
/** The card warns (in red) from night 5 on when the trip is out of reach. */
export const warnsLost = (paid: number, night: number): boolean => night >= WARN_FROM_NIGHT && cuotaStatus(paid, night) === 'lost';

/** The ending after night 8. */
export const tripOutcome = (paid: number): TripOutcome => (paid >= CUOTAS ? 'trip' : 'tv');

// ---------------------------------------------------------------- the front page's headline (frontPage.ts)
/** The headlines, in the spec's priority order (first match wins). */
export const HEADLINES = ['capo-caught', 'flare-job', 'capo-denied', 'one-got-through', 'perfect-shift', 'messy-shift',
    'cuota-first', 'cuota-all', 'cuota-behind', 'quiet-night'] as const;
export type HeadlineId = typeof HEADLINES[number];
export const HEADLINE_VARIANTS = 2;

/** What the night knows when the paper goes to print. */
export type TapaFacts = {
    night: number;               // the fecha just played (1-8)
    requested: number;           // muchachos El Turco asked for today
    letThrough: number;          // ...let through
    denied: number;              // ...turned away
    caught: number;              // ...let through and caught
    admittedFlawed: number;      // ordinary fans with a flaw the clerk admitted (a forged ticket, a banned fan...)
    fans: number; wrong: number; citations: number; dock: number; correctDenials: number;
    bestDenialsBefore: number;   // the most correct denials on any earlier shift of the run
    docked: number; dismissAt: number;
    cuotasBefore: number;        // cuotas paid before tonight
    payingTonight: boolean;      // tonight's cuota is ticked
};

export const RECORD_MIN_DENIALS = 3;   // a "record" of correct denials needs at least this many

/** The night's headline: the spec's eight cases in order, with the cuota news split three ways. */
export function pickHeadline(f: TapaFacts): HeadlineId
{
    if (f.caught > 0) return 'capo-caught';
    if (f.night >= 8 && f.requested > 0) return 'flare-job';   // the day-8 derby request, whatever the player chose
    if (f.requested > 0 && f.denied > 0 && f.letThrough === 0) return 'capo-denied';
    if (f.admittedFlawed > 0) return 'one-got-through';
    if ((f.fans > 0 && f.wrong === 0 && f.citations === 0) || (f.correctDenials >= RECORD_MIN_DENIALS && f.correctDenials > f.bestDenialsBefore)) return 'perfect-shift';
    if (f.citations > 0 || f.dock > 0 || f.docked >= f.dismissAt - 1) return 'messy-shift';
    const after = f.cuotasBefore + (f.payingTonight ? 1 : 0);
    if (f.payingTonight && after === 1) return 'cuota-first';
    if (f.payingTonight && after >= CUOTAS) return 'cuota-all';
    if (!f.payingTonight && after < CUOTAS && f.night >= 2 && skipsLeft(after, f.night) <= 1) return 'cuota-behind';
    return 'quiet-night';
}

/** Which kicker (the small label over the headline) a headline wears. */
export const kickerOf = (id: HeadlineId): 'barra' | 'gate' | 'trip' | 'quiet' =>
    id === 'capo-caught' || id === 'flare-job' || id === 'capo-denied' ? 'barra'
        : id === 'one-got-through' || id === 'perfect-shift' || id === 'messy-shift' ? 'gate'
            : id === 'quiet-night' ? 'quiet' : 'trip';

