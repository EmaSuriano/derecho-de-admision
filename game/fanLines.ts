// Fan dialogue from Hooligan: pools are [en[], es[]], index-aligned, same shape as i18n L.
// Source: content/dialogue/fan-lines.json (chamuyos, arrivals, reactions, queue, chants).
// The two Ema-approved unmapped lines (no pyro or drunkenness rule yet) live in `flavor`.
// Line counts:
//     8  excuse.expired-id
//     8  excuse.ticket-date
//     8  excuse.name
//     8  excuse.photo
//     8  excuse.no-ticket
//     8  excuse.gate
//     8  excuse.ticket-crest
//     8  excuse.vax-old
//     8  excuse.no-vax
//     8  excuse.member-old
//     8  excuse.member-crest
//     8  excuse.no-member
//     8  excuse.unlisted
//     8  excuse.press-outlet
//     8  excuse.press-date
//     8  excuse.city
//     8  excuse.section
//     8  excuse.rival
//     8  excuse.rival-hidden
//    14  arrival.valid
//     4  hello.home
//     6  hello.rival
//     6  hello.vip
//     6  hello.press
//    10  hello.bribe (from bribe pool)
//    14  denied
//    10  approved
//    20  queue
//     8  bluff
//     8  fine
//     2  flavor (unmapped pyro + Avellaneda lines)
//     1  chants.river.chant+tag
//     3  chants.river.taunts
//     1  chants.boca.chant+tag
//     3  chants.boca.taunts
//     1  chants.independiente.chant+tag
//     3  chants.independiente.taunts
//     1  chants.san-lorenzo.chant+tag
//     3  chants.san-lorenzo.taunts
//     1  chants.racing.chant+tag
//     3  chants.racing.taunts
//     1  chants.rosario-central.chant+tag
//     3  chants.rosario-central.taunts
//     1  chants.velez.chant+tag
//     3  chants.velez.taunts
//     1  chants.ferro.chant+tag
//     3  chants.ferro.taunts
//     1  chants.huracan.chant+tag
//     3  chants.huracan.taunts
//     1  chants.lanus.chant+tag
//     3  chants.lanus.taunts
//     1  chants.estudiantes.chant+tag
//     3  chants.estudiantes.taunts
//     1  chants.gimnasia.chant+tag
//     3  chants.gimnasia.taunts
//     1  chants.newells.chant+tag
//     3  chants.newells.taunts
//     1  chants.talleres.chant+tag
//     3  chants.talleres.taunts
//     1  chants.aldosivi.chant+tag
//     3  chants.aldosivi.taunts
//     1  chants.argentinos.chant+tag
//     3  chants.argentinos.taunts
//     1  chants.platense.chant+tag
//     3  chants.platense.taunts
//     1  chants.banfield.chant+tag
//     3  chants.banfield.taunts
//     1  chants.sarmiento.chant+tag
//     3  chants.sarmiento.taunts
//     1  chants.atletico-tucuman.chant+tag
//     3  chants.atletico-tucuman.taunts
//     1  chants.union.chant+tag
//     3  chants.union.taunts
//     1  chants.defensa.chant+tag
//     3  chants.defensa.taunts
//     1  chants.central-cordoba.chant+tag
//     3  chants.central-cordoba.taunts
//     1  chants.arsenal.chant+tag
//     0  chants.arsenal.taunts
//     1  chants.colon.chant+tag
//     0  chants.colon.taunts
//     1  chants.godoy-cruz.chant+tag
//     0  chants.godoy-cruz.taunts
//     1  chants.patronato.chant+tag
//     0  chants.patronato.taunts

export const EXCUSE_KINDS = [
    "expired-id",
    "ticket-date",
    "name",
    "photo",
    "no-ticket",
    "gate",
    "ticket-crest",
    "vax-old",
    "no-vax",
    "member-old",
    "member-crest",
    "no-member",
    "unlisted",
    "press-outlet",
    "press-date",
    "city",
    "section",
    "rival",
    "rival-hidden",
] as const;
export type ExcuseKind = typeof EXCUSE_KINDS[number];

