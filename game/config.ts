import { clubData, type ClubData } from './clubs.js';

// The one switch for real versus fictional clubs.
//
//   REAL_CLUBS = true   the player's own club at home (team select, clubs.ts), its derby rival on day 8, real Argentine opponents, real crests.
//   REAL_CLUBS = false  the fictional CELESTE and its rivals, drawn with generic striped shields.
//
// To flip it, run `node art-sets/switch.mjs off` (or `on`) from the repo root: it rewrites the line below, copies that set's
// art into game/assets/art and updates the crest entries in assets.json and manifest.json. Flipping only this line changes
// the names and colours but leaves the art of the other set in place.
export const REAL_CLUBS: boolean = true;

/** The club the player supports (team select) and its stadium: the words CELESTE / ESTADIO CELESTE in the texts become these. */
export const homeNow = { slug: 'boca' };
const homeClub = (): ClubData => clubData(homeNow.slug);
export const homeName = (): string => (REAL_CLUBS ? homeClub().name : 'CELESTE');
export const homeProper = (): string => (REAL_CLUBS ? homeClub().proper : 'Celeste');
export const stadiumName = (): string => (REAL_CLUBS ? (homeClub().stadium?.short ?? 'ESTADIO') : 'ESTADIO CELESTE');
/** The stadium and its province, as a line: 'LA BOMBONERA · CABA'. */
export const stadiumLine = (): string => (REAL_CLUBS ? `${stadiumName()} · ${homeClub().stadium?.province ?? ''}` : stadiumName());
/** The home club's name and stadium in a line of text written with CELESTE. */
export const brand = (s: string): string => (REAL_CLUBS ? s.replace(/ESTADIO CELESTE/g, stadiumName()).replace(/CELESTE/g, homeName()).replace(/Celeste/g, homeProper()) : s);

/** Coins awarded on top of normal pay when the player denies a fan who actually has a flaw. There is no reason-picker: any correct denial counts. */
export const DENY_BONUS = 5;
