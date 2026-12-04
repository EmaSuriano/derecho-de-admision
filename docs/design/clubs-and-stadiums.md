# Clubs and stadiums

*Shipped. Source: `game/clubs.ts`. Crest files live under `art-sets/real/art/crests/<slug>.png` (and `crests/small/`). A club is **pickable** when it has both a crest and a `stadium`. Three crest clubs are opponents only.*

On New Game the player picks one of the 24 pickable clubs (`PICKABLE`). That club becomes the home side at its own stadium (`chooseClub` in `game/run.ts`). The last club is remembered in the save (`club`, default `boca`).

`REAL_CLUBS` in `game/config.ts` is the one switch between this real set and the fictional CELESTE set. Flip it with `node art-sets/switch.mjs on|off` from the repo root — that also copies the matching art.

## Capacity tiers

| Tier | Capacity | Spawn (queue and rush) | Rent |
| --- | --- | --- | --- |
| small | < 30,000 (`SMALL_BELOW`) | ×0.9 | 22 |
| mid | 30,000–50,000 | ×1.0 | 25 |
| large | > 50,000 (`LARGE_ABOVE`) | ×1.15 | 28 |

`capacityOf` uses a shared ground's capacity when the club has `alsoAt`. **Gimnasia** lists El Bosque (24,544) but `alsoAt: 'unico'`, so the game treats Gimnasia as **large** (Único, 53,000) for rent and spawn. Pay per fan and heat do not change with capacity.

Kempes is only Talleres in this data set. Belgrano and Instituto have no crests, so they are not in the game.

## Pickable clubs

Rivals: `clasico` is a real clásico, `caliente` is the nearest-club fallback when the real rival has no crest (or, for Vélez / Argentinos / Platense, the shipped pairing). **Clásicos are not always reciprocal as day-8 fixtures:** Ferro's rival is Vélez (Clásico del Oeste), but Vélez's day-8 fixture stays Argentinos, so that club's existing derby and taunts stay unchanged (`game/clubs.ts` comment).

| Slug | Name | Stadium (short) | Capacity | Province | Tier (as coded) | Day-8 rival | Kind |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `river` | RIVER | MÁS MONUMENTAL | 85,018 | CABA | large | `boca` | Clásico |
| `boca` | BOCA | LA BOMBONERA | 54,000 | CABA | large | `river` | Clásico |
| `independiente` | INDEPENDIENTE | LIBERTADORES DE AMÉRICA | 48,000 | Buenos Aires | mid | `racing` | Clásico |
| `san-lorenzo` | SAN LORENZO | NUEVO GASÓMETRO | 47,090 | CABA | mid | `huracan` | Clásico |
| `racing` | RACING | EL CILINDRO | 41,000 | Buenos Aires | mid | `independiente` | Clásico |
| `rosario-central` | ROSARIO CENTRAL | GIGANTE DE ARROYITO | 41,654 | Santa Fe | mid | `newells` | Clásico |
| `velez` | VÉLEZ | JOSÉ AMALFITANI | 49,540 | CABA | mid | `argentinos` | Partido caliente |
| `huracan` | HURACÁN | TOMÁS A. DUCÓ | 48,314 | CABA | mid | `san-lorenzo` | Clásico |
| `lanus` | LANÚS | CIUDAD DE LANÚS | 46,619 | Buenos Aires | mid | `banfield` | Clásico |
| `estudiantes` | ESTUDIANTES | ÚNICO DE LA PLATA | 53,000 | Buenos Aires | large | `gimnasia` | Clásico |
| `gimnasia` | GIMNASIA | EL BOSQUE (also plays at the Único) | 24,544 listed; **53,000 used** | Buenos Aires | **large** | `estudiantes` | Clásico |
| `newells` | NEWELL'S | COLOSO M. BIELSA | 38,095 | Santa Fe | mid | `rosario-central` | Clásico |
| `talleres` | TALLERES | MARIO A. KEMPES | 57,000 | Córdoba | large | `central-cordoba` | Partido caliente |
| `aldosivi` | ALDOSIVI | JOSÉ M. MINELLA | 35,354 | Buenos Aires | mid | `sarmiento` | Partido caliente |
| `argentinos` | ARGENTINOS | DIEGO A. MARADONA | 24,380 | CABA | small | `velez` | Partido caliente |
| `ferro` | FERRO | ARQ. R. ETCHEVERRI | 24,442 | CABA | small | `velez` | Clásico |
| `platense` | PLATENSE | CIUDAD DE VICENTE LÓPEZ | 28,530 | Buenos Aires | small | `velez` | Partido caliente |
| `banfield` | BANFIELD | FLORENCIO SOLA | 33,000 | Buenos Aires | mid | `lanus` | Clásico |
| `sarmiento` | SARMIENTO | EVA PERÓN | 22,000 | Buenos Aires | small | `aldosivi` | Partido caliente |
| `atletico-tucuman` | ATL. TUCUMÁN | MONUMENTAL J. FIERRO | 32,700 | Tucumán | mid | `central-cordoba` | Partido caliente |
| `colon` | COLÓN | BRIGADIER LÓPEZ | 33,716 | Santa Fe | mid | `union` | Clásico |
| `union` | UNIÓN | 15 DE ABRIL | 26,000 | Santa Fe | small | `colon` | Clásico |
| `defensa` | DEFENSA | NORBERTO TOMAGHELLO | 20,000 | Buenos Aires | small | `banfield` | Partido caliente |
| `central-cordoba` | CENTRAL CÓRDOBA | MADRE DE CIUDADES | 30,000 | Santiago del Estero | mid (exactly 30,000) | `atletico-tucuman` | Partido caliente |

