// The clubs: every club we have a crest for (art/crests), its colours, its home stadium and its day-8 derby rival.
// Pure data, no imports, so config.ts, days.ts and the scenes can all read it.
//
// Only clubs with a crest are listed. A club is PICKABLE (the player can support it) when Ema's stadium list also gave it a
// stadium; three crest clubs not on that list (Arsenal, Godoy Cruz, Patronato) are opponents only. Colón and Ferro were added later with their own grounds, so they are pickable.

export type Tier = 'small' | 'mid' | 'large';
export type Stadium = { name: string; short: string; capacity: number; province: string };
export type ClubData = {
    slug: string;                       // the crest file: art/crests/<slug>.png
    name: string;                       // as the fixture card and rulebook print it
    proper: string;                     // as a sentence says it ("Vamos River")
    a: string; b: string;               // the home jersey / card colour and its trim
    words: [string, string];            // the colours in words, [en, es-AR]
    stadium: Stadium | null;            // null: not on Ema's list, so the club can only be an opponent
    ground?: string;                    // a ground id two clubs share
    alsoAt?: string;                    // a ground this club also plays at (Gimnasia LP at the Único)
    rival?: { slug: string; kind: 'clasico' | 'caliente' };   // the derby on day 8
};

const S = (name: string, short: string, capacity: number, province: string): Stadium => ({ name, short, capacity, province });

