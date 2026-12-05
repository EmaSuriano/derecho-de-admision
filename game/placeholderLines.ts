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
    // Conditional and late papers (PR 2). A fan rummages and hands one paper a few seconds late (Play.ts handLate).
    'late.found': [
        [
            'Wait, wait, here\'s the other one.',
            'Ah, it was in my back pocket. Here.',
            'Sorry, this one too.',
            'Hold on... it was in my jacket. Here.',
        ],
        [
            'Pará, pará, acá está el otro.',
            'Ah, estaba en el bolsillo de atrás. Tomá.',
            'Perdón, este también.',
            'Esperá... lo tenía en la campera. Tomá.',
        ],
    ],
    // The player asks for a paper the fan does not hand over: the same pool for a fan who is exempt by today's rules and
    // for a fan who should have it and has not, so only the rulebook decides (docs/design/rules-and-documents.md).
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
    // The player asks for a paper that is already on the tray or the desk.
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
    // Conditional papers (PR 2): the rule text in the book and the morning briefing from the day it narrows.
    'rule.member.sections': ['Fans in the {sections} stands need a CLUB MEMBERSHIP PASS: renewal date not passed, CELESTE crest. Other stands need none.', 'Los hinchas de las tribunas {sections} necesitan el CARNET DE SOCIO: cuota al día y escudo de CELESTE. Las demás tribunas, no.'],
    'rule.vax.age': ['Fans aged {age} or over (born on or before {born}) need a VACCINATION CARD with a dose on or after {date}. Younger fans need none.', 'Los hinchas de {age} años o más (nacidos hasta el {born}) necesitan el CARNET DE VACUNACIÓN, con una dosis desde el {date}. Los más jóvenes, no.'],
    'brief.late': ['Some fans will still be digging for a paper: it may turn up after a few seconds.', 'Algunos hinchas se rebuscarán un papel en el bolsillo: puede aparecer a los pocos segundos.'],
    'brief.ask': ['Missing a paper? Tap the rule in the book, then the empty tray, to ask for it.', '¿Falta un papel? Tocá la regla en el libro y después la bandeja vacía para pedirlo.'],
    'brief.changed': ['Changed today', 'Cambia hoy'],
    'hint.ask': ['To ask for a paper: tap its rule in the book, then the empty tray', 'Para pedir un papel: tocá su regla en el libro y después la bandeja vacía'],
    // The rejection notice (Papers, Please style): a fan with no ticket gets a blank slip from the booth printer once their
    // papers are on the desk, and the stamp lands on it. Title, the two captions, and the prompts about it.
    'doc.notice': ['REJECTION NOTICE', 'CONSTANCIA DE RECHAZO'],
    'notice.name': ['NAME', 'NOMBRE'],
    'notice.date': ['DATE', 'FECHA'],
    'hint.noticefirst': ['No ticket: put the papers on the desk, then the notice from the printer', 'Sin entrada: poné los papeles en el escritorio y después la constancia de la impresora'],
    'hint.noticestamped': ['The notice is already stamped. Slide the papers back', 'La constancia ya está sellada. Devolvé los papeles'],
    'hint.noticestampfirst': ['No ticket: stamp the notice before sliding the papers back', 'Sin entrada: sellá la constancia antes de devolver los papeles'],
    // The Vitalicio pass (Ema, 5 Dec 2026; replaces the VIP pass): a lifetime member's club card, VITALICIO where the renewal date goes,
    // checked against the run's Vitalicio list (names and member numbers) in the rulebook.
    'doc.vitalicio': ['LIFETIME MEMBER', 'SOCIO VITALICIO'],
    'cap.vitalicio': ['EXPIRES', 'VENCE'],
    'vitalicio.word': ['LIFETIME', 'VITALICIO'],
    'vitalicio.typo': ['LIFETIEM', 'VITALISIO'],
    'tab.VITALICIO': ['LIFETIME', 'VITALICIOS'],
    'rule.vitalicio': ['A LIFETIME MEMBER shows a club card that says LIFETIME, plus ID and ticket. It counts as the membership pass. Name and number must be on the list: {list}.', 'Un SOCIO VITALICIO muestra un carnet que dice VITALICIO, más DNI y entrada. Vale como carnet de socio. Nombre y número tienen que estar en la lista: {list}.'],
    'rule.basic-docs.press': ['Every fan shows a NATIONAL ID CARD and a MATCH TICKET. The press shows its credential instead of a ticket.', 'Todo hincha muestra su DNI y su ENTRADA. La prensa muestra su credencial en lugar de la entrada.'],
    'short.vitalicio': ['Lifetime pass not valid', 'Carnet vitalicio inválido'],
    'confess.vip-number': ['The number? I must\'ve written it down wrong... it\'s a lifetime thing. Who remembers?', '¿El número? Lo debo haber anotado mal... es de toda la vida, ¿quién se acuerda?'],
    'confess.vip-word': ['That\'s how the club printed it, I swear.', 'Así me lo imprimieron en el club, te lo juro.'],
} as const satisfies Record<string, readonly [string, string]>;