export const FAN_LISTS = {
    "excuse.expired-id": [
[
        "What do you mean the ID's expired? It's the same face, mate, look at me.",
        "Expired? I never look at that date, boss — look, it's me.",
        "I was gonna renew it next week, I swear. Don't be a stickler.",
        "The ID's a tad out of date, but this face hasn't expired, has it?",
        "The registry office is on strike, pal, that's why I didn't renew.",
        "Look at the photo, then look at me. The date's a technicality, c'mon.",
        "It's been expired two days. You're not bouncing me for that.",
        "Mum's got the renewal receipt, but she left it on the bus.",
    ],
[
        "¿Cómo que el DNI está vencido? Si la cara es la misma, boludo, mirame.",
        "¿Vencido? Nunca me fijo en esa fecha, jefe, mirá que soy yo.",
        "Lo iba a renovar la semana que viene, te lo juro, no seas ortiva.",
        "El DNI está un toque vencido, pero la cara no venció, ¿o sí?",
        "En el Registro están de paro, flaco, por eso no lo renové.",
        "Mirá la foto y mirame a mí. El papel es un detalle, dale.",
        "Está vencido de hace dos días, no me vas a rebotar por eso.",
        "Mi vieja tiene el recibo de la renovación, pero se quedó en el bondi.",
    ],
    ],
    "excuse.ticket-date": [
[
        "Wrong match? My cousin sold it to me — he swore it was for today.",
        "It's last fixture's ticket, but it's the same opponent, mate.",
        "The date's misprinted. The guy outside handed it to me like this.",
        "Today, tomorrow, it's the same tournament. Don't start.",
        "I bought it for Wednesday and they moved the match to today. Not my fault.",
        "Look closer — the 7 and the 1 look alike. Don't be a nitpicker.",
        "This one's for next week, but I'm already here. Just let me through.",
        "I got the day wrong, boss, but it's the same seat. C'mon.",
    ],
[
        "¿Otro partido? Me la vendió un primo, él dijo que era para hoy.",
        "Es la entrada de la fecha pasada, pero el rival es el mismo, boludo.",
        "La fecha está mal impresa, el muchacho de afuera me la dio así.",
        "Hoy, mañana, es el mismo campeonato, no jodás.",
        "La compré para el miércoles y lo pasaron a hoy, no es mi culpa.",
        "Mirá bien, que el 7 y el 1 se parecen, no seas tramposo.",
        "Esta es de la semana que viene, pero ya estoy acá, dejame pasar.",
        "Me equivoqué de día, jefe, pero el asiento es el mismo, dale.",
    ],
    ],
    "excuse.name": [
[
        "A stadium ban, me? That's some other bloke with the same name — there's a thousand Gómezes.",
        "The surname on the ticket's misspelled. That's the booth's typo, not mine.",
        "It's my brother's ID, but we look the same. You won't even notice.",
        "One paper says Fernández, the other says Fernandes. Same person, pal.",
        "I got married and didn't update everything, that's why they don't match, okay?",
        "The middle name wouldn't fit on the ticket, that's why it looks like someone else.",
        "There's a typo on the ticket. The guy at the window had sausage fingers.",
        "It's not some other guy — it's me with the name back to front. Look properly.",
    ],
[
        "¿Derecho de admisión yo? Ese es otro con el mismo nombre, hay mil Gómez.",
        "El apellido en la entrada está mal escrito, es un error de la boletería, no mío.",
        "Es el DNI de mi hermano, pero somos casi iguales, no vas a notar la diferencia.",
        "En un papel soy Fernández y en el otro Fernandes, es la misma persona, flaco.",
        "Me casé y no actualicé todo, por eso no coinciden, ¿okey?",
        "Lo del segundo nombre no entra en la entrada, por eso parece otro.",
        "Hay un typo en el ticket, el muchacho del puesto lo cargó con los dedos gordos.",
        "No es otro tipo, soy yo con el nombre dado vuelta, mirá bien.",
    ],
    ],
    "excuse.photo": [
[
        "It's an old photo, pal. I cut my hair and grew the moustache. It's me.",
        "Fine, I don't look like that. They took the ID photo when I was sixteen.",
        "A mate lent me the ID, but look at me — I've got an honest face.",
        "I only wear the glasses for the ID. I'm not some other guy.",
        "I got a tan over the summer, that's why the photo looks paler. C'mon.",
        "That's not me? Check the ear, boss. The ear never lies.",
        "My face is puffy from all the shouting. Doesn't mean I'm somebody else.",
        "The photo's my cousin's. He looks just like me, don't be so suspicious.",
    ],
[
        "La foto es vieja, flaco, me corté el pelo y me dejé el bigote, soy yo.",
        "Está bien que no me parezco, la del DNI me la sacaron a los dieciséis.",
        "Me prestó el documento un amigo, pero mirame que tengo cara de honesto.",
        "Los lentes los uso nomás para el documento, no soy otro tipo.",
        "Me puse moreno en el verano, por eso la foto está más clara, dale.",
        "¿Esa no soy yo? Cotejá la oreja, jefe, la oreja no miente.",
        "Me hinché la cara de tanto gritar, no es que sea otro.",
        "La foto es de mi primo, se parece un montón, no seas desconfiado.",
    ],
    ],
    "excuse.no-ticket": [
[
        "Boss, my cousin's already inside with the ticket, I swear on my mum.",
        "A ticket? I thought the ID was enough. Nobody told me.",
        "I left it in the car, I swear. Let me go grab it and I'll be right back.",
        "I borrowed it off a kid in the queue, and now he's vanished. For fuck's sake.",
        "The turnstile at the other gate ate it. Why would I lie about that?",
        "I paid by transfer and the PDF never arrived. Check the system.",
        "It's in the pocket of my other trousers — the ones still in the wash.",
        "Today it's open house, no ticket needed. A regular from the terrace told me.",
    ],
[
        "Maestro, la entrada la tiene mi primo que ya está adentro, te lo juro por mi vieja.",
        "¿Una entrada? Pensé que con el DNI alcanzaba, nadie me avisó.",
        "La dejé en el auto, te lo juro, dejame ir a buscarla y vuelvo.",
        "Se la pedí prestada a un pibe de la fila, ahora no aparece, la concha de la lora.",
        "Me la comió el molinete de la otra puerta, mirá si te voy a mentir.",
        "Pagué por transferencia y no me llegó el PDF, fijate en el sistema.",
        "Está en el bolsillo del otro pantalón, el que se quedó en el lavarropas.",
        "Hoy entran de arriba, no hace falta entrada, me dijo un soberano de la popular.",
    ],
    ],
    "excuse.gate": [
[
        "This gate's closed? Nobody told me, for fuck's sake!",
        "I've always come in this gate, since '98. Don't change it on me now.",
        "The ticket says Gate C, but C is on the other side of the planet. Work with me.",
        "They sold me this gate because the others were sold out. Not my problem.",
        "A and B look the same on the paper. Don't bounce me over one letter.",
        "The gate letter's misprinted. Check the rest, it's spotless.",
        "Let me walk over to the gate that's actually open. I'm not trying it on.",
        "They opened this one too today. The security guy outside told me.",
    ],
[
        "¿Esta puerta está cerrada? ¡Nadie me avisó, la puta madre!",
        "Siempre entro por esta puerta, desde el noventa y ocho, no me vengas ahora.",
        "El ticket dice Puerta C, pero C queda del otro lado del mundo, bancame.",
        "Me vendieron esta puerta porque las otras estaban agotadas, no es mi problema.",
        "La A y la B se parecen en el papel, no me rebotes por una letra.",
        "Está mal impresa la puerta, fijate que el resto está impecable.",
        "Dejame cruzar a la puerta que sí está abierta, no soy un vivo.",
        "Hoy abrieron esta también, me dijo el de seguridad de afuera.",
    ],
    ],
    "excuse.ticket-crest": [
[
        "A crest is a crest... it was cheaper off the guy outside!",
        "The guy on the corner sold it to me with this crest on it. How would I know?",
        "The crest's a bit blurry, but it's CELESTE's, I swear.",
        "It's a reprint, that's why the crest looks off. It's not a fake.",
        "Someone got it off a reseller. The crest came like that, don't look at me like that.",
        "The printer used the wrong plate. I'm not a forger, mate.",
        "Look at the code, the code is fine. The little picture's a detail.",
        "If the paper's official, who cares about the little badge? Let me in.",
    ],
[
        "Un escudo es un escudo... ¡me salió más barato afuera!",
        "El muchacho de la esquina me la vendió con este escudo, yo qué sé.",
        "Está medio borroso el escudo, pero es de CELESTE, te lo juro.",
        "Es una reimpresión, por eso el escudo parece de otro, no es trucha.",
        "Me la consiguieron de una reventa, el escudo vino así, no me mires mal.",
        "El de la imprenta se equivocó de cliché, no soy un falsificador, boludo.",
        "Mirá el código, el código está bien, el dibujito es un detalle.",
        "Si el papel es oficial, el escudito qué más da, dejame entrar.",
    ],
    ],
    "excuse.vax-old": [
[
        "I was going to get the new dose next week, I swear.",
        "The date's a little behind, but it's the same vaccine, pal.",
        "The hospital had no appointments, that's why it's from a year ago. Don't be a stickler.",
        "The dose is out of date? Nobody told me, boss.",
        "I had it last year and I never got sick. That's good enough, right?",
        "They never updated the card. The new dose is on another slip I didn't bring.",
        "It's from the last campaign, but the sticker's genuine. Look.",
        "Two months out is not worth bouncing me. C'mon, the match is starting.",
    ],
[
        "Me iba a dar la dosis nueva la semana que viene, lo juro.",
        "La fecha está atrasada un toque, pero la vacuna es la misma, flaco.",
        "El hospital no tenía turnos, por eso es de hace un año, no seas ortiva.",
        "¿Está vencida la dosis? A mí no me avisó nadie, jefe.",
        "Me la puse el año pasado y no me enfermé nunca, alcanza, ¿no?",
        "El carnet no lo actualizaron, la dosis nueva está en otro papel que no traje.",
        "Es de la campaña anterior, pero el sticker es auténtico, mirá.",
        "Dos meses de diferencia no es para rebotarme, dale, empieza el partido.",
    ],
    ],
    "excuse.no-vax": [
[
        "The vaccination card? I left it at home, I swear on my mum.",
        "I didn't know they were asking for it today. Last week you didn't need it.",
        "My wife's got it in her bag, and she's already in through the other gate.",
        "I got choripán grease on it and it turned to mush. I couldn't bring it.",
        "I'm exempt, I've got a certificate, but I left it at work.",
        "I've got it on my phone. A screenshot won't do, boss?",
        "A guy in the other queue borrowed it and never gave it back, the bastard.",
        "They're not checking the card today, a kid in the line told me. Don't start.",
    ],
[
        "¿El carnet de vacunación? Me lo olvidé en casa, te lo juro por mamá.",
        "No sabía que lo pedían hoy, la semana pasada no hacía falta.",
        "Lo tiene mi señora en la cartera, ella ya entró por la otra puerta.",
        "Se me mojó en el choripán y se hizo un chicle, no lo pude traer.",
        "Estoy exento, tengo un certificado, pero lo dejé en el trabajo.",
        "En el celular lo tengo, ¿no te sirve una captura, jefe?",
        "Me lo pidió el de la otra cola y no me lo devolvió, ese hijo de puta.",
        "Hoy no controlan el carnet, me dijo un pibe de la fila, no me jodás.",
    ],
    ],
    "excuse.member-old": [
[
        "I was going to renew. Everything's so expensive. Cover me for this match.",
        "The dues lapsed yesterday. I'll pay tomorrow, don't leave me outside.",
        "The bank bounced the direct debit. The card's up to date in spirit.",
        "I renewed online and the email never came. Check the members' system.",
        "I've been a member since I was born. You're not bouncing me over a date, mate.",
        "My old man pays the dues and he forgot this month. Not my fault.",
        "The pass is expired but the membership number is the same. C'mon.",
        "I got unsigned by mistake and I already called the club. It's being sorted.",
    ],
[
        "Lo iba a renovar. Está todo muy caro, bancame esta fecha.",
        "La cuota se me venció ayer, mañana pago, no me dejes afuera.",
        "El débito no me lo tomó el banco, el carnet está al día en espíritu.",
        "Renové online y no me llegó el mail, fijate en el sistema de socios.",
        "Soy socio desde que nací, no me vas a rebotar por una fecha, boludo.",
        "Mi viejo paga la cuota y se olvidó este mes, no es mi culpa.",
        "Está vencido el carnet pero el número de socio es el mismo, dale.",
        "Me di de baja por error y ya llamé al club, estoy en trámite.",
    ],
    ],
    "excuse.member-crest": [
[
        "A member is a member, no? The crest is a detail.",
        "Someone lent me the pass, but I'm CELESTE too, all my life.",
        "The crest's faded, it looks like another club's, but it's ours.",
        "They printed it wrong at the club office. It's not a fake pass, boss.",
        "It's from when I was a member of the other club. I'm with this lot now, I swear.",
        "The plastic's old, they stuck the previous crest on it. Don't look at me like that.",
        "I bought the pass off a guy outside. The crest came like that.",
        "If the name's mine, who cares about the little badge? Don't be a nitpicker.",
    ],
[
        "¿Un socio es un socio, no? El escudo es un detalle.",
        "Me prestaron el carnet, pero yo también soy de CELESTE, de toda la vida.",
        "El escudo está descolorido, parece de otro, pero es el nuestro.",
        "Lo imprimieron mal en la sede, no es un carnet trucho, jefe.",
        "Es el carnet de cuando era socio del otro club, ahora soy de acá, te lo juro.",
        "El plástico es viejo, le pusieron el escudo anterior, no me mires así.",
        "Compré el carnet a un muchacho de afuera, el escudo vino así.",
        "Si el nombre soy yo, el escudito qué más da, no seas tramposo.",
    ],
    ],
    "excuse.no-member": [
[
        "A membership pass? I've been coming for years and they never asked!",
        "I left it at the corner bar, with my drink. I'll be back in a second.",
        "I am a member, I just didn't bring the plastic. I've got the number on my phone.",
        "They're letting non-members in today, it's a special fixture. That's what I was told.",
        "I applied and they still haven't issued it. I've got the receipt... at home.",
        "My brother the member already went in with both passes. Let me go fetch it.",
        "On the terrace they weren't asking for a pass. Why here, for fuck's sake?",
        "I left it in my other jacket, the match-day one. I'm not a gatecrasher.",
    ],
[
        "¿Carnet de socio? ¡Hace años que vengo y nunca me lo pidieron!",
        "Lo dejé en el bar de la esquina, con el vasito, vuelvo en un toque.",
        "Soy socio, no traje el plástico, tengo el número acá en el celular.",
        "Hoy dejan pasar a los no socios, es fecha especial, me dijeron.",
        "Lo tramité y todavía no me lo entregaron, tengo el comprobante... en casa.",
        "Mi hermano el socio ya entró con los dos carnets, dejame que te lo traiga.",
        "En la popular no pedían carnet, ¿por qué acá sí, la puta madre?",
        "Se me quedó en el otro saco, el de los partidos, no soy un colado.",
    ],
    ],
    "excuse.unlisted": [
[
        "Not on the list? Do you know who I am, kid?",
        "The president invited me personally. Look at the surname properly.",
        "I'm the plus-one of a gold-tier guest. He's already in the box, call him.",
        "My name's got a typo. Search something close, don't make me look bad.",
        "They added me last night on WhatsApp. Protocol forgot to print the new list.",
        "I'm standing in for the name on the list, he got sick. The pass is still good.",
        "Don't keep me waiting, they're filming me for TV. Come on.",
        "That list is out of date. Call the box office, right now.",
    ],
[
        "¿No estoy en la lista? ¿Sabés quién soy yo, pibe?",
        "Me invitó el presidente en persona, fijate bien el apellido.",
        "Estoy como acompañante del de oro, él ya está en el palco, llamalo.",
        "Mi nombre está con una typo, buscá parecido, no me hagas quedar mal.",
        "Me agregaron anoche por WhatsApp, el de protocolo se olvidó de imprimir.",
        "Soy el reemplazo del que figura, se enfermó, acá está el pase igual.",
        "No me hagas esperar, me están filmando para la tele, dale.",
        "La lista esa está desactualizada, llamá a la oficina de los palcos, ahora.",
    ],
    ],
    "excuse.press-outlet": [
[
        "We're a small outlet. Very independent. Very neighbourhood.",
        "The outlet's not on your little list, but I've got twenty thousand followers, pal.",
        "I freelance for everybody. Who cares about the logo, yeah?",
        "We changed our name last week. Before that we were the ones on the list.",
        "I'm the photographer for the guy who is accredited. He's already in with the small camera.",
        "It's a paper from the provinces. They didn't load it in. Not my fault.",
        "I printed the credential myself, but the outlet exists. Google it.",
        "I'm covering for a mate at the network. The pass is his, I'm the live unit.",
    ],
[
        "Somos un medio chico. Muy independiente. Muy de barrio.",
        "El medio no está en tu listita, pero tengo veinte mil seguidores, flaco.",
        "Laburo freelance para todos, ¿qué más da el logo, no?",
        "Nos cambiamos de nombre la semana pasada, antes éramos los de la lista.",
        "Soy el fotógrafo del que sí está acreditado, él ya entró con la cámara chica.",
        "Es un medio del interior, no los cargaron, no es mi culpa.",
        "La credencial la imprimí yo, pero el medio existe, googlealo.",
        "Hoy cubro para un amigo del canal, el pase es de él, yo soy el móvil.",
    ],
    ],
    "excuse.press-date": [
[
        "An old credential... it worked last time. Don't start.",
        "It's from last matchday, but it's the same tournament, boss.",
        "Press office never sent the new one. I've got the email chasing it.",
        "The date's off by a day, printer's error. Look at the rest of it.",
        "I'm accredited for the whole month. This is the usual laminated one.",
        "The current one is in the production van. The kid's still driving around.",
        "They weren't asking for a new date today. A colleague who's already in told me.",
        "Renewing it costs a fortune and we get paid in choripán. Give me a break.",
    ],
[
        "Una credencial vieja... la otra vez me sirvió, no jodás.",
        "Es de la fecha pasada, pero el torneo es el mismo, jefe.",
        "El de prensa no nos mandó la nueva, tengo el mail pidiéndola.",
        "La fecha está corrida un día, error de imprenta, mirá el resto.",
        "Me acreditaron para todo el mes, esta es la plastificada de siempre.",
        "La vigente está en el auto de producción, el pibe está dando vueltas.",
        "Hoy no pedían fecha nueva, me dijo un colega que ya entró.",
        "Renovarla cuesta una fortuna y cobramos en choripán, bancame.",
    ],
    ],
    "excuse.city": [
[
        "Forged? It cost me a fortune in Córdoba, don't mess me about!",
        "I'm from Córdoba, that's how the ID is. Not all of us were born in Buenos Aires, eh.",
        "I can't believe the Córdoba ban. I didn't forge a thing.",
        "I applied for it in Córdoba because I work there. It's not a fake document.",
        "Change the city in the system if you want, but the face is mine.",
        "There's a new card out, this is the old Córdoba one. It's still me.",
        "If everybody from Córdoba is barred, the stand's going to be empty, mate.",
        "I moved to Rosario years ago and never updated the issuing city. That's all.",
    ],
[
        "¿Trucho? ¡Me salió un montón de plata en Córdoba, no me jodás!",
        "Soy de Córdoba, el DNI es así, no todos nacimos en Buenos Aires, eh.",
        "La veda de Córdoba no me la puedo creer, yo no falsifiqué nada.",
        "Lo tramité en Córdoba porque laburo allá, no es un documento trucho.",
        "Cambiame la ciudad en el sistema si querés, pero la cara es mía.",
        "Hay una cédula nueva, esta es la vieja de Córdoba, igual soy yo.",
        "Si todos los de Córdoba están vetados, la tribuna va a quedar vacía, boludo.",
        "Me mudé a Rosario hace años, no actualicé el lugar de emisión, es todo.",
    ],
    ],
    "excuse.section": [
[
        "ESTE is closed? But my mates are in there, for fuck's sake!",
        "The ticket says OESTE. I didn't know only North and South were open today.",
        "They sold me ESTE because NORTE was sold out. What am I supposed to do now, pal.",
        "I'll switch sections, I'll sit in the South. Let me through and I'll sort myself out.",
        "They only just shut ESTE and OESTE. I already had the ticket, that's not fair.",
        "It's a printing error, I asked for the North terrace. Look at the rest of the ticket.",
        "My lads are already in the West. Don't leave me out here on my own, c'mon.",
        "It's the final, it's chaos, every section should count. Don't be a nitpicker.",
    ],
[
        "¿ESTE está cerrado? ¡Pero mis amigos están ahí, la puta que te parió!",
        "El ticket dice OESTE, no sabía que hoy solo abrían Norte y Sur.",
        "Me vendieron ESTE porque NORTE estaba agotado, ahora qué hago, flaco.",
        "Cambio de sector, me siento en el Sur, dejame pasar y me acomodo.",
        "ESTE y OESTE los cerraron recién, yo ya tenía la entrada, no es justo.",
        "Es un error de impresión, yo pedí popular Norte, mirá el resto del ticket.",
        "Mis pibes ya están en el Oeste, no me dejes solo afuera, dale.",
        "Hoy la final es un caos, todos los sectores cuentan, no seas tramposo.",
    ],
    ],
    "excuse.rival": [
[
        "No, no, this shirt's my brother's — I've been one of ours my whole life.",
        "I'm a neutral, I swear, I only came to watch the match.",
        "The shirt's a knock-off, I bought it because it was cheap. I support CELESTE.",
        "The badge on the ID is from when I was a kid. I support this lot now, I switched.",
        "I came with a mate from the other side, but I'm not one of them. Don't lump me in, boss.",
        "This isn't a rival shirt, it's an old home kit of ours. Have a proper look.",
        "Yeah, I work near their ground, that's why the papers look like that. I'm not one of them.",
        "Alright, I support the other lot, but I'm here in peace today. I won't even sing, I swear.",
    ],
[
        "No, no, esta camiseta es de mi hermano, yo soy de los nuestros de toda la vida.",
        "Soy un hincha neutral, te lo juro, vine a ver el partido nomás.",
        "La camiseta es trucha, la compré porque era barata, yo soy de CELESTE.",
        "El escudo del DNI es de cuando era chico, ahora soy de acá, cambié.",
        "Vine con un amigo de la otra, pero yo no, no me juntes, jefe.",
        "Esto no es una camiseta rival, es un modelo viejo de los nuestros, fijate.",
        "Sí, laburo cerca de su cancha, por eso el documento, no soy de ellos.",
        "Bueno, soy de la otra, pero hoy vengo en paz, no voy a cantar, lo juro.",
    ],
    ],
    "excuse.rival-hidden": [
[
        "Look at this CELESTE shirt. I'm one of ours, obviously.",
        "The ID's a bit faded, it got wet. I'm not hiding anything.",
        "The ticket says something else? Machine error. I'm home support, pal.",
        "Can't read the badge on the ID? Even better, then we don't have to argue. Let me in.",
        "I dressed in the home colours so I wouldn't wind up the buildup. Don't look at me like that.",
        "I'm from here, all my life. If you can't see it on the paper, it doesn't exist.",
        "The club line on the ticket is wrong. I asked for a home seat, I swear.",
        "I'm not one of the banned lot, boss. If I was, I'd have shown up in their shirt, wouldn't I?",
    ],
[
        "Mirá qué camiseta de CELESTE que tengo, soy de los nuestros, obvio.",
        "El documento está un poco borrado, se me mojó, no es que esconda nada.",
        "¿En la entrada dice otra cosa? Error de la máquina, yo soy local, papá.",
        "El escudito del DNI no se lee? Mejor, así no discutimos, dejame entrar.",
        "Hoy me vestí de local para no calentar la previa, no me mires mal.",
        "Soy de acá, de toda la vida, lo que no se ve en el papel no existe.",
        "La línea del club en el ticket está mal, yo pedí local, te lo juro.",
        "No soy de la veda, jefe, si fuera de la otra vendría con la camiseta, ¿no?",
    ],
    ],
    "arrival.valid": [
[
        "C'mon Celeste! Here are my papers, all in order.",
        "Big match today, eh! C'mon, I want to get in and sing.",
        "Afternoon, boss. ID and ticket, as it should be.",
        "I got here early so I wouldn't have to fight it. Look how tidy I came.",
        "You can already hear the terrace from here. Let me through or I'll miss the welcome.",
        "All spotless, not a dodgy date in sight. I'm a professional at this queue.",
        "Good afternoon, here's everything. I won't waste your time.",
        "I even brought the membership pass, paid up. You won't even have to think, eh.",
        "Smell of choripán, brother. Stamp me through quick, I'm starving.",
        "I've been CELESTE since the cradle. Papers are textbook, c'mon.",
        "I'm not going to feed you a line. It's all good, check at your leisure.",
        "The guy behind me is a sly one, I'm not. Look how lovely my ticket is.",
        "I came early, flask and papers and all. Do me the courtesy.",
        "I'm not here to argue today, I'm here to go in. It's all in order, boss.",
    ],
[
        "¡Vamos Celeste! Acá tenés mis papeles, todo en regla.",
        "¡Hoy hay partidazo, eh! Dale que quiero entrar a cantar.",
        "Buenas, jefe, DNI y entrada, como corresponde.",
        "Llegué temprano para no pelearla, mirá qué ordenado que vengo.",
        "La popular ya se escucha de acá, dejame pasar que me pierdo el recibimiento.",
        "Todo impecable, ni una fecha rara, soy un profesional de la fila.",
        "Buenas tardes, acá está todo, no te voy a hacer perder tiempo.",
        "Traje hasta el carnet de socio al día, no vas a tener que pensar, eh.",
        "Qué olor a choripán, hermano, aprobame rápido que me muero de hambre.",
        "Soy de CELESTE desde la cuna, papeles postales, dale.",
        "No te voy a chamuyar, está todo bien, revisá tranquilo.",
        "El de atrás mío es un vivo, yo no, mirá qué lindo que está mi ticket.",
        "Me vine con tiempo, con el termo y con los papeles, haceme el favor.",
        "Hoy no vengo a discutir, vengo a entrar, está todo en orden, jefe.",
    ],
    ],
    "hello.home": [
[
        "C'mon Celeste! Here are my papers.",
        "Big match today, eh?",
        "Hurry up, I'm going to miss kick-off!",
        "Good afternoon, boss.",
    ],
[
        "¡Vamos Celeste! Acá tenés mis papeles.",
        "¡Hoy hay partidazo, eh!",
        "¡Rápido, que me pierdo el inicio!",
        "Buenas tardes, jefe.",
    ],
    ],
    "hello.rival": [
[
        "I'm away support, but the ticket's in order. No trouble.",
        "We're allowed in today, right? Nice papers, shirt out in the open, no spiel.",
        "I came to back my lot, not to have a row at the gate. Let me through.",
        "I'm a well-behaved away fan. Look how organised I am.",
        "The ban isn't today, boss. Relax, here's everything.",
        "Nice booth. Can I go in? The away ticket's legit.",
    ],
[
        "Soy visita, pero vengo con la entrada en regla, sin bardo.",
        "Hoy se puede, ¿no? Papeles lindos, camiseta a la vista, sin chamuyo.",
        "Vine a alentar a los míos, no a pelearla en la puerta, dejame pasar.",
        "Soy un hincha de visita educado, mirá qué orden que traigo.",
        "La veda no es hoy, jefe, relajá, acá está todo.",
        "Qué lindo puesto. ¿Puedo pasar? Tengo la de visitante en regla.",
    ],
    ],
    "hello.vip": [
[
        "Thirty years in this stand, boss. Here you go.",
        "My old man used to bring me when I was a kid. I just never stopped coming.",
        "Afternoon. This terrace watched me grow up. I won't keep you.",
        "Those were the days, eh? I was already here when this stand was still made of wood.",
        "I'm one of those who show up rain or freezing cold. Here.",
        "Afternoon, boss. I've been in this stand all my life. C'mon, I want to get in and sing.",
    ],
[
        "Hace treinta años que vengo a esta tribuna, jefe. Acá tenés.",
        "Me traía mi viejo cuando era pibe. Después seguí viniendo yo.",
        "Buenas. Esta popular me vio crecer, no te voy a entretener.",
        "Che, qué épocas. Yo ya estaba acá cuando la tribuna era de madera.",
        "Soy de los que vienen igual, llueva o haga un frío de locos. Tomá.",
        "Buenas, jefe. Toda una vida en esta popular. Dale, que quiero entrar a cantar.",
    ],
    ],
    "hello.press": [
[
        "Press. I need the tunnel before kick-off.",
        "Two minutes, I've got a live report.",
        "Today's credential, outlet's on the list. Don't make me miss the anthem.",
        "I'm heading to the mixed zone, boss. If you stop me, the piece is dead.",
        "Camera and pass, all in order. Let me through, they're already coming out.",
        "I'm not here to sing, I'm here to work. Open the press gate.",
    ],
[
        "Prensa. Necesito el túnel antes del inicio.",
        "Dos minutos, tengo un móvil en vivo.",
        "Credencial de hoy, medio de la lista, no me hagas perder el himno.",
        "Voy al mixed zone, jefe, si me frenás se cae la nota.",
        "Cámara y pase, todo en regla, dejame pasar que ya están saliendo.",
        "No vengo a cantar, vengo a laburar, abrime la puerta de prensa.",
    ],
    ],
    "hello.bribe": [
[
        "C'mon, I'll slip you a coin and we'll be mates.",
        "Psst... maybe you look the other way? Rent's due for you too, right? Take this.",
        "This isn't a bribe, it's a little gift. For a coffee, boss.",
        "I'll leave a note under the ID. You didn't see a thing, and neither did I.",
        "Fifteen coins and this little paper disappears from your memory. Deal?",
        "I'm not a crook, it's a little nudge. Everybody does it at this gate.",
        "Here. And maybe look a little less closely at the crest, it's a bit off today, yeah?",
        "The family still has to eat, mate. Keep this and stamp me through.",
        "If you let me in, there's as much again when I come out. Fan's honour.",
        "It's not much, but it's honest... alright, it's not honest, but it is money.",
    ],
[
        "Dale, te tiro una moneda y quedamos como amigos.",
        "Psst... ¿y si mirás para otro lado? El alquiler también te llega a vos, ¿no? Tomá.",
        "Esta no es una coima, es un presente, para el café, jefe.",
        "Te dejo un billete abajo del documento, vos no viste nada, yo tampoco.",
        "Quince monedas y este papelito desaparece de tu memoria, trato hecho.",
        "No soy un delincuente, es un empujoncito, todos lo hacen en esta puerta.",
        "Tomá, y fijate menos el escudo, que hoy está medio raro, ¿sí?",
        "La familia come igual, boludo, quedate con esto y sellá positivo.",
        "Si me aprobás, hay otro tanto cuando salga, palabra de hincha.",
        "No es mucho, pero es honesto... bueno, no es honesto, pero es plata.",
    ],
    ],
    "denied": [
[
        "You're a snitch, brother. A bloody snitch.",
        "Go work the booth at the amargos' ground.",
        "Fine, I'll go in the other door, you mug.",
        "For fuck's sake, you think you're a cop now.",
        "You're stealing the match from me, you bastard.",
        "Write my name down. We'll see each other next matchday, eh.",
        "Go on, bounce me. Next time you want a drink on the terrace, nobody's got one for you.",
        "You're a joyless sod, pal. Anyone would think you don't like football.",
        "You'll leave the stand empty at this rate. Love the judgement.",
        "Don't shout the stamp in my face, I got it, you nitpicker.",
        "Nice tough-guy act. Don't complain later if they whistle at you from outside.",
        "Go on, stamp it, play the big man. We'll watch the match on a TV on the corner anyway.",
        "What a snitch move, for fuck's sake.",
        "You bounced me over a scrap of paper. You're a killjoy straight out of the manual.",
    ],
[
        "Sos un botón, hermano, un botón.",
        "Andá a laburar a la cancha de los amargos.",
        "Bueno, entro por la otra puerta, gil.",
        "La concha de la lora, te creés policía ahora.",
        "Me estás robando el partido, hijo de puta.",
        "Anotame el apellido, que en la próxima fecha nos vemos, eh.",
        "Rebotame, rebotame, después pedís agua en la popular y nadie te da.",
        "Qué amargo que sos, flaco, parece que no te gusta el fútbol.",
        "Vas a dejar la tribuna vacía de tanto rechazar, copado el criterio.",
        "No me grites el sello en la cara, ya entendí, tramposo.",
        "Buena la de durito, después no te quejes si te silban de afuera.",
        "Andá, sellá, hacete el vivo, el partido lo vemos igual en un televisor de la esquina.",
        "Qué botón que te mandaste, la puta que te parió.",
        "Me rebotaste por un papelito, sos un ortiva de manual.",
    ],
    ],
    "approved": [
[
        "That's it, boss! I knew you were one of the good ones.",
        "C'mon then, I owe you a choripán, brother.",
        "C'mon Celeste! Thank you, I won't forget this.",
        "Nice one. Not everybody in the ticket booth has a heart.",
        "Stamp me quick, the drum's getting away from me, let's go!",
        "You're a legend, bloody hell, I'm going in to sing.",
        "That's the stuff. Now let's fill the terrace, see you inside.",
        "I appreciate it, pal. Hope you get a little bonus for that.",
        "That's how you do it — not being a killjoy. I owe you one.",
        "Up the CELESTE! This ticket booth guy is one of ours.",
    ],
[
        "¡Eso, mi jefe! Sabía que eras de los buenos.",
        "Dale, que te debo un choripán, hermano.",
        "¡Vamos Celeste! Gracias, no te voy a olvidar.",
        "Bien ahí, no todos en la boletería tienen corazón.",
        "Sellame rápido que se me escapa el bombo, ¡vamos!",
        "Sos un capo, la puta madre, adentro a cantar.",
        "Buena esa, ahora a llenar la popular, nos vemos adentro.",
        "Te lo agradezco, flaco, ojalá te toque un aguinaldo.",
        "Eso se hace, no ser un ortiva, te debo una.",
        "¡Arriba CELESTE! Este de la boletería es de los nuestros.",
    ],
    ],
    "queue": [
[
        "Get a move on, the match is kicking off, for fuck's sake!",
        "This ticket booth guy is slower than VAR!",
        "Open the gate, the choripán's going cold!",
        "Whoa, you bounced the Tano! He'll be waiting on the corner for you tomorrow, eh.",
        "Move the stamp, ticket booth guy, we're going to miss the first half!",
        "The queue's around the block, speed it up a bit, brother!",
        "Stop leafing through everything, ticket booth guy, it's not the Bible!",
        "They're going to retire this one at the window. You couldn't find anyone slower!",
        "Let the terrace sing, and somebody wake the ticket booth guy!",
        "If you keep this up, ticket booth guy, we'll be watching the second half in the street!",
        "A bit of wrist, boss, there are people with kids behind us!",
        "The ticket booth guy's staring at the ID like it's a Picasso!",
        "C'mon, it smells of flares and onions, open up already!",
        "Don't play the clever one with the papers, hurry up, mate!",
        "The buildup's dying out here, for fuck's sake!",
        "The ticket booth guy is more stuck than VAR in the rain!",
        "Wave the guy in front through, it's all fine, we can see from here!",
        "If you bounce one more, the queue's going to sing you the whole songbook, eh!",
        "A little stamp, a little stamp, the ticket booth guy's fallen asleep!",
        "And there they are, and there they are, the ticket booth guy won't let us in...!",
    ],
[
        "¡Dale que empieza el partido, la puta que te parió!",
        "¡Este de la boletería es más lento que el VAR!",
        "¡Abrí la puerta que se nos enfría el choripán!",
        "¡Uh, lo rebotaste al Tano! Mañana te espera en la esquina, eh.",
        "¡Mové el sello, el de la boletería, que se nos va el primer tiempo!",
        "¡La fila da la vuelta a la manzana, acelerá un poco, hermano!",
        "¡Dejá de hojear tanto, el de la boletería, no es la Biblia!",
        "¡A este lo van a jubilar en la ventanilla, más lento no se consigue!",
        "¡Que cante la popular, y que despierte el de la boletería!",
        "¡Si seguís así, el de la boletería, nos comemos el segundo tiempo en la calle!",
        "¡Un poco de muñeca, jefe, que atrás hay gente con nenes!",
        "¡El de la boletería se quedó mirando el DNI como si fuera un Picasso!",
        "¡Dale, hay olor a bengala y a cebolla, abrí de una vez!",
        "¡No te hagas el vivo con los papeles, apurate, boludo!",
        "¡La previa se nos está muriendo acá afuera, la concha de la lora!",
        "¡El de la boletería está más trabado que el VAR en la lluvia!",
        "¡Pasalo al de adelante, está todo bien, se ve de acá!",
        "¡Si rebotás a uno más, la fila te va a cantar de todo, eh!",
        "¡Un sellito, un sellito, que el de la boletería se quedó dormido!",
        "¡Y ya lo ve, y ya lo ve, el de la boletería no nos deja entrar...!",
    ],
    ],
    "bluff": [
[
        "That's fine! Check it yourself.",
        "I've got no idea what you mean.",
        "Everything's normal there.",
        "You're seeing it wrong, boss, I swear there's nothing off.",
        "Compare them again, you're confusing yourself.",
        "If something was wrong, would I be standing here with a straight face, mate?",
        "Take your time, you won't find a thing. I'll put my name on that.",
        "I checked that before I came. It's spotless.",
    ],
[
        "¡Eso está bien! Fijate vos.",
        "No sé de qué hablás.",
        "Ahí está todo normal.",
        "Estás viendo mal, jefe, te juro que no hay nada raro.",
        "Compará otra vez, te estás confundiendo solo.",
        "Si hubiera algo mal, ¿te vendría con esa cara de palo, boludo?",
        "Revisá tranquilo, no me vas a encontrar nada, te lo firmo.",
        "Eso lo miré yo antes de venir, está impecable.",
    ],
    ],
    "fine": [
[
        "They both say the same, boss.",
        "That's all in order. Look again.",
        "Nothing wrong there, I swear.",
        "Compare them slowly, you'll see it adds up.",
        "I brought everything in order. Don't make me miss the welcome.",
        "I'm an ordinary fan, ordinary papers. No spiel here.",
        "Have another look. I'm telling you it's good this time.",
        "Call a supervisor if you want, they'll tell you the same.",
    ],
[
        "Dicen lo mismo, jefe.",
        "Está todo en orden. Mirá de nuevo.",
        "No hay nada mal ahí, te lo juro.",
        "Compará despacio, vas a ver que cierra.",
        "Traje todo en regla, no me hagas perder el recibimiento.",
        "Soy un hincha común, papeles comunes, no hay chamuyo acá.",
        "Fijate otra vez, que esta vez te digo que está bien.",
        "Si querés llamá a un supervisor, pero te va a decir lo mismo.",
    ],
    ],
    "flavor": [
[
        "It's just a little flare, for the barra's birthday, don't be a killjoy.",
        "I'm not pissed, pal, I've been walking all the way from Avellaneda.",
    ],
[
        "Es una bengalita nomás, para el cumple de la hinchada, no seas ortiva.",
        "No estoy en pedo, flaco, es que vengo caminando desde Avellaneda.",
    ],
    ],
} as const;