/** In the order of Ema's stadium list (so by stadium size, roughly), then the opponent-only clubs. */
export const CLUB_DATA: ClubData[] = [
    { slug: 'river', name: 'RIVER', proper: 'River', a: '#e30613', b: '#ffffff', words: ['red-and-white', 'rojo y blanco'],
        stadium: S('Más Monumental', 'MÁS MONUMENTAL', 85018, 'CABA'), rival: { slug: 'boca', kind: 'clasico' } },
    { slug: 'boca', name: 'BOCA', proper: 'Boca', a: '#103f91', b: '#f7c800', words: ['blue-and-gold', 'azul y oro'],
        stadium: S('Alberto J. Armando (La Bombonera)', 'LA BOMBONERA', 54000, 'CABA'), rival: { slug: 'river', kind: 'clasico' } },
    { slug: 'independiente', name: 'INDEPENDIENTE', proper: 'Independiente', a: '#d4181f', b: '#ffffff', words: ['red-and-white', 'rojo y blanco'],
        stadium: S('Libertadores de América', 'LIBERTADORES DE AMÉRICA', 48000, 'Buenos Aires'), rival: { slug: 'racing', kind: 'clasico' } },
    { slug: 'san-lorenzo', name: 'SAN LORENZO', proper: 'San Lorenzo', a: '#1b3a7a', b: '#b3202f', words: ['blue-and-red', 'azul y grana'],
        stadium: S('Pedro Bidegain (Nuevo Gasómetro)', 'NUEVO GASÓMETRO', 47090, 'CABA'), rival: { slug: 'huracan', kind: 'clasico' } },
    { slug: 'racing', name: 'RACING', proper: 'Racing', a: '#6cb4ee', b: '#ffffff', words: ['sky-blue-and-white', 'celeste y blanco'],
        stadium: S('Presidente Perón (Cilindro)', 'EL CILINDRO', 41000, 'Buenos Aires'), rival: { slug: 'independiente', kind: 'clasico' } },
    { slug: 'rosario-central', name: 'ROSARIO CENTRAL', proper: 'Central', a: '#1a3f8a', b: '#f7c800', words: ['blue-and-yellow', 'azul y amarillo'],
        stadium: S('Gigante de Arroyito', 'GIGANTE DE ARROYITO', 41654, 'Santa Fe'), rival: { slug: 'newells', kind: 'clasico' } },
    { slug: 'velez', name: 'VÉLEZ', proper: 'Vélez', a: '#1a46a0', b: '#ffffff', words: ['white-and-blue', 'blanco y azul'],
        stadium: S('José Amalfitani', 'JOSÉ AMALFITANI', 49540, 'CABA'), rival: { slug: 'ferro', kind: 'clasico' } },
    { slug: 'huracan', name: 'HURACÁN', proper: 'Huracán', a: '#d02828', b: '#ffffff', words: ['white-and-red', 'blanco y rojo'],
        stadium: S('Tomás Adolfo Ducó', 'TOMÁS A. DUCÓ', 48314, 'CABA'), rival: { slug: 'san-lorenzo', kind: 'clasico' } },
    { slug: 'lanus', name: 'LANÚS', proper: 'Lanús', a: '#8a1a3a', b: '#f0f0f0', words: ['maroon-and-white', 'granate y blanco'],
        stadium: S('Ciudad de Lanús', 'CIUDAD DE LANÚS', 46619, 'Buenos Aires'), rival: { slug: 'banfield', kind: 'clasico' } },
    { slug: 'estudiantes', name: 'ESTUDIANTES', proper: 'Estudiantes', a: '#d02828', b: '#ffffff', words: ['red-and-white', 'rojo y blanco'],
        stadium: S('Único de La Plata', 'ÚNICO DE LA PLATA', 53000, 'Buenos Aires'), ground: 'unico', rival: { slug: 'gimnasia', kind: 'clasico' } },
    { slug: 'gimnasia', name: 'GIMNASIA', proper: 'Gimnasia', a: '#1a3a8a', b: '#ffffff', words: ['blue-and-white', 'azul y blanco'],
        stadium: S('Juan Carmelo Zerillo (Bosque)', 'EL BOSQUE', 24544, 'Buenos Aires'), ground: 'bosque', alsoAt: 'unico', rival: { slug: 'estudiantes', kind: 'clasico' } },
    { slug: 'newells', name: "NEWELL'S", proper: "Newell's", a: '#d02828', b: '#141414', words: ['red-and-black', 'rojo y negro'],
        stadium: S('Coloso Marcelo Bielsa', 'COLOSO M. BIELSA', 38095, 'Santa Fe'), rival: { slug: 'rosario-central', kind: 'clasico' } },
    // Belgrano (the real clásico) has no crest: re-pointed to the nearest crest club, Central Córdoba (Santiago del Estero), the closest to Córdoba.
    { slug: 'talleres', name: 'TALLERES', proper: 'Talleres', a: '#1a2a6a', b: '#ffffff', words: ['navy-and-white', 'azul y blanco'],
        stadium: S('Mario Alberto Kempes', 'MARIO A. KEMPES', 57000, 'Córdoba'), ground: 'kempes', rival: { slug: 'central-cordoba', kind: 'caliente' } },
    { slug: 'aldosivi', name: 'ALDOSIVI', proper: 'Aldosivi', a: '#f2c218', b: '#1f8a3a', words: ['yellow-and-green', 'amarillo y verde'],
        stadium: S('José María Minella', 'JOSÉ M. MINELLA', 35354, 'Buenos Aires'), rival: { slug: 'sarmiento', kind: 'caliente' } },
    { slug: 'argentinos', name: 'ARGENTINOS', proper: 'Argentinos', a: '#d02828', b: '#ffffff', words: ['red-and-white', 'rojo y blanco'],
        stadium: S('Diego Armando Maradona (La Paternal)', 'DIEGO A. MARADONA', 24380, 'CABA'), rival: { slug: 'godoy-cruz', kind: 'caliente' } },
    // Clásico del Oeste: Vélez and Ferro.
    { slug: 'ferro', name: 'FERRO', proper: 'Ferro', a: '#007f3b', b: '#ffffff', words: ['green-and-white', 'verde y blanco'],
        stadium: S('Arquitecto Ricardo Etcheverri (Caballito)', 'ARQ. R. ETCHEVERRI', 24442, 'CABA'), rival: { slug: 'velez', kind: 'clasico' } },
    // Tigre (the real clásico) has no crest: re-pointed to Vélez, the nearest crest club in Greater Buenos Aires.
    { slug: 'platense', name: 'PLATENSE', proper: 'Platense', a: '#6b4a2a', b: '#ffffff', words: ['brown-and-white', 'marrón y blanco'],
        stadium: S('Ciudad de Vicente López', 'CIUDAD DE VICENTE LÓPEZ', 28530, 'Buenos Aires'), rival: { slug: 'velez', kind: 'caliente' } },
    { slug: 'banfield', name: 'BANFIELD', proper: 'Banfield', a: '#1f9a4a', b: '#ffffff', words: ['green-and-white', 'verde y blanco'],
        stadium: S('Florencio Sola', 'FLORENCIO SOLA', 33000, 'Buenos Aires'), rival: { slug: 'lanus', kind: 'clasico' } },
    { slug: 'sarmiento', name: 'SARMIENTO', proper: 'Sarmiento', a: '#1f9a4a', b: '#ffffff', words: ['green-and-white', 'verde y blanco'],
        stadium: S('Eva Perón', 'EVA PERÓN', 22000, 'Buenos Aires'), rival: { slug: 'aldosivi', kind: 'caliente' } },
    { slug: 'atletico-tucuman', name: 'ATL. TUCUMÁN', proper: 'Atlético Tucumán', a: '#6cb4ee', b: '#ffffff', words: ['sky-blue-and-white', 'celeste y blanco'],
        stadium: S('José Fierro (Monumental José Fierro)', 'MONUMENTAL J. FIERRO', 32700, 'Tucumán'), rival: { slug: 'central-cordoba', kind: 'caliente' } },
    { slug: 'colon', name: 'COLÓN', proper: 'Colón', a: '#d02828', b: '#141414', words: ['red-and-black', 'rojo y negro'],
        stadium: S('Brigadier General Estanislao López (Cementerio de los Elefantes)', 'BRIGADIER LÓPEZ', 33716, 'Santa Fe'), rival: { slug: 'union', kind: 'clasico' } },
    { slug: 'union', name: 'UNIÓN', proper: 'Unión', a: '#d02828', b: '#ffffff', words: ['red-and-white', 'rojo y blanco'],
        stadium: S('15 de Abril', '15 DE ABRIL', 26000, 'Santa Fe'), rival: { slug: 'colon', kind: 'clasico' } },
    { slug: 'defensa', name: 'DEFENSA', proper: 'Defensa', a: '#f2c218', b: '#1f9a4a', words: ['yellow-and-green', 'amarillo y verde'],
        stadium: S('Norberto Tomaghello', 'NORBERTO TOMAGHELLO', 20000, 'Buenos Aires'), rival: { slug: 'banfield', kind: 'caliente' } },
    { slug: 'central-cordoba', name: 'CENTRAL CÓRDOBA', proper: 'Central Córdoba', a: '#2a2a2e', b: '#ffffff', words: ['black-and-white', 'blanco y negro'],
        stadium: S('Madre de Ciudades', 'MADRE DE CIUDADES', 30000, 'Santiago del Estero'), rival: { slug: 'atletico-tucuman', kind: 'caliente' } },
    // crest clubs that are not on Ema's stadium list: opponents only
    { slug: 'arsenal', name: 'ARSENAL', proper: 'Arsenal', a: '#7ab0e0', b: '#d02828', words: ['sky-blue-and-red', 'celeste y rojo'], stadium: null, rival: { slug: 'patronato', kind: 'caliente' } },
    { slug: 'godoy-cruz', name: 'GODOY CRUZ', proper: 'Godoy Cruz', a: '#1a46a0', b: '#ffffff', words: ['blue-and-white', 'azul y blanco'], stadium: null, rival: { slug: 'argentinos', kind: 'caliente' } },
    { slug: 'patronato', name: 'PATRONATO', proper: 'Patronato', a: '#d02828', b: '#141414', words: ['red-and-black', 'rojo y negro'], stadium: null, rival: { slug: 'arsenal', kind: 'caliente' } },
];