Fallback notes in the code:

- Talleres' real clásico is Belgrano, who has no crest: re-pointed to Central Córdoba (Santiago del Estero), the closest crest club to Córdoba.
- Platense's real clásico is Tigre, who has no crest: re-pointed to Vélez, the nearest crest club in Greater Buenos Aires.

## Opponent-only clubs

Crest, no stadium (`stadium: null`). They can appear as days 1–7 opponents. They cannot be picked, and they have no day-8 rival of their own.

| Slug | Name |
| --- | --- |
| `arsenal` | ARSENAL |
| `godoy-cruz` | GODOY CRUZ |
| `patronato` | PATRONATO |

## Shared grounds

| Ground id | Stadium | Clubs |
| --- | --- | --- |
| `unico` | Único de La Plata (53,000) | Estudiantes (`ground: 'unico'`); Gimnasia (`alsoAt: 'unico'`) |
| `bosque` | El Bosque (24,544) | Gimnasia (`ground: 'bosque'`) |
| `kempes` | Mario A. Kempes (57,000) | Talleres only in this set |

`sharesGround` is true when two clubs share a `ground` or `alsoAt` id. The shared-ground derby twist (home-looking tickets) is implemented for Estudiantes / Gimnasia.

## Fictional set

When `REAL_CLUBS` is false: home is CELESTE at ESTADIO CELESTE. The six clubs are CELESTE, ROJINEGRO, VERDINEGRO, GRANATE, AURINEGRO, NARANJA, drawn with generic striped shields. Rent is `RENT_COST` (25). Spawn is ×1.0.

## Adding a club

See the repo README section "Adding a club", in short:

1. Crest art at `art-sets/real/art/crests/<slug>.png` and `crests/small/<slug>.png`. Add the slug to `CRESTS` in `art-sets/switch.mjs`, then run `node art-sets/switch.mjs on`.
2. A `CLUB_DATA` entry in `game/clubs.ts` (names, colours, `words: [en, es-AR]`, stadium or `null`, `rival` if pickable).
3. A kit in `game/kits.ts` (`solid`, `stripes`, `sash`, `band`, `vee` or `halves`).
4. Optional chant, chant tag and taunts in `CLUB_CHANTS` in `game/fanLines.ts`.
