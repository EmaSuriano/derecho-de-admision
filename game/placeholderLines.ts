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
            'Afternoon, boss. Here you go.',
            'Hi. I won\'t keep you.',
            'Evening. Hell of a queue, eh?',
            'There you go, chief.',
            'Hey. You can already hear them inside from here.',
            'Hello. Is this moving today, or are we here till half-time?',
        ],
        [
            'Buenas, jefe. Acá tenés.',
            'Hola. Tomá, no te voy a entretener.',
            'Buenas. Qué fila, ¿eh?',
            'Ahí tenés, maestro.',
            'Che, buenas. Se escucha de acá adentro.',
            'Hola. ¿Hoy se mueve esto o nos quedamos hasta el segundo tiempo?',
        ],
    ],
    // Nervous: fidgety, in a hurry or uneasy, but never about one paper or one flaw (clean fans say these too).
    'greet.nervous': [
        [
            'Uh... hi. Sorry, I\'m a bit wound up.',
            'Sorry, sorry, my hands are shaking. Freezing out here.',
            'Quick, please, they\'re already singing inside.',
            'Hi... I always get like this at these booths.',
            'Here. Er... take your time. Or don\'t. I don\'t know.',
            'Is it always this slow? Here, here, my heart\'s going.',
        ],
        [
            'Eh... buenas. Disculpá, estoy un toque nervioso.',
            'Perdón, perdón, me tiemblan las manos. Hace un frío de locos.',
            'Rápido, porfa, que adentro ya están cantando.',
            'Hola... siempre me pongo nervioso en estas boleterías.',
            'Tomá. Eh... tomate tu tiempo. O no, no sé.',
            '¿Siempre es tan lento esto? Tomá, tomá, que se me va el pulso.',
        ],
    ],
    'ask.none': [
        [
            'That one doesn\'t apply to me.',
            'I don\'t need that one, do I?',
            'That\'s not for me, boss.',
        ],
        [
            'Eso no me corresponde.',
            'Ese no me corresponde, ¿no?',
            'No me corresponde, jefe.',
        ],
    ],
    'ask.given': [
        [
            'I already gave it to you.',
            'It\'s right there in front of you, boss.',
        ],
        [
            'Ya te lo di.',
            'Está ahí nomás, jefe.',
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
    'brief.ask': ['Missing a paper? Tap the rule in the book, then the empty tray, to ask for it.', '¿Falta un papel? Tocá su regla en el libro y después la bandeja vacía para pedirlo.'],
    'hint.ask': ['To ask for a paper: tap its rule in the book, then the empty tray', 'Para pedir un papel: tocá su regla en el libro y después la bandeja vacía'],
} as const satisfies Record<string, readonly [string, string]>;