export type ClubChant = {
    readonly chantTag: readonly [string, string];
    readonly chant: readonly [string, string];
    readonly nicknames: readonly [readonly string[], readonly string[]];
    readonly taunts: readonly [readonly string[], readonly string[]];
    readonly rival: string | null;
    readonly pickable: boolean;
};

export const CLUB_CHANTS: { readonly [slug: string]: ClubChant } = {
    "river": {
        chantTag: ["River Plate", "River Plate"],
        chant: ["And there they are, and there they are, it's the team of River Plate...", "Y ya lo ve, y ya lo ve, es el equipo de River Plate..."],
        nicknames: [
            ["the Millionaires", "la Banda", "the Biggest"],
            ["los Millonarios", "la Banda", "el Más Grande"],
        ],
        taunts: [
            ["The Bombonera is falling down, falling down, falling down...", "The Ribera lot came to shout and they're leaving quiet as mice.", "Cardboard Xeneizes, la Banda's leaving them voiceless today."],
            ["La Bombonera se cae, se cae, se cae...", "Los de la Ribera vinieron a gritar y se van calladitos.", "Xeneizes de cartón, hoy la Banda los deja sin voz."],
        ],
        rival: "boca",
        pickable: true,
    },
    "boca": {
        chantTag: ["Boca Juniors", "Boca Juniors"],
        chant: ["And there they are, and there they are, it's the team of Boca Juniors...", "Y ya lo ve, y ya lo ve, es el equipo de Boca Juniors..."],
        nicknames: [
            ["the Xeneizes", "the Ribera lot", "Blue and Gold"],
            ["los Xeneizes", "los de la Ribera", "el Azul y Oro"],
        ],
        taunts: [
            ["The chickens came in a limousine and they're going home on the bus.", "The Banda from across the way, always crying to the referee.", "Fake millionaires: today the Ribera sings and you lot stay quiet."],
            ["Las gallinas vinieron en limusina y se van en colectivo.", "La Banda de enfrente siempre llorando al árbitro.", "Millonarios de mentira, hoy la Ribera canta y ustedes callan."],
        ],
        rival: "river",
        pickable: true,
    },
    "independiente": {
        chantTag: ["the Rojo", "el Rojo"],
        chant: ["And there they are, and there they are, it's the team of the Rojo...", "Y ya lo ve, y ya lo ve, es el equipo de el Rojo..."],
        nicknames: [
            ["the Rojo", "the Red Devils", "the King of Cups"],
            ["el Rojo", "los Diablos Rojos", "el Rey de Copas"],
        ],
        taunts: [
            ["Cardboard Academy, today the Rojo's teaching them the lesson.", "The lot from the other side of Avellaneda came to watch, and they'll leave quiet.", "Let the Acadé surrender, let the Acadé surrender..."],
            ["La Academia de cartón, hoy el Rojo les enseña la lección.", "Los de Avellaneda de al lado vinieron a mirar, se van a callar.", "Que se rinda la Acadé, que se rinda la Acadé..."],
        ],
        rival: "racing",
        pickable: true,
    },
    "san-lorenzo": {
        chantTag: ["the Cyclone", "el Ciclón"],
        chant: ["And there they are, and there they are, it's the team of the Cyclone...", "Y ya lo ve, y ya lo ve, es el equipo de el Ciclón..."],
        nicknames: [
            ["the Cyclone", "the Crows", "the Saints"],
            ["el Ciclón", "los Cuervos", "los Santos"],
        ],
        taunts: [
            ["The Globo popped, it popped, it popped...", "The Quemeros came to fly and they're staying on the ground.", "Today the Cyclone's walking off with the Globo, as usual."],
            ["El Globo se pinchó, se pinchó, se pinchó...", "Los quemeros vinieron a volar y se quedan en el piso.", "Hoy el Ciclón se lleva al Globo puesto, como siempre."],
        ],
        rival: "huracan",
        pickable: true,
    },
    "racing": {
        chantTag: ["the Acadé", "la Acadé"],
        chant: ["And there they are, and there they are, it's the team of the Acadé...", "Y ya lo ve, y ya lo ve, es el equipo de la Acadé..."],
        nicknames: [
            ["the Academy", "the Acadé", "the First Great"],
            ["la Academia", "la Acadé", "el Primer Grande"],
        ],
        taunts: [
            ["Let the amargo surrender, let the amargo surrender...", "The amargos are crying in their little house, as usual.", "The Rojo next door, ice-cold and amargo, as usual."],
            ["Que se rinda el amargo, que se rinda el amargo...", "Los amargos lloran en su casita, como siempre.", "El Rojo de al lado, pecho frío y amargo, como siempre."],
        ],
        rival: "independiente",
        pickable: true,
    },
    "rosario-central": {
        chantTag: ["the Canallas", "los Canallas"],
        chant: ["And there they are, and there they are, it's the team of the Canallas...", "Y ya lo ve, y ya lo ve, es el equipo de los Canallas..."],
        nicknames: [
            ["the Canallas", "the Canalla", "the Rosario Academy"],
            ["los Canallas", "el Canalla", "la Academia rosarina"],
        ],
        taunts: [
            ["The Lepra doesn't get better, they're left crying in the Coloso.", "Cardboard red-and-blacks, today the Canalla's shutting them up.", "They came from the other side of the park and they're leaving quiet."],
            ["La Lepra no se cura, se queda en el Coloso llorando.", "Rojinegros de cartón, hoy el Canalla les tapa la boca.", "Del otro lado del parque vinieron y se van callados."],
        ],
        rival: "newells",
        pickable: true,
    },
    "velez": {
        chantTag: ["the Fortín", "el Fortín"],
        chant: ["And there they are, and there they are, it's the team of the Fortín...", "Y ya lo ve, y ya lo ve, es el equipo de el Fortín..."],
        nicknames: [
            ["the Fortín", "the Veedett", "the Fort of Liniers"],
            ["el Fortín", "el Veedett", "el Fortín de Liniers"],
        ],
        taunts: [
            ["Ferro came off the rails, off the rails, off the rails...", "The Caballito lot came to Liniers and they're leaving without a whistle.", "Today the Fortín stands firm, and Ferro isn't getting in."],
            ["El Ferro se descarriló, se descarriló, se descarriló...", "Los de Caballito vinieron a Liniers y se van sin silbato.", "Hoy el Fortín aguanta y Ferro no entra."],
        ],
        rival: "ferro",
        pickable: true,
    },
    "ferro": {
        chantTag: ["the Railwaymen", "el Verdolaga"],
        chant: ["And there they are, and there they are, it's the team of the Railwaymen...", "Y ya lo ve, y ya lo ve, es el equipo del Verdolaga..."],
        nicknames: [
            ["the Railwaymen", "the Green of Caballito", "the Carril Oeste"],
            ["el Verdolaga", "el Verde de Caballito", "el Carril Oeste"],
        ],
        taunts: [
            ["The Fortín's lost its stronghold, lost its stronghold, lost its stronghold...", "The Liniers lot came by train and they're leaving without a ticket.", "Today the Verdolaga's on track, and Vélez can't stop the train."],
            ["El Fortín se quedó sin fortaleza, sin fortaleza, sin fortaleza...", "Los de Liniers vinieron en tren y se vuelven sin boleto.", "Hoy el Verdolaga va sobre rieles y Vélez no frena el tren."],
        ],
        rival: "velez",
        pickable: true,
    },
    "huracan": {
        chantTag: ["the Globo", "el Globo"],
        chant: ["And there they are, and there they are, it's the team of the Globo...", "Y ya lo ve, y ya lo ve, es el equipo de el Globo..."],
        nicknames: [
            ["the Globo", "the Quemeros", "the Globo of Parque Patricios"],
            ["el Globo", "los Quemeros", "el Globo de Parque Patricios"],
        ],
        taunts: [
            ["The Cyclone fizzled out, fizzled out, fizzled out...", "The crows came to caw and they're left without a voice.", "Today the Globo flies and the Cyclone's left crying in Boedo."],
            ["El Ciclón se desinfló, se desinfló, se desinfló...", "Los cuervos vinieron a graznar y se quedan sin voz.", "Hoy el Globo vuela y el Ciclón se queda en Boedo llorando."],
        ],
        rival: "san-lorenzo",
        pickable: true,
    },
    "lanus": {
        chantTag: ["the Granate", "el Granate"],
        chant: ["And there they are, and there they are, it's the team of the Granate...", "Y ya lo ve, y ya lo ve, es el equipo de el Granate..."],
        nicknames: [
            ["the Granate", "the Maroon", "the Cyclone of the South"],
            ["el Granate", "la Granate", "el Ciclón del Sur"],
        ],
        taunts: [
            ["The Taladro snapped, it snapped, it snapped...", "The southern neighbours came to drill and they're leaving bent.", "Today the Granate paints the night and the Taladro can't make a hole."],
            ["El Taladro se rompió, se rompió, se rompió...", "Los del Sur de al lado vinieron a perforar y se van torcidos.", "Hoy el Granate pinta la noche y el Taladro no hace un agujero."],
        ],
        rival: "banfield",
        pickable: true,
    },
    "estudiantes": {
        chantTag: ["the Pincha", "el Pincha"],
        chant: ["And there they are, and there they are, it's the team of the Pincha...", "Y ya lo ve, y ya lo ve, es el equipo de el Pincha..."],
        nicknames: [
            ["the Pincha", "the Lion", "the Pincharrata"],
            ["el Pincha", "el León", "el Pincharrata"],
        ],
        taunts: [
            ["The Lobo's on the prowl, but nobody's howling today.", "The Triperos came to the Único and they're leaving voiceless.", "Let the Lobo surrender, let the Lobo surrender..."],
            ["El Lobo está de ronda, pero hoy no aúlla nadie.", "Los triperos vinieron al Único y se van sin voz.", "Que se rinda el Lobo, que se rinda el Lobo..."],
        ],
        rival: "gimnasia",
        pickable: true,
    },
    "gimnasia": {
        chantTag: ["the Lobo", "el Lobo"],
        chant: ["And there they are, and there they are, it's the team of the Lobo...", "Y ya lo ve, y ya lo ve, es el equipo de el Lobo..."],
        nicknames: [
            ["the Lobo", "the Triperos", "the Wolf of El Bosque"],
            ["el Lobo", "los Triperos", "el Lobo de El Bosque"],
        ],
        taunts: [
            ["The Pincha popped, it popped, it popped...", "The Lion lot came to El Bosque and they're leaving without a roar.", "Today the Lobo howls and the Pincha stays mute."],
            ["El Pincha se pinchó, se pinchó, se pinchó...", "Los del León vinieron al Bosque y se van sin rugido.", "Hoy aúlla el Lobo y el Pincha se queda mudo."],
        ],
        rival: "estudiantes",
        pickable: true,
    },
    "newells": {
        chantTag: ["the Lepra", "la Lepra"],
        chant: ["And there they are, and there they are, it's the team of the Lepra...", "Y ya lo ve, y ya lo ve, es el equipo de la Lepra..."],
        nicknames: [
            ["the Lepra", "the Red-and-Blacks", "the Rosario Lepra"],
            ["la Lepra", "los Rojinegros", "la Lepra rosarina"],
        ],
        taunts: [
            ["The Canalla's got no soul left, no soul left...", "The Arroyito lot came to bark and they're leaving with their tails between their legs.", "Today the Lepra sings and the Canalla's hiding in the Gigante."],
            ["El Canalla se quedó sin alma, se quedó sin alma...", "Los de Arroyito vinieron a ladrar y se van con la cola entre las patas.", "Hoy la Lepra canta y el Canalla se esconde en el Gigante."],
        ],
        rival: "rosario-central",
        pickable: true,
    },
    "talleres": {
        chantTag: ["la T", "la T"],
        chant: ["And there they are, and there they are, it's the team of la T...", "Y ya lo ve, y ya lo ve, es el equipo de la T..."],
        nicknames: [
            ["la T", "the Matador", "the Blue-and-White"],
            ["la T", "el Matador", "el Albiazul"],
        ],
        taunts: [
            ["El Ferro came as visitors and they're going home with no whistle.", "The railwaymen from Santiago aren't getting through today, la T won't have it.", "Let el Ferro surrender, let el Ferro surrender..."],
            ["El Ferro vino de visita y se vuelve sin silbato.", "Los ferroviarios de Santiago hoy no pasan, la T no los deja.", "Que se rinda el Ferro, que se rinda el Ferro..."],
        ],
        rival: "central-cordoba",
        pickable: true,
    },
    "aldosivi": {
        chantTag: ["the Shark", "el Tiburón"],
        chant: ["And there they are, and there they are, it's the team of the Shark...", "Y ya lo ve, y ya lo ve, es el equipo de el Tiburón..."],
        nicknames: [
            ["the Shark", "the Atlantic Shark", "the Green-and-Yellow"],
            ["el Tiburón", "el Tiburón del Atlántico", "el Verde y Amarillo"],
        ],
        taunts: [
            ["The Green from Junín came to bite and they're leaving with no teeth.", "The Eva Perón lot aren't swimming today, the Shark's having them for dinner.", "Let the Guapo surrender, let the Guapo surrender..."],
            ["El Verde de Junín vino a morder y se queda sin dientes.", "Los del Eva Perón hoy no nadan, el Tiburón se los come.", "Que se rinda el Guapo, que se rinda el Guapo..."],
        ],
        rival: "sarmiento",
        pickable: true,
    },
    "argentinos": {
        chantTag: ["the Bicho", "el Bicho"],
        chant: ["And there they are, and there they are, it's the team of the Bicho...", "Y ya lo ve, y ya lo ve, es el equipo de el Bicho..."],
        nicknames: [
            ["the Bicho", "the Nursery", "the Bicho of La Paternal"],
            ["el Bicho", "el Semillero", "el Bicho de La Paternal"],
        ],
        taunts: [
            ["The Tomba's going back to the cellar, back to the cellar, back to the cellar...", "The Mendoza lot came to La Paternal and they're leaving without a vintage.", "Today the Bicho bites, and the Tomba can't keep up."],
            ["El Tomba vuelve a la bodega, vuelve a la bodega, vuelve a la bodega...", "Los mendocinos vinieron a La Paternal y se van sin cosecha.", "Hoy pica el Bicho y el Tomba no lo alcanza."],
        ],
        rival: "godoy-cruz",
        pickable: true,
    },
    "platense": {
        chantTag: ["the Squid", "el Calamar"],
        chant: ["And there they are, and there they are, it's the team of the Squid...", "Y ya lo ve, y ya lo ve, es el equipo de el Calamar..."],
        nicknames: [
            ["the Squid", "the Brown", "the Squid of Vicente López"],
            ["el Calamar", "el Marrón", "el Calamar de Vicente López"],
        ],
        taunts: [
            ["The Fortín's getting soaked, getting soaked, getting soaked...", "The Liniers lot came for a swim and the Squid's wrapping them up.", "Today the Squid's inking the water and the Fortín can't see the ball."],
            ["El Fortín se moja, se moja, se moja...", "Los de Liniers vinieron a nadar y el Calamar los envuelve.", "Hoy tinta el Calamar y el Fortín no ve la pelota."],
        ],
        rival: "velez",
        pickable: true,
    },
    "banfield": {
        chantTag: ["the Taladro", "el Taladro"],
        chant: ["And there they are, and there they are, it's the team of the Taladro...", "Y ya lo ve, y ya lo ve, es el equipo de el Taladro..."],
        nicknames: [
            ["the Taladro", "the Green", "the Drill of the South"],
            ["el Taladro", "el Verde", "el Taladro del Sur"],
        ],
        taunts: [
            ["The Granate faded, it faded, it faded...", "The Lanús lot came to paint the town and they're leaving colourless.", "Today the Taladro drills through and the Granate can't stop a cross."],
            ["El Granate se desteñó, se desteñó, se desteñó...", "Los de Lanús vinieron a pintarla y se van sin color.", "Hoy perfora el Taladro y el Granate no para un centro."],
        ],
        rival: "lanus",
        pickable: true,
    },
    "sarmiento": {
        chantTag: ["the Green", "el Verde"],
        chant: ["And there they are, and there they are, it's the team of the Green...", "Y ya lo ve, y ya lo ve, es el equipo de el Verde..."],
        nicknames: [
            ["the Green", "the Guapo", "the Green of Junín"],
            ["el Verde", "el Guapo", "el Verde de Junín"],
        ],
        taunts: [
            ["The Shark drowned, it drowned, it drowned...", "The Mar del Plata lot came for a swim and they're stuck on the shore.", "Today the Guapo doesn't surrender, and the Shark's going back to the sea."],
            ["El Tiburón se ahogó, se ahogó, se ahogó...", "Los de Mar del Plata vinieron a nadar y se quedan en la orilla.", "Hoy el Guapo no se rinde, y el Tiburón se vuelve al mar."],
        ],
        rival: "aldosivi",
        pickable: true,
    },
    "atletico-tucuman": {
        chantTag: ["the Decano", "el Decano"],
        chant: ["And there they are, and there they are, it's the team of the Decano...", "Y ya lo ve, y ya lo ve, es el equipo de el Decano..."],
        nicknames: [
            ["the Decano", "the Giant of the North", "the Tucumán Sky-Blues"],
            ["el Decano", "el Gigante del Norte", "el Celeste tucumano"],
        ],
        taunts: [
            ["El Ferro came off the rails, off the rails, off the rails...", "The Santiago lot came to the Fierro and they're going home with no song.", "Today the Decano sings and el Ferro doesn't whistle any more."],
            ["El Ferro se descarriló, se descarriló, se descarriló...", "Los de Santiago vinieron al Fierro y se vuelven sin canto.", "Hoy canta el Decano y el Ferro no silba más."],
        ],
        rival: "central-cordoba",
        pickable: true,
    },
    "union": {
        chantTag: ["the Tatengue", "el Tatengue"],
        chant: ["And there they are, and there they are, it's the team of the Tatengue...", "Y ya lo ve, y ya lo ve, es el equipo de el Tatengue..."],
        nicknames: [
            ["the Tatengue", "the Red of Santa Fe", "the Tatengue of Santa Fe"],
            ["el Tatengue", "el Rojo de Santa Fe", "el Tatengue de Santa Fe"],
        ],
        taunts: [
            ["The Canalla came to Santa Fe and they're going home voiceless.", "The Arroyito lot aren't barking today, the Tatengue's shutting them up.", "Let the Canalla surrender, let the Canalla surrender..."],
            ["El Canalla vino a Santa Fe y se vuelve sin voz.", "Los de Arroyito hoy no ladran, el Tatengue les tapa la boca.", "Que se rinda el Canalla, que se rinda el Canalla..."],
        ],
        rival: "rosario-central",
        pickable: true,
    },
    "defensa": {
        chantTag: ["the Hawk", "el Halcón"],
        chant: ["And there they are, and there they are, it's the team of the Hawk...", "Y ya lo ve, y ya lo ve, es el equipo de el Halcón..."],
        nicknames: [
            ["the Hawk", "the Hawk of Varela", "the Green-and-Yellow"],
            ["el Halcón", "el Halcón de Varela", "el Verde y Amarillo"],
        ],
        taunts: [
            ["The Taladro rusted, it rusted, it rusted...", "The southern neighbours came to drill and the Hawk's watching from above.", "Today the Hawk flies and the Taladro can't make a hole."],
            ["El Taladro se oxidó, se oxidó, se oxidó...", "Los del Sur de al lado vinieron a perforar y el Halcón los mira de arriba.", "Hoy vuela el Halcón y el Taladro no hace un agujero."],
        ],
        rival: "banfield",
        pickable: true,
    },
    "central-cordoba": {
        chantTag: ["el Ferro", "el Ferro"],
        chant: ["And there they are, and there they are, it's the team of el Ferro...", "Y ya lo ve, y ya lo ve, es el equipo de el Ferro..."],
        nicknames: [
            ["el Ferro", "the Railwaymen", "el Ferro of Santiago"],
            ["el Ferro", "el Ferroviario", "el Ferro de Santiago"],
        ],
        taunts: [
            ["The Decano's lost the lecture hall, lost the lecture hall...", "The Tucumán lot came to put on airs and they're going home with no song.", "Today el Ferro whistles and the Giant of the North doesn't answer."],
            ["El Decano se quedó sin cátedra, se quedó sin cátedra...", "Los de Tucumán vinieron a darse tono y se vuelven sin canto.", "Hoy silba el Ferro y el Gigante del Norte no responde."],
        ],
        rival: "atletico-tucuman",
        pickable: true,
    },
    "arsenal": {
        chantTag: ["el Arse", "el Arse"],
        chant: ["And there they are, and there they are, it's the team of el Arse...", "Y ya lo ve, y ya lo ve, es el equipo de el Arse..."],
        nicknames: [
            ["el Arse", "the Viaduct", "the Sarandí lot"],
            ["el Arse", "el Viaducto", "el de Sarandí"],
        ],
        taunts: [
            [],
            [],
        ],
        rival: "patronato",
        pickable: false,
    },
    "colon": {
        chantTag: ["the Sabalero", "el Sabalero"],
        chant: ["And there they are, and there they are, it's the team of the Sabalero...", "Y ya lo ve, y ya lo ve, es el equipo de el Sabalero..."],
        nicknames: [
            ["the Sabalero", "the Santa Fe lot", "the Sabalero of Santa Fe"],
            ["el Sabalero", "el de Santa Fe", "el Sabalero de Santa Fe"],
        ],
        taunts: [
            [],
            [],
        ],
        rival: "union",
        pickable: true,
    },
    "godoy-cruz": {
        chantTag: ["the Tomba", "el Tomba"],
        chant: ["And there they are, and there they are, it's the team of the Tomba...", "Y ya lo ve, y ya lo ve, es el equipo de el Tomba..."],
        nicknames: [
            ["the Tomba", "the Winemaker", "the Tomba of Mendoza"],
            ["el Tomba", "el Bodeguero", "el Tomba de Mendoza"],
        ],
        taunts: [
            [],
            [],
        ],
        rival: "argentinos",
        pickable: false,
    },
    "patronato": {
        chantTag: ["el Patrón", "el Patrón"],
        chant: ["And there they are, and there they are, it's the team of el Patrón...", "Y ya lo ve, y ya lo ve, es el equipo de el Patrón..."],
        nicknames: [
            ["el Patrón", "el Patrón of Paraná", "the Entre Ríos lot"],
            ["el Patrón", "el Patrón de Paraná", "el de Entre Ríos"],
        ],
        taunts: [
            [],
            [],
        ],
        rival: "arsenal",
        pickable: false,
    },
};