export const CREST_SLUGS: string[] = CLUB_DATA.map(c => c.slug);
export const clubData = (slug: string): ClubData => CLUB_DATA.find(c => c.slug === slug) ?? CLUB_DATA[1];
/** The clubs a player can support: crest and stadium both. */
export const PICKABLE: ClubData[] = CLUB_DATA.filter(c => c.stadium);

// ---------------------------------------------------------------- capacity (the designer's call: it only changes queue density and rent)
/** Tunables: small under 30,000, mid 30,000-50,000, large over 50,000. `spawn` scales the line and the rush; `rent` is the night's rent. */
export const CAPACITY_TIERS: Record<Tier, { spawn: number; rent: number }> = {
    small: { spawn: 0.9, rent: 22 },
    mid: { spawn: 1.0, rent: 25 },
    large: { spawn: 1.15, rent: 28 },
};
export const SMALL_BELOW = 30000, LARGE_ABOVE = 50000;
/** A shared ground (Gimnasia LP also plays at the Único) counts with the ground's own capacity. */
export function capacityOf(c: ClubData): number
{
    const shared = c.alsoAt ? CLUB_DATA.find(o => o.ground === c.alsoAt)?.stadium?.capacity : undefined;
    return shared ?? c.stadium?.capacity ?? 30000;
}
export const tierOf = (c: ClubData): Tier => { const n = capacityOf(c); return n < SMALL_BELOW ? 'small' : n > LARGE_ABOVE ? 'large' : 'mid'; };

/** Do these two clubs play at the same ground? (Estudiantes and Gimnasia LP at the Único.) */
export function sharesGround(a: ClubData, b: ClubData): boolean
{
    const ga = [a.ground, a.alsoAt].filter(Boolean), gb = [b.ground, b.alsoAt].filter(Boolean);
    return ga.some(g => gb.includes(g));
}

/** Format 85018 as 85.018 (es-AR) or 85,018 (en). */
export const fmtCapacity = (n: number, es: boolean): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, es ? '.' : ',');
