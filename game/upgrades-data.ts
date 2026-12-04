// Booth upgrades: every price, unlock night and odds the shop and the window use, in one place, so the Game designer
// can retune from the playtest logs (?debug prints purchases, confessions, winks and blocked cards per night)
// without touching the rules in upgrades.ts. Spec: /workspace/sella-la-barra/upgrades-design.md (Game designer, 4 Dec 2026).
// The texts shown for each item (names, detail panels, barks) are Hooligan's, in upgradeLines.ts: if a number changes
// here the matching `detail` text must change too (the `shop-audit` debug control checks that they agree).
// No import from run.ts or capo.ts, so both can read the table.

export type UpgradeId =
    | 'termo-mate' | 'termo-mate-ii' | 'estampita-gauchito' | 'foto-mattioli' | 'foto-autografiada'   // this shop (upgrades-design.md)
    | 'faster-stamp' | 'desk-lamp';                                                                    // the two upgrades the ledger already sold

export type UpgradeDef = {
    id: UpgradeId;
    night: number;          // first night it can be bought ("Desde la noche n")
    cost: number;           // coins, from the savings left after the bills
    requires?: UpgradeId;   // an earlier tier that must be owned first
    legacy?: boolean;       // sold before this shop existed: same price, text written by the developer (not Hooligan)
};

/** In shop order (by unlock night). Five purchases, 12 + 20 + 20 + 30 + 25 = 107 coins, as the design counts them. */
export const UPGRADES: UpgradeDef[] = [
    { id: 'termo-mate', night: 1, cost: 12 },
    { id: 'foto-mattioli', night: 2, cost: 20 },
    { id: 'termo-mate-ii', night: 3, cost: 20, requires: 'termo-mate' },
    { id: 'estampita-gauchito', night: 4, cost: 30 },
    { id: 'foto-autografiada', night: 5, cost: 25, requires: 'foto-mattioli' },
    { id: 'faster-stamp', night: 1, cost: 40, legacy: true },
    { id: 'desk-lamp', night: 1, cost: 50, legacy: true },
];
export const defOf = (id: UpgradeId): UpgradeDef => UPGRADES.find(u => u.id === id) ?? UPGRADES[0];

/** The shop opens on the ledger after the bills, nights 1 to 7 (day 8 ends the run, so there is none). */
export const SHOP_LAST_NIGHT = 7;

/** Termo y mate: seconds added to the calm part of every shift, per tier owned (the rush keeps its own length). */
export const TERMO_SECONDS: Partial<Record<UpgradeId, number>> = { 'termo-mate': 10, 'termo-mate-ii': 10 };

/** Estampita del Gauchito Gil: once a night it cancels the worst bad card that lands; this is "worst first" (consequence ids, capo-data.ts). */
export const GAUCHITO_WORST_FIRST = ['expediente', 'inspeccion', 'infiltrado', 'vidrio-roto', 'multa', 'sin-paga', 'impuesto-barra', 'fila-caliente', 'amenaza'] as const;
export const GAUCHITO_CHARGES_PER_NIGHT = 1;

/** Foto de Leo Mattioli: the chance a flawed normal fan confesses at the window. The higher tier replaces the lower (it does not add). */
export const CONFESS_CHANCE: Partial<Record<UpgradeId, number>> = { 'foto-mattioli': 0.15, 'foto-autografiada': 0.25 };
/** What a correct denial of a fan who confessed pays, instead of DENY_BONUS (config.ts, 5): Leo gets the credit. */
export const CONFESS_DENY_BONUS = 3;
/** Fan kinds that never confess: the visible and hidden rivals (infiltrados) and the day-8 flares (capo.ts). */
export const CONFESS_IMMUNE = ['rival', 'rival-hidden', 'flare'] as const;

/** The same photo, for the capo's muchachos: the chance one winks at it ("el Leo sabe"), which says he is a muchacho but not his flaw. */
export const WINK_CHANCE: Partial<Record<UpgradeId, number>> = { 'foto-mattioli': 0.20, 'foto-autografiada': 0.35 };
