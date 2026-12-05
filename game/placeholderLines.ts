// PLACEHOLDER LINES: the difficulty ramp (docs/design/rules-and-documents.md, 5 Dec 2026).
// Every line in this file is a stand-in until Hooligan writes the real ones. Same shapes as i18n.ts: a list is
// [en[], es[]] (index-aligned, the same length in both languages), a single line is [en, es].
// When Hooligan's lines land, replace the text here (or move the keys into fanLines.ts) and keep the keys.
// The keys, where each plays and the placeholder text are listed for Hooligan in the PR description.

/** Placeholder line pools (spread into `L` in i18n.ts). */
export const PLACEHOLDER_LISTS = {
    // Every fan's first words at the window, clean or flawed, at the same rates (fans.ts greeting, NERVOUS_RATE).
    // Neutral: an ordinary hello that says nothing about the papers.
    'greet.neutral': [
        [
            'Afternoon. Here you go.',
            'Hi, boss. My papers.',
            'Here, all yours.',
            'Evening. What a queue, eh?',
            'There you go, chief.',
            'Hello. Is it moving today?',
        ],
        [
            'Buenas. Acá tenés.',
            'Hola, jefe. Mis papeles.',
            'Tomá, todo tuyo.',
            'Buenas. Qué fila, ¿eh?',
            'Ahí tenés, maestro.',
            'Hola. ¿Hoy avanza esto?',
        ],
    ],
    // Nervous: fidgety, in a hurry or uneasy, but never about one paper or one flaw (clean fans say these too).
    'greet.nervous': [
        [
            'Uh... hi. Here. Is this all of it?',
            'Sorry, sorry, my hands are shaking. Cold out.',
            'Quick, please, they are already singing inside.',
            'Hi... I always get nervous at these booths.',
            'Here. Er... take your time. Or don\'t.',
            'Is it always this slow? Here, here.',
        ],
        [
            'Eh... hola. Tomá. ¿Está todo?',
            'Perdón, perdón, me tiemblan las manos. Hace frío.',
            'Rápido, porfa, que adentro ya están cantando.',
            'Hola... siempre me pongo nervioso en estas boleterías.',
            'Tomá. Eh... tomate tu tiempo. O no.',
            '¿Siempre es tan lento esto? Tomá, tomá.',
        ],
    ],
} as const satisfies Record<string, readonly [readonly string[], readonly string[]]>;

/** Placeholder single lines (spread into `T` in i18n.ts). */
export const PLACEHOLDER_T = {
    // The rejection notice (Papers, Please style): a fan with no ticket gets a blank slip from the booth printer once their
    // papers are on the desk, and the stamp lands on it. Title, the two captions, and the prompts about it.
    'doc.notice': ['REJECTION NOTICE', 'CONSTANCIA DE RECHAZO'],
    'notice.name': ['NAME', 'NOMBRE'],
    'notice.date': ['DATE', 'FECHA'],
    'hint.noticefirst': ['No ticket: put the papers on the desk, then the notice from the printer', 'Sin entrada: poné los papeles en el escritorio y después la constancia de la impresora'],
    'hint.noticestamped': ['The notice is already stamped. Slide the papers back', 'La constancia ya está sellada. Devolvé los papeles'],
    'hint.noticestampfirst': ['No ticket: stamp the notice before sliding the papers back', 'Sin entrada: sellá la constancia antes de devolver los papeles'],
} as const satisfies Record<string, readonly [string, string]>;
