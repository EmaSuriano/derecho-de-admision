# -*- coding: utf-8 -*-
"""Build fan-lines.md and fan-lines.json for Derecho de Admisión."""
from __future__ import annotations
import json
from pathlib import Path

OUT = Path(__file__).resolve().parent

def L(es: str, en: str, **kw):
    d = {"es": es, "en": en}
    d.update(kw)
    return d

# Exact es-AR lines Ema approved (must appear verbatim).
APPROVED = {
    "no-ticket": "Maestro, la entrada la tiene mi primo que ya está adentro, te lo juro por mi vieja.",
    "expired-id": "¿Cómo que el DNI está vencido? Si la cara es la misma, boludo, mirame.",
    "rival": "No, no, esta camiseta es de mi hermano, yo soy de los nuestros de toda la vida.",
    "name": "¿Derecho de admisión yo? Ese es otro con el mismo nombre, hay mil Gómez.",
    "bribe": "Dale, te tiro una moneda y quedamos como amigos.",
    "queue1": "¡Dale que empieza el partido, la puta que te parió!",
    "queue2": "¡Este de la boletería es más lento que el VAR!",
    "queue3": "¡Abrí la puerta que se nos enfría el choripán!",
    "queue4": "¡Uh, lo rebotaste al Tano! Mañana te espera en la esquina, eh.",
    "denied1": "Sos un botón, hermano, un botón.",
    "denied2": "Andá a laburar a la cancha de los amargos.",
    "denied3": "Bueno, entro por la otra puerta, gil.",
    "unmapped-flare": "Es una bengalita nomás, para el cumple de la hinchada, no seas ortiva.",
    "unmapped-drunk": "No estoy en pedo, flaco, es que vengo caminando desde Avellaneda.",
}

FLAW_INFO = [
    # kind, rule, from_day, source, label_en, label_es, notes
    ("expired-id", "id-expiry", 1, "game/fans.ts FLAWS", "Expired ID card", "DNI vencido", ""),
    ("ticket-date", "ticket-date", 1, "game/fans.ts FLAWS", "Ticket not for today", "Entrada de otro partido", ""),
    ("name", "names", 1, "game/fans.ts FLAWS", "Names did not match", "Los nombres no coinciden", ""),
    ("photo", "photo", 1, "game/fans.ts FLAWS", "Photo did not match", "La foto no coincide", ""),
    ("no-ticket", "basic-docs", 1, "game/fans.ts FLAWS", "Missing a required paper", "Faltaba un papel obligatorio", "Fan has no ticket. VIP/press use a pass instead; this flaw is for ticket holders."),
    ("gate", "gates", 2, "game/fans.ts FLAWS", "Gate closed today", "Puerta cerrada hoy", "Gates A–D; only some are open that day."),
    ("ticket-crest", "ticket-crest", 2, "game/fans.ts FLAWS", "Forged ticket crest", "Escudo trucho en la entrada", "Ticket should carry the home (CELESTE) crest."),
    ("no-member", "member", 3, "game/fans.ts FLAWS", "Membership not valid (missing pass)", "Carnet de socio inválido (falta el carnet)", ""),
    ("member-old", "member", 3, "game/fans.ts FLAWS", "Membership not valid (renewal passed)", "Carnet de socio inválido (cuota vencida)", ""),
    ("member-crest", "member", 3, "game/fans.ts FLAWS", "Membership not valid (wrong crest)", "Carnet de socio inválido (escudo ajeno)", ""),
    ("vax-old", "vax", 4, "game/fans.ts FLAWS", "Vaccination not valid (old dose)", "Vacunación no válida (dosis vieja)", ""),
    ("no-vax", "vax", 4, "game/fans.ts FLAWS", "Vaccination not valid (missing card)", "Vacunación no válida (falta el carnet)", ""),
    ("unlisted", "guest-list", 5, "game/fans.ts FLAWS", "VIP not on guest list", "VIP que no estaba en la lista", "VIP fans only."),
    ("press-outlet", "press-list", 6, "game/fans.ts FLAWS", "Press credential not valid (outlet)", "Credencial de prensa inválida (medio)", "Press fans only."),
    ("press-date", "press-list", 6, "game/fans.ts FLAWS", "Press credential not valid (date)", "Credencial de prensa inválida (fecha)", "Press fans only."),
    ("city", "city-ban", 7, "game/fans.ts FLAWS", "Suspended issuing city", "Ciudad de emisión suspendida", "IDs issued in CORDOBA are treated as forgeries."),
    ("section", "sections", 8, "game/fans.ts FLAWS", "Section closed today", "Sector cerrado hoy", "Final day: only NORTE and SUR are open; ESTE/OESTE are closed."),
    ("rival", "rival-ban", 3, "game/fans.ts rivalFlaw()", "Barred away fan (obvious)", "Visitante vetado (evidente)", "Away fans of today's opponent, from day 3 (BAN_FROM_DAY). Jersey and badge show the rival club."),
    ("rival-hidden", "rival-ban", 3, "game/fans.ts rivalFlaw()", "Barred away fan (hidden badge)", "Visitante vetado (escudo disimulado)", "Home jersey, faint ID badge; ticket club line gives them away. Current code uses confess.rival for this kind too."),
]

excuse = {}

excuse["expired-id"] = [
    L(APPROVED["expired-id"],
      "What do you mean the ID's expired? It's the same face, mate, look at me.",
      approved=True),
    L("¿Vencido? Nunca me fijo en esa fecha, jefe, mirá que soy yo.",
      "Expired? I never look at that date, boss — look, it's me."),
    L("Lo iba a renovar la semana que viene, te lo juro, no seas ortiva.",
      "I was gonna renew it next week, I swear. Don't be a stickler."),
    L("El DNI está un toque vencido, pero la cara no venció, ¿o sí?",
      "The ID's a tad out of date, but this face hasn't expired, has it?"),
    L("En el Registro están de paro, flaco, por eso no lo renové.",
      "The registry office is on strike, pal, that's why I didn't renew."),
    L("Mirá la foto y mirame a mí. El papel es un detalle, dale.",
      "Look at the photo, then look at me. The date's a technicality, c'mon."),
    L("Está vencido de hace dos días, no me vas a rebotar por eso.",
      "It's been expired two days. You're not bouncing me for that."),
    L("Mi vieja tiene el recibo de la renovación, pero se quedó en el bondi.",
      "Mum's got the renewal receipt, but she left it on the bus."),
]

excuse["ticket-date"] = [
    L("¿Otro partido? Me la vendió un primo, él dijo que era para hoy.",
      "Wrong match? My cousin sold it to me — he swore it was for today."),
    L("Es la entrada de la fecha pasada, pero el rival es el mismo, boludo.",
      "It's last fixture's ticket, but it's the same opponent, mate."),
    L("La fecha está mal impresa, el muchacho de afuera me la dio así.",
      "The date's misprinted. The guy outside handed it to me like this."),
    L("Hoy, mañana, es el mismo campeonato, no jodás.",
      "Today, tomorrow, it's the same tournament. Don't start."),
    L("La compré para el miércoles y lo pasaron a hoy, no es mi culpa.",
      "I bought it for Wednesday and they moved the match to today. Not my fault."),
    L("Mirá bien, que el 7 y el 1 se parecen, no seas tramposo.",
      "Look closer — the 7 and the 1 look alike. Don't be a nitpicker."),
    L("Esta es de la semana que viene, pero ya estoy acá, dejame pasar.",
      "This one's for next week, but I'm already here. Just let me through."),
    L("Me equivoqué de día, jefe, pero el asiento es el mismo, dale.",
      "I got the day wrong, boss, but it's the same seat. C'mon."),
]

excuse["name"] = [
    L(APPROVED["name"],
      "A stadium ban, me? That's some other bloke with the same name — there's a thousand Gómezes.",
      approved=True, adapted=True,
      adapt_note="derecho de admisión → stadium ban (not 'right of admission'); bloke added for voice"),
    L("El apellido en la entrada está mal escrito, es un error de la boletería, no mío.",
      "The surname on the ticket's misspelled. That's the booth's typo, not mine."),
    L("Es el DNI de mi hermano, pero somos casi iguales, no vas a notar la diferencia.",
      "It's my brother's ID, but we look the same. You won't even notice."),
    L("En un papel soy Fernández y en el otro Fernandes, es la misma persona, flaco.",
      "One paper says Fernández, the other says Fernandes. Same person, pal."),
    L("Me casé y no actualicé todo, por eso no coinciden, ¿okey?",
      "I got married and didn't update everything, that's why they don't match, okay?"),
    L("Lo del segundo nombre no entra en la entrada, por eso parece otro.",
      "The middle name wouldn't fit on the ticket, that's why it looks like someone else."),
    L("Hay un typo en el ticket, el muchacho del puesto lo cargó con los dedos gordos.",
      "There's a typo on the ticket. The guy at the window had sausage fingers."),
    L("No es otro tipo, soy yo con el nombre dado vuelta, mirá bien.",
      "It's not some other guy — it's me with the name back to front. Look properly."),
]

excuse["photo"] = [
    L("La foto es vieja, flaco, me corté el pelo y me dejé el bigote, soy yo.",
      "It's an old photo, pal. I cut my hair and grew the moustache. It's me."),
    L("Está bien que no me parezco, la del DNI me la sacaron a los dieciséis.",
      "Fine, I don't look like that. They took the ID photo when I was sixteen."),
    L("Me prestó el documento un amigo, pero mirame que tengo cara de honesto.",
      "A mate lent me the ID, but look at me — I've got an honest face."),
    L("Los lentes los uso nomás para el documento, no soy otro tipo.",
      "I only wear the glasses for the ID. I'm not some other guy."),
    L("Me puse moreno en el verano, por eso la foto está más clara, dale.",
      "I got a tan over the summer, that's why the photo looks paler. C'mon."),
    L("¿Esa no soy yo? Cotejá la oreja, jefe, la oreja no miente.",
      "That's not me? Check the ear, boss. The ear never lies."),
    L("Me hinché la cara de tanto gritar, no es que sea otro.",
      "My face is puffy from all the shouting. Doesn't mean I'm somebody else."),
    L("La foto es de mi primo, se parece un montón, no seas desconfiado.",
      "The photo's my cousin's. He looks just like me, don't be so suspicious."),
]

excuse["no-ticket"] = [
    L(APPROVED["no-ticket"],
      "Boss, my cousin's already inside with the ticket, I swear on my mum.",
      approved=True),
    L("¿Una entrada? Pensé que con el DNI alcanzaba, nadie me avisó.",
      "A ticket? I thought the ID was enough. Nobody told me."),
    L("La dejé en el auto, te lo juro, dejame ir a buscarla y vuelvo.",
      "I left it in the car, I swear. Let me go grab it and I'll be right back."),
    L("Se la pedí prestada a un pibe de la fila, ahora no aparece, la concha de la lora.",
      "I borrowed it off a kid in the queue, and now he's vanished. For fuck's sake.",
      adapted=True, adapt_note="la concha de la lora → for fuck's sake (not a literal translation)"),
    L("Me la comió el molinete de la otra puerta, mirá si te voy a mentir.",
      "The turnstile at the other gate ate it. Why would I lie about that?"),
    L("Pagué por transferencia y no me llegó el PDF, fijate en el sistema.",
      "I paid by transfer and the PDF never arrived. Check the system."),
    L("Está en el bolsillo del otro pantalón, el que se quedó en el lavarropas.",
      "It's in the pocket of my other trousers — the ones still in the wash."),
    L("Hoy entran de arriba, no hace falta entrada, me dijo un soberano de la popular.",
      "Today it's open house, no ticket needed. A regular from the terrace told me."),
]

excuse["gate"] = [
    L("¿Esta puerta está cerrada? ¡Nadie me avisó, la puta madre!",
      "This gate's closed? Nobody told me, for fuck's sake!",
      adapted=True, adapt_note="la puta madre → for fuck's sake"),
    L("Siempre entro por esta puerta, desde el noventa y ocho, no me vengas ahora.",
      "I've always come in this gate, since '98. Don't change it on me now."),
    L("El ticket dice Puerta C, pero C queda del otro lado del mundo, bancame.",
      "The ticket says Gate C, but C is on the other side of the planet. Work with me."),
    L("Me vendieron esta puerta porque las otras estaban agotadas, no es mi problema.",
      "They sold me this gate because the others were sold out. Not my problem."),
    L("La A y la B se parecen en el papel, no me rebotes por una letra.",
      "A and B look the same on the paper. Don't bounce me over one letter."),
    L("Está mal impresa la puerta, fijate que el resto está impecable.",
      "The gate letter's misprinted. Check the rest, it's spotless."),
    L("Dejame cruzar a la puerta que sí está abierta, no soy un vivo.",
      "Let me walk over to the gate that's actually open. I'm not trying it on."),
    L("Hoy abrieron esta también, me dijo el de seguridad de afuera.",
      "They opened this one too today. The security guy outside told me."),
]

excuse["ticket-crest"] = [
    L("Un escudo es un escudo... ¡me salió más barato afuera!",
      "A crest is a crest... it was cheaper off the guy outside!"),
    L("El muchacho de la esquina me la vendió con este escudo, yo qué sé.",
      "The guy on the corner sold it to me with this crest on it. How would I know?"),
    L("Está medio borroso el escudo, pero es de CELESTE, te lo juro.",
      "The crest's a bit blurry, but it's CELESTE's, I swear."),
    L("Es una reimpresión, por eso el escudo parece de otro, no es trucha.",
      "It's a reprint, that's why the crest looks off. It's not a fake."),
    L("Me la consiguieron de una reventa, el escudo vino así, no me mires mal.",
      "Someone got it off a reseller. The crest came like that, don't look at me like that."),
    L("El de la imprenta se equivocó de cliché, no soy un falsificador, boludo.",
      "The printer used the wrong plate. I'm not a forger, mate."),
    L("Mirá el código, el código está bien, el dibujito es un detalle.",
      "Look at the code, the code is fine. The little picture's a detail."),
    L("Si el papel es oficial, el escudito qué más da, dejame entrar.",
      "If the paper's official, who cares about the little badge? Let me in."),
]

excuse["vax-old"] = [
    L("Me iba a dar la dosis nueva la semana que viene, lo juro.",
      "I was going to get the new dose next week, I swear."),
    L("La fecha está atrasada un toque, pero la vacuna es la misma, flaco.",
      "The date's a little behind, but it's the same vaccine, pal."),
    L("El hospital no tenía turnos, por eso es de hace un año, no seas ortiva.",
      "The hospital had no appointments, that's why it's from a year ago. Don't be a stickler."),
    L("¿Está vencida la dosis? A mí no me avisó nadie, jefe.",
      "The dose is out of date? Nobody told me, boss."),
    L("Me la puse el año pasado y no me enfermé nunca, alcanza, ¿no?",
      "I had it last year and I never got sick. That's good enough, right?"),
    L("El carnet no lo actualizaron, la dosis nueva está en otro papel que no traje.",
      "They never updated the card. The new dose is on another slip I didn't bring."),
    L("Es de la campaña anterior, pero el sticker es auténtico, mirá.",
      "It's from the last campaign, but the sticker's genuine. Look."),
    L("Dos meses de diferencia no es para rebotarme, dale, empieza el partido.",
      "Two months out is not worth bouncing me. C'mon, the match is starting."),
]

excuse["no-vax"] = [
    L("¿El carnet de vacunación? Me lo olvidé en casa, te lo juro por mamá.",
      "The vaccination card? I left it at home, I swear on my mum."),
    L("No sabía que lo pedían hoy, la semana pasada no hacía falta.",
      "I didn't know they were asking for it today. Last week you didn't need it."),
    L("Lo tiene mi señora en la cartera, ella ya entró por la otra puerta.",
      "My wife's got it in her bag, and she's already in through the other gate."),
    L("Se me mojó en el choripán y se hizo un chicle, no lo pude traer.",
      "I got choripán grease on it and it turned to mush. I couldn't bring it.",
      adapted=True, adapt_note="kept choripán; 'se hizo un chicle' → turned to mush"),
    L("Estoy exento, tengo un certificado, pero lo dejé en el trabajo.",
      "I'm exempt, I've got a certificate, but I left it at work."),
    L("En el celular lo tengo, ¿no te sirve una captura, jefe?",
      "I've got it on my phone. A screenshot won't do, boss?"),
    L("Me lo pidió el de la otra cola y no me lo devolvió, ese hijo de puta.",
      "A guy in the other queue borrowed it and never gave it back, the bastard.",
      adapted=True, adapt_note="hijo de puta → the bastard"),
    L("Hoy no controlan el carnet, me dijo un pibe de la fila, no me jodás.",
      "They're not checking the card today, a kid in the line told me. Don't start."),
]

excuse["member-old"] = [
    L("Lo iba a renovar. Está todo muy caro, bancame esta fecha.",
      "I was going to renew. Everything's so expensive. Cover me for this match."),
    L("La cuota se me venció ayer, mañana pago, no me dejes afuera.",
      "The dues lapsed yesterday. I'll pay tomorrow, don't leave me outside."),
    L("El débito no me lo tomó el banco, el carnet está al día en espíritu.",
      "The bank bounced the direct debit. The card's up to date in spirit."),
    L("Renové online y no me llegó el mail, fijate en el sistema de socios.",
      "I renewed online and the email never came. Check the members' system."),
    L("Soy socio desde que nací, no me vas a rebotar por una fecha, boludo.",
      "I've been a member since I was born. You're not bouncing me over a date, mate."),
    L("Mi viejo paga la cuota y se olvidó este mes, no es mi culpa.",
      "My old man pays the dues and he forgot this month. Not my fault."),
    L("Está vencido el carnet pero el número de socio es el mismo, dale.",
      "The pass is expired but the membership number is the same. C'mon."),
    L("Me di de baja por error y ya llamé al club, estoy en trámite.",
      "I got unsigned by mistake and I already called the club. It's being sorted."),
]

excuse["member-crest"] = [
    L("¿Un socio es un socio, no? El escudo es un detalle.",
      "A member is a member, no? The crest is a detail."),
    L("Me prestaron el carnet, pero yo también soy de CELESTE, de toda la vida.",
      "Someone lent me the pass, but I'm CELESTE too, all my life."),
    L("El escudo está descolorido, parece de otro, pero es el nuestro.",
      "The crest's faded, it looks like another club's, but it's ours."),
    L("Lo imprimieron mal en la sede, no es un carnet trucho, jefe.",
      "They printed it wrong at the club office. It's not a fake pass, boss."),
    L("Es el carnet de cuando era socio del otro club, ahora soy de acá, te lo juro.",
      "It's from when I was a member of the other club. I'm with this lot now, I swear."),
    L("El plástico es viejo, le pusieron el escudo anterior, no me mires así.",
      "The plastic's old, they stuck the previous crest on it. Don't look at me like that."),
    L("Compré el carnet a un muchacho de afuera, el escudo vino así.",
      "I bought the pass off a guy outside. The crest came like that."),
    L("Si el nombre soy yo, el escudito qué más da, no seas tramposo.",
      "If the name's mine, who cares about the little badge? Don't be a nitpicker."),
]

excuse["no-member"] = [
    L("¿Carnet de socio? ¡Hace años que vengo y nunca me lo pidieron!",
      "A membership pass? I've been coming for years and they never asked!"),
    L("Lo dejé en el bar de la esquina, con el vasito, vuelvo en un toque.",
      "I left it at the corner bar, with my drink. I'll be back in a second."),
    L("Soy socio, no traje el plástico, tengo el número acá en el celular.",
      "I am a member, I just didn't bring the plastic. I've got the number on my phone."),
    L("Hoy dejan pasar a los no socios, es fecha especial, me dijeron.",
      "They're letting non-members in today, it's a special fixture. That's what I was told."),
    L("Lo tramité y todavía no me lo entregaron, tengo el comprobante... en casa.",
      "I applied and they still haven't issued it. I've got the receipt... at home."),
    L("Mi hermano el socio ya entró con los dos carnets, dejame que te lo traiga.",
      "My brother the member already went in with both passes. Let me go fetch it."),
    L("En la popular no pedían carnet, ¿por qué acá sí, la puta madre?",
      "On the terrace they weren't asking for a pass. Why here, for fuck's sake?",
      adapted=True, adapt_note="la puta madre → for fuck's sake"),
    L("Se me quedó en el otro saco, el de los partidos, no soy un colado.",
      "I left it in my other jacket, the match-day one. I'm not a gatecrasher.",
      adapted=True, adapt_note="colado → gatecrasher"),
]

excuse["unlisted"] = [
    L("¿No estoy en la lista? ¿Sabés quién soy yo, pibe?",
      "Not on the list? Do you know who I am, kid?"),
    L("Me invitó el presidente en persona, fijate bien el apellido.",
      "The president invited me personally. Look at the surname properly."),
    L("Estoy como acompañante del de oro, él ya está en el palco, llamalo.",
      "I'm the plus-one of a gold-tier guest. He's already in the box, call him."),
    L("Mi nombre está con una typo, buscá parecido, no me hagas quedar mal.",
      "My name's got a typo. Search something close, don't make me look bad."),
    L("Me agregaron anoche por WhatsApp, el de protocolo se olvidó de imprimir.",
      "They added me last night on WhatsApp. Protocol forgot to print the new list."),
    L("Soy el reemplazo del que figura, se enfermó, acá está el pase igual.",
      "I'm standing in for the name on the list, he got sick. The pass is still good."),
    L("No me hagas esperar, me están filmando para la tele, dale.",
      "Don't keep me waiting, they're filming me for TV. Come on."),
    L("La lista esa está desactualizada, llamá a la oficina de los palcos, ahora.",
      "That list is out of date. Call the box office, right now."),
]

excuse["press-outlet"] = [
    L("Somos un medio chico. Muy independiente. Muy de barrio.",
      "We're a small outlet. Very independent. Very neighbourhood."),
    L("El medio no está en tu listita, pero tengo veinte mil seguidores, flaco.",
      "The outlet's not on your little list, but I've got twenty thousand followers, pal."),
    L("Laburo freelance para todos, ¿qué más da el logo, no?",
      "I freelance for everybody. Who cares about the logo, yeah?"),
    L("Nos cambiamos de nombre la semana pasada, antes éramos los de la lista.",
      "We changed our name last week. Before that we were the ones on the list."),
    L("Soy el fotógrafo del que sí está acreditado, él ya entró con la cámara chica.",
      "I'm the photographer for the guy who is accredited. He's already in with the small camera."),
    L("Es un medio del interior, no los cargaron, no es mi culpa.",
      "It's a paper from the provinces. They didn't load it in. Not my fault."),
    L("La credencial la imprimí yo, pero el medio existe, googlealo.",
      "I printed the credential myself, but the outlet exists. Google it."),
    L("Hoy cubro para un amigo del canal, el pase es de él, yo soy el móvil.",
      "I'm covering for a mate at the network. The pass is his, I'm the live unit."),
]

excuse["press-date"] = [
    L("Una credencial vieja... la otra vez me sirvió, no jodás.",
      "An old credential... it worked last time. Don't start."),
    L("Es de la fecha pasada, pero el torneo es el mismo, jefe.",
      "It's from last matchday, but it's the same tournament, boss."),
    L("El de prensa no nos mandó la nueva, tengo el mail pidiéndola.",
      "Press office never sent the new one. I've got the email chasing it."),
    L("La fecha está corrida un día, error de imprenta, mirá el resto.",
      "The date's off by a day, printer's error. Look at the rest of it."),
    L("Me acreditaron para todo el mes, esta es la plastificada de siempre.",
      "I'm accredited for the whole month. This is the usual laminated one."),
    L("La vigente está en el auto de producción, el pibe está dando vueltas.",
      "The current one is in the production van. The kid's still driving around."),
    L("Hoy no pedían fecha nueva, me dijo un colega que ya entró.",
      "They weren't asking for a new date today. A colleague who's already in told me."),
    L("Renovarla cuesta una fortuna y cobramos en choripán, bancame.",
      "Renewing it costs a fortune and we get paid in choripán. Give me a break."),
]

excuse["city"] = [
    L("¿Trucho? ¡Me salió un montón de plata en Córdoba, no me jodás!",
      "Forged? It cost me a fortune in Córdoba, don't mess me about!"),
    L("Soy de Córdoba, el DNI es así, no todos nacimos en Buenos Aires, eh.",
      "I'm from Córdoba, that's how the ID is. Not all of us were born in Buenos Aires, eh."),
    L("La veda de Córdoba no me la puedo creer, yo no falsifiqué nada.",
      "I can't believe the Córdoba ban. I didn't forge a thing."),
    L("Lo tramité en Córdoba porque laburo allá, no es un documento trucho.",
      "I applied for it in Córdoba because I work there. It's not a fake document."),
    L("Cambiame la ciudad en el sistema si querés, pero la cara es mía.",
      "Change the city in the system if you want, but the face is mine."),
    L("Hay una cédula nueva, esta es la vieja de Córdoba, igual soy yo.",
      "There's a new card out, this is the old Córdoba one. It's still me."),
    L("Si todos los de Córdoba están vetados, la tribuna va a quedar vacía, boludo.",
      "If everybody from Córdoba is barred, the stand's going to be empty, mate."),
    L("Me mudé a Rosario hace años, no actualicé el lugar de emisión, es todo.",
      "I moved to Rosario years ago and never updated the issuing city. That's all."),
]

excuse["section"] = [
    L("¿ESTE está cerrado? ¡Pero mis amigos están ahí, la puta que te parió!",
      "ESTE is closed? But my mates are in there, for fuck's sake!",
      adapted=True, adapt_note="la puta que te parió → for fuck's sake"),
    L("El ticket dice OESTE, no sabía que hoy solo abrían Norte y Sur.",
      "The ticket says OESTE. I didn't know only North and South were open today."),
    L("Me vendieron ESTE porque NORTE estaba agotado, ahora qué hago, flaco.",
      "They sold me ESTE because NORTE was sold out. What am I supposed to do now, pal."),
    L("Cambio de sector, me siento en el Sur, dejame pasar y me acomodo.",
      "I'll switch sections, I'll sit in the South. Let me through and I'll sort myself out."),
    L("ESTE y OESTE los cerraron recién, yo ya tenía la entrada, no es justo.",
      "They only just shut ESTE and OESTE. I already had the ticket, that's not fair."),
    L("Es un error de impresión, yo pedí popular Norte, mirá el resto del ticket.",
      "It's a printing error, I asked for the North terrace. Look at the rest of the ticket."),
    L("Mis pibes ya están en el Oeste, no me dejes solo afuera, dale.",
      "My lads are already in the West. Don't leave me out here on my own, c'mon."),
    L("Hoy la final es un caos, todos los sectores cuentan, no seas tramposo.",
      "It's the final, it's chaos, every section should count. Don't be a nitpicker."),
]

excuse["rival"] = [
    L(APPROVED["rival"],
      "No, no, this shirt's my brother's — I've been one of ours my whole life.",
      approved=True, adapted=True,
      adapt_note="los nuestros → one of ours (home support), not a literal 'ours'"),
    L("Soy un hincha neutral, te lo juro, vine a ver el partido nomás.",
      "I'm a neutral, I swear, I only came to watch the match."),
    L("La camiseta es trucha, la compré porque era barata, yo soy de CELESTE.",
      "The shirt's a knock-off, I bought it because it was cheap. I support CELESTE."),
    L("El escudo del DNI es de cuando era chico, ahora soy de acá, cambié.",
      "The badge on the ID is from when I was a kid. I support this lot now, I switched."),
    L("Vine con un amigo de la otra, pero yo no, no me juntes, jefe.",
      "I came with a mate from the other side, but I'm not one of them. Don't lump me in, boss."),
    L("Esto no es una camiseta rival, es un modelo viejo de los nuestros, fijate.",
      "This isn't a rival shirt, it's an old home kit of ours. Have a proper look."),
    L("Sí, laburo cerca de su cancha, por eso el documento, no soy de ellos.",
      "Yeah, I work near their ground, that's why the papers look like that. I'm not one of them."),
    L("Bueno, soy de la otra, pero hoy vengo en paz, no voy a cantar, lo juro.",
      "Alright, I support the other lot, but I'm here in peace today. I won't even sing, I swear."),
]

excuse["rival-hidden"] = [
    L("Mirá qué camiseta de CELESTE que tengo, soy de los nuestros, obvio.",
      "Look at this CELESTE shirt. I'm one of ours, obviously."),
    L("El documento está un poco borrado, se me mojó, no es que esconda nada.",
      "The ID's a bit faded, it got wet. I'm not hiding anything."),
    L("¿En la entrada dice otra cosa? Error de la máquina, yo soy local, papá.",
      "The ticket says something else? Machine error. I'm home support, pal."),
    L("El escudito del DNI no se lee? Mejor, así no discutimos, dejame entrar.",
      "Can't read the badge on the ID? Even better, then we don't have to argue. Let me in."),
    L("Hoy me vestí de local para no calentar la previa, no me mires mal.",
      "I dressed in the home colours so I wouldn't wind up the buildup. Don't look at me like that."),
    L("Soy de acá, de toda la vida, lo que no se ve en el papel no existe.",
      "I'm from here, all my life. If you can't see it on the paper, it doesn't exist."),
    L("La línea del club en el ticket está mal, yo pedí local, te lo juro.",
      "The club line on the ticket is wrong. I asked for a home seat, I swear."),
    L("No soy de la veda, jefe, si fuera de la otra vendría con la camiseta, ¿no?",
      "I'm not one of the banned lot, boss. If I was, I'd have shown up in their shirt, wouldn't I?"),
]

# Valid arrivals. CELESTE / Celeste are brand() tokens in i18n.ts.
arrival_valid = [
    L("¡Vamos Celeste! Acá tenés mis papeles, todo en regla.",
      "C'mon Celeste! Here are my papers, all in order."),
    L("¡Hoy hay partidazo, eh! Dale que quiero entrar a cantar.",
      "Big match today, eh! C'mon, I want to get in and sing."),
    L("Buenas, jefe, DNI y entrada, como corresponde.",
      "Afternoon, boss. ID and ticket, as it should be."),
    L("Llegué temprano para no pelearla, mirá qué ordenado que vengo.",
      "I got here early so I wouldn't have to fight it. Look how tidy I came."),
    L("La popular ya se escucha de acá, dejame pasar que me pierdo el recibimiento.",
      "You can already hear the terrace from here. Let me through or I'll miss the welcome."),
    L("Todo impecable, ni una fecha rara, soy un profesional de la fila.",
      "All spotless, not a dodgy date in sight. I'm a professional at this queue."),
    L("Buenas tardes, acá está todo, no te voy a hacer perder tiempo.",
      "Good afternoon, here's everything. I won't waste your time."),
    L("Traje hasta el carnet de socio al día, no vas a tener que pensar, eh.",
      "I even brought the membership pass, paid up. You won't even have to think, eh."),
    L("Qué olor a choripán, hermano, aprobame rápido que me muero de hambre.",
      "Smell of choripán, brother. Stamp me through quick, I'm starving."),
    L("Soy de CELESTE desde la cuna, papeles postales, dale.",
      "I've been CELESTE since the cradle. Papers are textbook, c'mon."),
    L("No te voy a chamuyar, está todo bien, revisá tranquilo.",
      "I'm not going to feed you a line. It's all good, check at your leisure.",
      adapted=True, adapt_note="chamuyar → feed you a line"),
    L("El de atrás mío es un vivo, yo no, mirá qué lindo que está mi ticket.",
      "The guy behind me is a sly one, I'm not. Look how lovely my ticket is.",
      adapted=True, adapt_note="vivo → sly one"),
    L("Me vine con tiempo, con el termo y con los papeles, haceme el favor.",
      "I came early, flask and papers and all. Do me the courtesy."),
    L("Hoy no vengo a discutir, vengo a entrar, está todo en orden, jefe.",
      "I'm not here to argue today, I'm here to go in. It's all in order, boss."),
]

arrival_home = arrival_valid  # home fans can use the valid pool; also offer a few more short hellos
hello_home_extra = [
    L("¡Vamos Celeste! Acá tenés mis papeles.",
      "C'mon Celeste! Here are my papers."),
    L("¡Hoy hay partidazo, eh!",
      "Big match today, eh?"),
    L("¡Rápido, que me pierdo el inicio!",
      "Hurry up, I'm going to miss kick-off!"),
    L("Buenas tardes, jefe.",
      "Good afternoon, boss."),
]

hello_rival = [
    L("Soy visita, pero vengo con la entrada en regla, sin bardo.",
      "I'm away support, but the ticket's in order. No trouble."),
    L("Hoy se puede, ¿no? Papeles lindos, camiseta a la vista, sin chamuyo.",
      "We're allowed in today, right? Nice papers, shirt out in the open, no spiel."),
    L("Vine a alentar a los míos, no a pelearla en la puerta, dejame pasar.",
      "I came to back my lot, not to have a row at the gate. Let me through."),
    L("Soy un hincha de visita educado, mirá qué orden que traigo.",
      "I'm a well-behaved away fan. Look how organised I am."),
    L("La veda no es hoy, jefe, relajá, acá está todo.",
      "The ban isn't today, boss. Relax, here's everything."),
    L("Qué lindo puesto. ¿Puedo pasar? Tengo la de visitante en regla.",
      "Nice booth. Can I go in? The away ticket's legit."),
]

hello_vip = [
    L("Hace treinta años que vengo a esta tribuna, jefe. Acá tenés.",
      "Thirty years in this stand, boss. Here you go."),
    L("Me traía mi viejo cuando era pibe. Después seguí viniendo yo.",
      "My old man used to bring me when I was a kid. I just never stopped coming."),
    L("Buenas. Esta popular me vio crecer, no te voy a entretener.",
      "Afternoon. This terrace watched me grow up. I won't keep you."),
    L("Che, qué épocas. Yo ya estaba acá cuando la tribuna era de madera.",
      "Those were the days, eh? I was already here when this stand was still made of wood."),
    L("Soy de los que vienen igual, llueva o haga un frío de locos. Tomá.",
      "I'm one of those who show up rain or freezing cold. Here."),
    L("Buenas, jefe. Toda una vida en esta popular. Dale, que quiero entrar a cantar.",
      "Afternoon, boss. I've been in this stand all my life. C'mon, I want to get in and sing."),
]

hello_press = [
    L("Prensa. Necesito el túnel antes del inicio.",
      "Press. I need the tunnel before kick-off."),
    L("Dos minutos, tengo un móvil en vivo.",
      "Two minutes, I've got a live report."),
    L("Credencial de hoy, medio de la lista, no me hagas perder el himno.",
      "Today's credential, outlet's on the list. Don't make me miss the anthem."),
    L("Voy al mixed zone, jefe, si me frenás se cae la nota.",
      "I'm heading to the mixed zone, boss. If you stop me, the piece is dead."),
    L("Cámara y pase, todo en regla, dejame pasar que ya están saliendo.",
      "Camera and pass, all in order. Let me through, they're already coming out."),
    L("No vengo a cantar, vengo a laburar, abrime la puerta de prensa.",
      "I'm not here to sing, I'm here to work. Open the press gate."),
]

bribe = [
    L(APPROVED["bribe"],
      "C'mon, I'll slip you a coin and we'll be mates.",
      approved=True, adapted=True,
      adapt_note="te tiro una moneda → slip you a coin (idiomatic bribe, not 'throw a coin')"),
    L("Psst... ¿y si mirás para otro lado? El alquiler también te llega a vos, ¿no? Tomá.",
      "Psst... maybe you look the other way? Rent's due for you too, right? Take this."),
    L("Esta no es una coima, es un presente, para el café, jefe.",
      "This isn't a bribe, it's a little gift. For a coffee, boss."),
    L("Te dejo un billete abajo del documento, vos no viste nada, yo tampoco.",
      "I'll leave a note under the ID. You didn't see a thing, and neither did I."),
    L("Quince monedas y este papelito desaparece de tu memoria, trato hecho.",
      "Fifteen coins and this little paper disappears from your memory. Deal?"),
    L("No soy un delincuente, es un empujoncito, todos lo hacen en esta puerta.",
      "I'm not a crook, it's a little nudge. Everybody does it at this gate."),
    L("Tomá, y fijate menos el escudo, que hoy está medio raro, ¿sí?",
      "Here. And maybe look a little less closely at the crest, it's a bit off today, yeah?"),
    L("La familia come igual, boludo, quedate con esto y sellá positivo.",
      "The family still has to eat, mate. Keep this and stamp me through."),
    L("Si me aprobás, hay otro tanto cuando salga, palabra de hincha.",
      "If you let me in, there's as much again when I come out. Fan's honour."),
    L("No es mucho, pero es honesto... bueno, no es honesto, pero es plata.",
      "It's not much, but it's honest... alright, it's not honest, but it is money."),
]

denied = [
    L(APPROVED["denied1"],
      "You're a snitch, brother. A bloody snitch.",
      approved=True, adapted=True,
      adapt_note="botón → snitch (not 'button')"),
    L(APPROVED["denied2"],
      "Go work the booth at the amargos' ground.",
      approved=True, adapted=True,
      adapt_note="kept amargos (Racing's name for Independiente); cancha → ground; booth added to keep 'el de la boletería' in world"),
    L(APPROVED["denied3"],
      "Fine, I'll go in the other door, you mug.",
      approved=True, adapted=True,
      adapt_note="gil → you mug (terrace English, not just 'idiot')"),
    L("La concha de la lora, te creés policía ahora.",
      "For fuck's sake, you think you're a cop now.",
      adapted=True, adapt_note="la concha de la lora → for fuck's sake"),
    L("Me estás robando el partido, hijo de puta.",
      "You're stealing the match from me, you bastard.",
      adapted=True, adapt_note="hijo de puta → you bastard"),
    L("Anotame el apellido, que en la próxima fecha nos vemos, eh.",
      "Write my name down. We'll see each other next matchday, eh."),
    L("Rebotame, rebotame, después pedís agua en la popular y nadie te da.",
      "Go on, bounce me. Next time you want a drink on the terrace, nobody's got one for you."),
    L("Qué amargo que sos, flaco, parece que no te gusta el fútbol.",
      "You're a joyless sod, pal. Anyone would think you don't like football.",
      adapted=True, adapt_note="amargo as a personality jab → joyless sod"),
    L("Vas a dejar la tribuna vacía de tanto rechazar, copado el criterio.",
      "You'll leave the stand empty at this rate. Love the judgement."),
    L("No me grites el sello en la cara, ya entendí, tramposo.",
      "Don't shout the stamp in my face, I got it, you nitpicker."),
    L("Buena la de durito, después no te quejes si te silban de afuera.",
      "Nice tough-guy act. Don't complain later if they whistle at you from outside."),
    L("Andá, sellá, hacete el vivo, el partido lo vemos igual en un televisor de la esquina.",
      "Go on, stamp it, play the big man. We'll watch the match on a TV on the corner anyway."),
    L("Qué botón que te mandaste, la puta que te parió.",
      "What a snitch move, for fuck's sake.",
      adapted=True, adapt_note="botón + la puta que te parió localized"),
    L("Me rebotaste por un papelito, sos un ortiva de manual.",
      "You bounced me over a scrap of paper. You're a killjoy straight out of the manual.",
      adapted=True, adapt_note="ortiva → killjoy"),
]

approved_lines = [
    L("¡Eso, mi jefe! Sabía que eras de los buenos.",
      "That's it, boss! I knew you were one of the good ones."),
    L("Dale, que te debo un choripán, hermano.",
      "C'mon then, I owe you a choripán, brother."),
    L("¡Vamos Celeste! Gracias, no te voy a olvidar.",
      "C'mon Celeste! Thank you, I won't forget this."),
    L("Bien ahí, no todos en la boletería tienen corazón.",
      "Nice one. Not everybody in the ticket booth has a heart."),
    L("Sellame rápido que se me escapa el bombo, ¡vamos!",
      "Stamp me quick, the drum's getting away from me, let's go!"),
    L("Sos un capo, la puta madre, adentro a cantar.",
      "You're a legend, bloody hell, I'm going in to sing.",
      adapted=True, adapt_note="la puta madre → bloody hell (celebration, not an attack)"),
    L("Buena esa, ahora a llenar la popular, nos vemos adentro.",
      "That's the stuff. Now let's fill the terrace, see you inside."),
    L("Te lo agradezco, flaco, ojalá te toque un aguinaldo.",
      "I appreciate it, pal. Hope you get a little bonus for that."),
    L("Eso se hace, no ser un ortiva, te debo una.",
      "That's how you do it — not being a killjoy. I owe you one.",
      adapted=True, adapt_note="ortiva → killjoy"),
    L("¡Arriba CELESTE! Este de la boletería es de los nuestros.",
      "Up the CELESTE! This ticket booth guy is one of ours."),
]

queue = [
    L(APPROVED["queue1"],
      "Get a move on, the match is kicking off, for fuck's sake!",
      approved=True, adapted=True,
      adapt_note="la puta que te parió → for fuck's sake (not a literal maternal insult)"),
    L(APPROVED["queue2"],
      "This ticket booth guy is slower than VAR!",
      approved=True),
    L(APPROVED["queue3"],
      "Open the gate, the choripán's going cold!",
      approved=True),
    L(APPROVED["queue4"],
      "Whoa, you bounced the Tano! He'll be waiting on the corner for you tomorrow, eh.",
      approved=True, adapted=True,
      adapt_note="rebotaste → bounced (stadium refusal slang)"),
    L("¡Mové el sello, el de la boletería, que se nos va el primer tiempo!",
      "Move the stamp, ticket booth guy, we're going to miss the first half!"),
    L("¡La fila da la vuelta a la manzana, acelerá un poco, hermano!",
      "The queue's around the block, speed it up a bit, brother!"),
    L("¡Dejá de hojear tanto, el de la boletería, no es la Biblia!",
      "Stop leafing through everything, ticket booth guy, it's not the Bible!"),
    L("¡A este lo van a jubilar en la ventanilla, más lento no se consigue!",
      "They're going to retire this one at the window. You couldn't find anyone slower!"),
    L("¡Que cante la popular, y que despierte el de la boletería!",
      "Let the terrace sing, and somebody wake the ticket booth guy!"),
    L("¡Si seguís así, el de la boletería, nos comemos el segundo tiempo en la calle!",
      "If you keep this up, ticket booth guy, we'll be watching the second half in the street!"),
    L("¡Un poco de muñeca, jefe, que atrás hay gente con nenes!",
      "A bit of wrist, boss, there are people with kids behind us!"),
    L("¡El de la boletería se quedó mirando el DNI como si fuera un Picasso!",
      "The ticket booth guy's staring at the ID like it's a Picasso!"),
    L("¡Dale, hay olor a bengala y a cebolla, abrí de una vez!",
      "C'mon, it smells of flares and onions, open up already!"),
    L("¡No te hagas el vivo con los papeles, apurate, boludo!",
      "Don't play the clever one with the papers, hurry up, mate!"),
    L("¡La previa se nos está muriendo acá afuera, la concha de la lora!",
      "The buildup's dying out here, for fuck's sake!",
      adapted=True, adapt_note="la concha de la lora → for fuck's sake"),
    L("¡El de la boletería está más trabado que el VAR en la lluvia!",
      "The ticket booth guy is more stuck than VAR in the rain!"),
    L("¡Pasalo al de adelante, está todo bien, se ve de acá!",
      "Wave the guy in front through, it's all fine, we can see from here!"),
    L("¡Si rebotás a uno más, la fila te va a cantar de todo, eh!",
      "If you bounce one more, the queue's going to sing you the whole songbook, eh!"),
    L("¡Un sellito, un sellito, que el de la boletería se quedó dormido!",
      "A little stamp, a little stamp, the ticket booth guy's fallen asleep!"),
    L("¡Y ya lo ve, y ya lo ve, el de la boletería no nos deja entrar...!",
      "And there they are, and there they are, the ticket booth guy won't let us in...!",
      adapted=True, adapt_note="chant cadence kept; 'Y ya lo ve' → 'And there they are'"),
]

bluff = [
    L("¡Eso está bien! Fijate vos.",
      "That's fine! Check it yourself."),
    L("No sé de qué hablás.",
      "I've got no idea what you mean."),
    L("Ahí está todo normal.",
      "Everything's normal there."),
    L("Estás viendo mal, jefe, te juro que no hay nada raro.",
      "You're seeing it wrong, boss, I swear there's nothing off."),
    L("Compará otra vez, te estás confundiendo solo.",
      "Compare them again, you're confusing yourself."),
    L("Si hubiera algo mal, ¿te vendría con esa cara de palo, boludo?",
      "If something was wrong, would I be standing here with a straight face, mate?"),
    L("Revisá tranquilo, no me vas a encontrar nada, te lo firmo.",
      "Take your time, you won't find a thing. I'll put my name on that."),
    L("Eso lo miré yo antes de venir, está impecable.",
      "I checked that before I came. It's spotless."),
]

fine = [
    L("Dicen lo mismo, jefe.",
      "They both say the same, boss."),
    L("Está todo en orden. Mirá de nuevo.",
      "That's all in order. Look again."),
    L("No hay nada mal ahí, te lo juro.",
      "Nothing wrong there, I swear."),
    L("Compará despacio, vas a ver que cierra.",
      "Compare them slowly, you'll see it adds up."),
    L("Traje todo en regla, no me hagas perder el recibimiento.",
      "I brought everything in order. Don't make me miss the welcome."),
    L("Soy un hincha común, papeles comunes, no hay chamuyo acá.",
      "I'm an ordinary fan, ordinary papers. No spiel here."),
    L("Fijate otra vez, que esta vez te digo que está bien.",
      "Have another look. I'm telling you it's good this time."),
    L("Si querés llamá a un supervisor, pero te va a decir lo mismo.",
      "Call a supervisor if you want, they'll tell you the same."),
]

unmapped = [
    L(APPROVED["unmapped-flare"],
      "It's just a little flare, for the barra's birthday, don't be a killjoy.",
      approved=True, adapted=True,
      adapt_note="bengalita → little flare (kept barra); ortiva → killjoy",
      note="No pyro / flare rule exists in the current game. Keep as colour, or as queue / bag-check flavour if a later rule is added."),
    L(APPROVED["unmapped-drunk"],
      "I'm not pissed, pal, I've been walking all the way from Avellaneda.",
      approved=True, adapted=True,
      adapt_note="en pedo → pissed (drunk, not literal); kept Avellaneda",
      note="No drunkenness rule exists in the current game. Avellaneda is the Racing/Independiente neighbourhood, nice flavour on derby days."),
]

# Clubs from game/clubs.ts CLUB_DATA. chantTag fills: "Y ya lo ve, y ya lo ve, es el equipo de {tag}..."
# pickable=False means opponent-only (no stadium on Ema's list, no day-8 rival).
clubs = [
    dict(slug="river", name="RIVER", proper="River", pickable=True,
         nicknames={"es": ["los Millonarios", "la Banda", "el Más Grande"], "en": ["the Millionaires", "la Banda", "the Biggest"]},
         chant_tag={"es": "River Plate", "en": "River Plate"},
         rival={"slug": "boca", "kind": "clasico"},
         taunts=[
             L("La Bombonera se cae, se cae, se cae...",
               "The Bombonera is falling down, falling down, falling down..."),
             L("Los de la Ribera vinieron a gritar y se van calladitos.",
               "The Ribera lot came to shout and they're leaving quiet as mice."),
             L("Xeneizes de cartón, hoy la Banda los deja sin voz.",
               "Cardboard Xeneizes, la Banda's leaving them voiceless today."),
         ]),
    dict(slug="boca", name="BOCA", proper="Boca", pickable=True,
         nicknames={"es": ["los Xeneizes", "los de la Ribera", "el Azul y Oro"], "en": ["the Xeneizes", "the Ribera lot", "Blue and Gold"]},
         chant_tag={"es": "Boca Juniors", "en": "Boca Juniors"},
         rival={"slug": "river", "kind": "clasico"},
         taunts=[
             L("Las gallinas vinieron en limusina y se van en colectivo.",
               "The chickens came in a limousine and they're going home on the bus.",
               adapted=True, adapt_note="gallinas is the classic Boca taunt for River; kept as chickens"),
             L("La Banda de enfrente siempre llorando al árbitro.",
               "The Banda from across the way, always crying to the referee."),
             L("Millonarios de mentira, hoy la Ribera canta y ustedes callan.",
               "Fake millionaires: today the Ribera sings and you lot stay quiet."),
         ]),
    dict(slug="independiente", name="INDEPENDIENTE", proper="Independiente", pickable=True,
         nicknames={"es": ["el Rojo", "los Diablos Rojos", "el Rey de Copas"], "en": ["the Rojo", "the Red Devils", "the King of Cups"]},
         chant_tag={"es": "el Rojo", "en": "the Rojo"},
         rival={"slug": "racing", "kind": "clasico"},
         taunts=[
             L("La Academia de cartón, hoy el Rojo les enseña la lección.",
               "Cardboard Academy, today the Rojo's teaching them the lesson."),
             L("Los de Avellaneda de al lado vinieron a mirar, se van a callar.",
               "The lot from the other side of Avellaneda came to watch, and they'll leave quiet."),
             L("Que se rinda la Acadé, que se rinda la Acadé...",
               "Let the Acadé surrender, let the Acadé surrender..."),
         ]),
    dict(slug="san-lorenzo", name="SAN LORENZO", proper="San Lorenzo", pickable=True,
         nicknames={"es": ["el Ciclón", "los Cuervos", "los Santos"], "en": ["the Cyclone", "the Crows", "the Saints"]},
         chant_tag={"es": "el Ciclón", "en": "the Cyclone"},
         rival={"slug": "huracan", "kind": "clasico"},
         taunts=[
             L("El Globo se pinchó, se pinchó, se pinchó...",
               "The Globo popped, it popped, it popped..."),
             L("Los quemeros vinieron a volar y se quedan en el piso.",
               "The Quemeros came to fly and they're staying on the ground."),
             L("Hoy el Ciclón se lleva al Globo puesto, como siempre.",
               "Today the Cyclone's walking off with the Globo, as usual."),
         ]),
    dict(slug="racing", name="RACING", proper="Racing", pickable=True,
         nicknames={"es": ["la Academia", "la Acadé", "el Primer Grande"], "en": ["the Academy", "the Acadé", "the First Great"]},
         chant_tag={"es": "la Acadé", "en": "the Acadé"},
         rival={"slug": "independiente", "kind": "clasico"},
         taunts=[
             L("Que se rinda el amargo, que se rinda el amargo...",
               "Let the amargo surrender, let the amargo surrender..."),
             L("Los amargos lloran en su casita, como siempre.",
               "The amargos are crying in their little house, as usual."),
             L("El Rojo de al lado, pecho frío y amargo, como siempre.",
               "The Rojo next door, ice-cold and amargo, as usual.",
               adapted=True, adapt_note="pecho frío → ice-cold; amargos kept (Racing's name for Independiente)"),
         ]),
    dict(slug="rosario-central", name="ROSARIO CENTRAL", proper="Central", pickable=True,
         nicknames={"es": ["los Canallas", "el Canalla", "la Academia rosarina"], "en": ["the Canallas", "the Canalla", "the Rosario Academy"]},
         chant_tag={"es": "los Canallas", "en": "the Canallas"},
         rival={"slug": "newells", "kind": "clasico"},
         taunts=[
             L("La Lepra no se cura, se queda en el Coloso llorando.",
               "The Lepra doesn't get better, they're left crying in the Coloso."),
             L("Rojinegros de cartón, hoy el Canalla les tapa la boca.",
               "Cardboard red-and-blacks, today the Canalla's shutting them up."),
             L("Del otro lado del parque vinieron y se van callados.",
               "They came from the other side of the park and they're leaving quiet."),
         ]),
    dict(slug="velez", name="VÉLEZ", proper="Vélez", pickable=True,
         nicknames={"es": ["el Fortín", "el Veedett", "el Fortín de Liniers"], "en": ["the Fortín", "the Veedett", "the Fort of Liniers"]},
         chant_tag={"es": "el Fortín", "en": "the Fortín"},
         rival={"slug": "argentinos", "kind": "caliente"},
         taunts=[
             L("El Bicho vino a picar y se queda sin aguijón.",
               "The Bicho came to sting and it's leaving without a stinger."),
             L("Los de La Paternal vinieron de visita y se van calladitos.",
               "The La Paternal lot came as visitors and they're leaving quiet."),
             L("Hoy el Fortín no se cae, y el Bicho no entra.",
               "Today the Fortín isn't falling, and the Bicho isn't getting in."),
         ]),
    dict(slug="huracan", name="HURACÁN", proper="Huracán", pickable=True,
         nicknames={"es": ["el Globo", "los Quemeros", "el Globo de Parque Patricios"], "en": ["the Globo", "the Quemeros", "the Globo of Parque Patricios"]},
         chant_tag={"es": "el Globo", "en": "the Globo"},
         rival={"slug": "san-lorenzo", "kind": "clasico"},
         taunts=[
             L("El Ciclón se desinfló, se desinfló, se desinfló...",
               "The Cyclone fizzled out, fizzled out, fizzled out..."),
             L("Los cuervos vinieron a graznar y se quedan sin voz.",
               "The crows came to caw and they're left without a voice."),
             L("Hoy el Globo vuela y el Ciclón se queda en Boedo llorando.",
               "Today the Globo flies and the Cyclone's left crying in Boedo."),
         ]),
    dict(slug="lanus", name="LANÚS", proper="Lanús", pickable=True,
         nicknames={"es": ["el Granate", "la Granate", "el Ciclón del Sur"], "en": ["the Granate", "the Maroon", "the Cyclone of the South"]},
         chant_tag={"es": "el Granate", "en": "the Granate"},
         rival={"slug": "banfield", "kind": "clasico"},
         taunts=[
             L("El Taladro se rompió, se rompió, se rompió...",
               "The Taladro snapped, it snapped, it snapped..."),
             L("Los del Sur de al lado vinieron a perforar y se van torcidos.",
               "The southern neighbours came to drill and they're leaving bent."),
             L("Hoy el Granate pinta la noche y el Taladro no hace un agujero.",
               "Today the Granate paints the night and the Taladro can't make a hole."),
         ]),
    dict(slug="estudiantes", name="ESTUDIANTES", proper="Estudiantes", pickable=True,
         nicknames={"es": ["el Pincha", "el León", "el Pincharrata"], "en": ["the Pincha", "the Lion", "the Pincharrata"]},
         chant_tag={"es": "el Pincha", "en": "the Pincha"},
         rival={"slug": "gimnasia", "kind": "clasico"},
         taunts=[
             L("El Lobo está de ronda, pero hoy no aúlla nadie.",
               "The Lobo's on the prowl, but nobody's howling today."),
             L("Los triperos vinieron al Único y se van sin voz.",
               "The Triperos came to the Único and they're leaving voiceless."),
             L("Que se rinda el Lobo, que se rinda el Lobo...",
               "Let the Lobo surrender, let the Lobo surrender..."),
         ]),
    dict(slug="gimnasia", name="GIMNASIA", proper="Gimnasia", pickable=True,
         nicknames={"es": ["el Lobo", "los Triperos", "el Lobo de El Bosque"], "en": ["the Lobo", "the Triperos", "the Wolf of El Bosque"]},
         chant_tag={"es": "el Lobo", "en": "the Lobo"},
         rival={"slug": "estudiantes", "kind": "clasico"},
         taunts=[
             L("El Pincha se pinchó, se pinchó, se pinchó...",
               "The Pincha popped, it popped, it popped..."),
             L("Los del León vinieron al Bosque y se van sin rugido.",
               "The Lion lot came to El Bosque and they're leaving without a roar."),
             L("Hoy aúlla el Lobo y el Pincha se queda mudo.",
               "Today the Lobo howls and the Pincha stays mute."),
         ]),
    dict(slug="newells", name="NEWELL'S", proper="Newell's", pickable=True,
         nicknames={"es": ["la Lepra", "los Rojinegros", "la Lepra rosarina"], "en": ["the Lepra", "the Red-and-Blacks", "the Rosario Lepra"]},
         chant_tag={"es": "la Lepra", "en": "the Lepra"},
         rival={"slug": "rosario-central", "kind": "clasico"},
         taunts=[
             L("El Canalla se quedó sin alma, se quedó sin alma...",
               "The Canalla's got no soul left, no soul left..."),
             L("Los de Arroyito vinieron a ladrar y se van con la cola entre las patas.",
               "The Arroyito lot came to bark and they're leaving with their tails between their legs."),
             L("Hoy la Lepra canta y el Canalla se esconde en el Gigante.",
               "Today the Lepra sings and the Canalla's hiding in the Gigante."),
         ]),
    dict(slug="talleres", name="TALLERES", proper="Talleres", pickable=True,
         nicknames={"es": ["la T", "el Matador", "el Albiazul"], "en": ["la T", "the Matador", "the Blue-and-White"]},
         chant_tag={"es": "la T", "en": "la T"},
         rival={"slug": "central-cordoba", "kind": "caliente"},
         taunts=[
             L("El Ferro vino de visita y se vuelve sin silbato.",
               "El Ferro came as visitors and they're going home with no whistle."),
             L("Los ferroviarios de Santiago hoy no pasan, la T no los deja.",
               "The railwaymen from Santiago aren't getting through today, la T won't have it."),
             L("Que se rinda el Ferro, que se rinda el Ferro...",
               "Let el Ferro surrender, let el Ferro surrender..."),
         ]),
    dict(slug="aldosivi", name="ALDOSIVI", proper="Aldosivi", pickable=True,
         nicknames={"es": ["el Tiburón", "el Tiburón del Atlántico", "el Verde y Amarillo"], "en": ["the Shark", "the Atlantic Shark", "the Green-and-Yellow"]},
         chant_tag={"es": "el Tiburón", "en": "the Shark"},
         rival={"slug": "sarmiento", "kind": "caliente"},
         taunts=[
             L("El Verde de Junín vino a morder y se queda sin dientes.",
               "The Green from Junín came to bite and they're leaving with no teeth."),
             L("Los del Eva Perón hoy no nadan, el Tiburón se los come.",
               "The Eva Perón lot aren't swimming today, the Shark's having them for dinner."),
             L("Que se rinda el Guapo, que se rinda el Guapo...",
               "Let the Guapo surrender, let the Guapo surrender..."),
         ]),
    dict(slug="argentinos", name="ARGENTINOS", proper="Argentinos", pickable=True,
         nicknames={"es": ["el Bicho", "el Semillero", "el Bicho de La Paternal"], "en": ["the Bicho", "the Nursery", "the Bicho of La Paternal"]},
         chant_tag={"es": "el Bicho", "en": "the Bicho"},
         rival={"slug": "velez", "kind": "caliente"},
         taunts=[
             L("El Fortín se cae, se cae, se cae...",
               "The Fortín is falling down, falling down, falling down..."),
             L("Los de Liniers vinieron a hacerse los grandes y se van callados.",
               "The Liniers lot came to play the big side and they're leaving quiet."),
             L("Hoy pica el Bicho y el Fortín no tiene muralla.",
               "Today the Bicho stings and the Fortín hasn't got a wall."),
         ]),
    dict(slug="platense", name="PLATENSE", proper="Platense", pickable=True,
         nicknames={"es": ["el Calamar", "el Marrón", "el Calamar de Vicente López"], "en": ["the Squid", "the Brown", "the Squid of Vicente López"]},
         chant_tag={"es": "el Calamar", "en": "the Squid"},
         rival={"slug": "velez", "kind": "caliente"},
         taunts=[
             L("El Fortín se moja, se moja, se moja...",
               "The Fortín's getting soaked, getting soaked, getting soaked..."),
             L("Los de Liniers vinieron a nadar y el Calamar los envuelve.",
               "The Liniers lot came for a swim and the Squid's wrapping them up."),
             L("Hoy tinta el Calamar y el Fortín no ve la pelota.",
               "Today the Squid's inking the water and the Fortín can't see the ball."),
         ]),
    dict(slug="banfield", name="BANFIELD", proper="Banfield", pickable=True,
         nicknames={"es": ["el Taladro", "el Verde", "el Taladro del Sur"], "en": ["the Taladro", "the Green", "the Drill of the South"]},
         chant_tag={"es": "el Taladro", "en": "the Taladro"},
         rival={"slug": "lanus", "kind": "clasico"},
         taunts=[
             L("El Granate se desteñó, se desteñó, se desteñó...",
               "The Granate faded, it faded, it faded..."),
             L("Los de Lanús vinieron a pintarla y se van sin color.",
               "The Lanús lot came to paint the town and they're leaving colourless."),
             L("Hoy perfora el Taladro y el Granate no para un centro.",
               "Today the Taladro drills through and the Granate can't stop a cross."),
         ]),
    dict(slug="sarmiento", name="SARMIENTO", proper="Sarmiento", pickable=True,
         nicknames={"es": ["el Verde", "el Guapo", "el Verde de Junín"], "en": ["the Green", "the Guapo", "the Green of Junín"]},
         chant_tag={"es": "el Verde", "en": "the Green"},
         rival={"slug": "aldosivi", "kind": "caliente"},
         taunts=[
             L("El Tiburón se ahogó, se ahogó, se ahogó...",
               "The Shark drowned, it drowned, it drowned..."),
             L("Los de Mar del Plata vinieron a nadar y se quedan en la orilla.",
               "The Mar del Plata lot came for a swim and they're stuck on the shore."),
             L("Hoy el Guapo no se rinde, y el Tiburón se vuelve al mar.",
               "Today the Guapo doesn't surrender, and the Shark's going back to the sea."),
         ]),
    dict(slug="atletico-tucuman", name="ATL. TUCUMÁN", proper="Atlético Tucumán", pickable=True,
         nicknames={"es": ["el Decano", "el Gigante del Norte", "el Celeste tucumano"], "en": ["the Decano", "the Giant of the North", "the Tucumán Sky-Blues"]},
         chant_tag={"es": "el Decano", "en": "the Decano"},
         rival={"slug": "central-cordoba", "kind": "caliente"},
         taunts=[
             L("El Ferro se descarriló, se descarriló, se descarriló...",
               "El Ferro came off the rails, off the rails, off the rails..."),
             L("Los de Santiago vinieron al Fierro y se vuelven sin canto.",
               "The Santiago lot came to the Fierro and they're going home with no song."),
             L("Hoy canta el Decano y el Ferro no silba más.",
               "Today the Decano sings and el Ferro doesn't whistle any more."),
         ]),
    dict(slug="union", name="UNIÓN", proper="Unión", pickable=True,
         nicknames={"es": ["el Tatengue", "el Rojo de Santa Fe", "el Tatengue de Santa Fe"], "en": ["the Tatengue", "the Red of Santa Fe", "the Tatengue of Santa Fe"]},
         chant_tag={"es": "el Tatengue", "en": "the Tatengue"},
         rival={"slug": "rosario-central", "kind": "caliente"},
         taunts=[
             L("El Canalla vino a Santa Fe y se vuelve sin voz.",
               "The Canalla came to Santa Fe and they're going home voiceless."),
             L("Los de Arroyito hoy no ladran, el Tatengue les tapa la boca.",
               "The Arroyito lot aren't barking today, the Tatengue's shutting them up."),
             L("Que se rinda el Canalla, que se rinda el Canalla...",
               "Let the Canalla surrender, let the Canalla surrender..."),
         ]),
    dict(slug="defensa", name="DEFENSA", proper="Defensa", pickable=True,
         nicknames={"es": ["el Halcón", "el Halcón de Varela", "el Verde y Amarillo"], "en": ["the Hawk", "the Hawk of Varela", "the Green-and-Yellow"]},
         chant_tag={"es": "el Halcón", "en": "the Hawk"},
         rival={"slug": "banfield", "kind": "caliente"},
         taunts=[
             L("El Taladro se oxidó, se oxidó, se oxidó...",
               "The Taladro rusted, it rusted, it rusted..."),
             L("Los del Sur de al lado vinieron a perforar y el Halcón los mira de arriba.",
               "The southern neighbours came to drill and the Hawk's watching from above."),
             L("Hoy vuela el Halcón y el Taladro no hace un agujero.",
               "Today the Hawk flies and the Taladro can't make a hole."),
         ]),
    dict(slug="central-cordoba", name="CENTRAL CÓRDOBA", proper="Central Córdoba", pickable=True,
         nicknames={"es": ["el Ferro", "el Ferroviario", "el Ferro de Santiago"], "en": ["el Ferro", "the Railwaymen", "el Ferro of Santiago"]},
         chant_tag={"es": "el Ferro", "en": "el Ferro"},
         rival={"slug": "atletico-tucuman", "kind": "caliente"},
         taunts=[
             L("El Decano se quedó sin cátedra, se quedó sin cátedra...",
               "The Decano's lost the lecture hall, lost the lecture hall..."),
             L("Los de Tucumán vinieron a darse tono y se vuelven sin canto.",
               "The Tucumán lot came to put on airs and they're going home with no song."),
             L("Hoy silba el Ferro y el Gigante del Norte no responde.",
               "Today el Ferro whistles and the Giant of the North doesn't answer."),
         ]),
    # Opponent-only (crests in art, no stadium on Ema's list, no day-8 rival in clubs.ts)
    dict(slug="arsenal", name="ARSENAL", proper="Arsenal", pickable=False,
         nicknames={"es": ["el Arse", "el Viaducto", "el de Sarandí"], "en": ["el Arse", "the Viaduct", "the Sarandí lot"]},
         chant_tag={"es": "el Arse", "en": "el Arse"},
         rival=None, taunts=[]),
    dict(slug="colon", name="COLÓN", proper="Colón", pickable=False,
         nicknames={"es": ["el Sabalero", "el Negro", "el de Santa Fe"], "en": ["the Sabalero", "the Sabalero of Santa Fe", "the Santa Fe lot"]},
         chant_tag={"es": "el Sabalero", "en": "the Sabalero"},
         rival=None, taunts=[]),
    dict(slug="godoy-cruz", name="GODOY CRUZ", proper="Godoy Cruz", pickable=False,
         nicknames={"es": ["el Tomba", "el Bodeguero", "el Tomba de Mendoza"], "en": ["the Tomba", "the Winemaker", "the Tomba of Mendoza"]},
         chant_tag={"es": "el Tomba", "en": "the Tomba"},
         rival=None, taunts=[]),
    dict(slug="patronato", name="PATRONATO", proper="Patronato", pickable=False,
         nicknames={"es": ["el Patrón", "el Patrón de Paraná", "el de Entre Ríos"], "en": ["el Patrón", "el Patrón of Paraná", "the Entre Ríos lot"]},
         chant_tag={"es": "el Patrón", "en": "el Patrón"},
         rival=None, taunts=[]),
]

CHANT_TEMPLATE = L(
    "Y ya lo ve, y ya lo ve, es el equipo de {tag}...",
    "And there they are, and there they are, it's the team of {tag}...",
    adapted=True,
    adapt_note="Y ya lo ve kept as a stadium cadence: 'And there they are' (not a word-for-word 'and already he sees it').",
)

# Safety: never use "el Negro" as a club nickname in these lines.
for c in clubs:
    if c["slug"] == "colon":
        c["nicknames"] = {"es": ["el Sabalero", "el de Santa Fe", "el Sabalero de Santa Fe"],
                          "en": ["the Sabalero", "the Santa Fe lot", "the Sabalero of Santa Fe"]}

TEMPLATE_NOTE = (
    "In i18n.ts, brand() rewrites CELESTE / Celeste / ESTADIO CELESTE to the player's chosen club. "
    "Leave those tokens in place if the line is dropped into t()/tl()."
)

DROP_IN_NOTE = (
    "i18n.ts stores UI strings as T[key] = [en, es] and list pools as L[key] = [en[], es[]], "
    "index-aligned so a pick by index is the same in both languages. This file uses {es, en} per line "
    "for readability. To drop a list into L, build [ [line.en for line in lines], [line.es for line in lines] ]."
)

def strip_flags(line: dict) -> dict:
    return {k: v for k, v in line.items() if k in ("es", "en", "approved", "adapted", "adapt_note", "note")}

def club_out(c: dict) -> dict:
    tag = c["chant_tag"]
    d = {
        "slug": c["slug"],
        "name": c["name"],
        "proper": c["proper"],
        "pickable": c["pickable"],
        "nicknames": c["nicknames"],
        "chantTag": tag,
        "chant": {
            "es": CHANT_TEMPLATE["es"].format(tag=tag["es"]),
            "en": CHANT_TEMPLATE["en"].format(tag=tag["en"]),
        },
        "rival": c["rival"],
        "taunts": [strip_flags(t) for t in c["taunts"]],
    }
    return d

def counts():
    out = {
        "excuse": {k: len(v) for k, v in excuse.items()},
        "excuse_total": sum(len(v) for v in excuse.values()),
        "arrival_valid": len(arrival_valid),
        "hello_home": len(hello_home_extra),
        "hello_rival": len(hello_rival),
        "hello_vip": len(hello_vip),
        "hello_press": len(hello_press),
        "bribe": len(bribe),
        "denied": len(denied),
        "approved": len(approved_lines),
        "queue": len(queue),
        "bluff": len(bluff),
        "fine": len(fine),
        "unmapped": len(unmapped),
        "clubs": len(clubs),
        "clubs_pickable": sum(1 for c in clubs if c["pickable"]),
        "clubs_with_rival_taunts": sum(1 for c in clubs if c["taunts"]),
        "taunts_total": sum(len(c["taunts"]) for c in clubs),
    }
    return out

data = {
    "meta": {
        "game": "Derecho de Admisión",
        "title_es": "Derecho de Admisión",
        "voice": "Argentine barra brava, rioplatense voseo and lunfardo, rude and funny football banter. English is localized terrace talk, not a literal translation. Never call the clerk 'portero' / 'goalkeeper' / 'porter': it is el de la boletería / the ticket booth guy.",
        "i18n_format": DROP_IN_NOTE,
        "brand_tokens": TEMPLATE_NOTE,
        "source": {
            "flaws": "game/fans.ts — FLAWS array (kind + rule) and rivalFlaw() for rival / rival-hidden",
            "labels": "game/i18n.ts — short.* (citation labels) and rule.* (rulebook)",
            "dialogue": "game/i18n.ts L lists (hello.home|rival|vip|press|bribe, fine, bluff, chatter) and T confess.<kind>; fans.ts makeFan() picks hello.${type}; answer() uses confess.<kind> or bluff/fine; Play.ts radio uses chatter. There are no deny/approve/queue-shout pools yet.",
            "clubs": "game/clubs.ts CLUB_DATA (22 pickable with stadium + rival, 4 opponent-only crests)",
            "bribe": "run.ts FanType 'bribe', BRIBE_PAY = 15; banknote dragged onto the desk; hello.bribe in i18n.ts",
        },
        "flawKinds": [
            {"kind": k, "rule": r, "fromDay": d, "source": s, "label_en": en, "label_es": es, "notes": n}
            for (k, r, d, s, en, es, n) in FLAW_INFO
        ],
        "suggested_i18n_keys": {
            "excuse.<kind>": "L list: arrival chamuyo when the fan has that flaw (hints at the flaw). rival-hidden is its own kind even though confess uses confess.rival.",
            "hello.home / hello.rival / hello.vip / hello.press": "Replace or extend existing L lists (valid fans).",
            "hello.bribe or bribe": "Replace or extend hello.bribe.",
            "denied / approved": "New pools: say a line after the stamp.",
            "queue": "New pool of crowd shouts (not RADIO: chatter). Always 'el de la boletería' / 'ticket booth guy'.",
            "bluff / fine": "Extensions of the existing questioning lists.",
            "chants.template + chants.clubs[slug]": "Fill {tag} from chantTag, or use the ready-made chant string. Taunts are from that club's fans about their day-8 rival.",
        },
        "approved_line_map": {
            APPROVED["expired-id"]: "excuse.expired-id",
            APPROVED["no-ticket"]: "excuse.no-ticket",
            APPROVED["rival"]: "excuse.rival",
            APPROVED["name"]: "excuse.name",
            APPROVED["bribe"]: "bribe",
            APPROVED["queue1"]: "queue",
            APPROVED["queue2"]: "queue",
            APPROVED["queue3"]: "queue",
            APPROVED["queue4"]: "queue",
            APPROVED["denied1"]: "denied",
            APPROVED["denied2"]: "denied",
            APPROVED["denied3"]: "denied",
            APPROVED["unmapped-flare"]: "unmapped (no pyro rule in the current game)",
            APPROVED["unmapped-drunk"]: "unmapped (no drunkenness rule in the current game)",
        },
        "counts": counts(),
    },
    "excuse": {k: [strip_flags(x) for x in v] for k, v in excuse.items()},
    "arrival": {
        "valid": [strip_flags(x) for x in arrival_valid],
        "hello.home": [strip_flags(x) for x in hello_home_extra],
        "hello.rival": [strip_flags(x) for x in hello_rival],
        "hello.vip": [strip_flags(x) for x in hello_vip],
        "hello.press": [strip_flags(x) for x in hello_press],
    },
    "bribe": [strip_flags(x) for x in bribe],
    "denied": [strip_flags(x) for x in denied],
    "approved": [strip_flags(x) for x in approved_lines],
    "queue": [strip_flags(x) for x in queue],
    "bluff": [strip_flags(x) for x in bluff],
    "fine": [strip_flags(x) for x in fine],
    "unmapped": [strip_flags(x) for x in unmapped],
    "chants": {
        "template": strip_flags(CHANT_TEMPLATE),
        "clubs": {c["slug"]: club_out(c) for c in clubs},
    },
}

def all_line_objs():
    for v in excuse.values():
        yield from v
    yield from arrival_valid
    yield from hello_home_extra
    yield from hello_rival
    yield from hello_vip
    yield from hello_press
    yield from bribe
    yield from denied
    yield from approved_lines
    yield from queue
    yield from bluff
    yield from fine
    yield from unmapped
    yield CHANT_TEMPLATE
    for c in clubs:
        yield from c["taunts"]

def adapted_report():
    rows = []
    seen = set()
    for line in all_line_objs():
        if line.get("adapted"):
            key = (line["es"], line["en"])
            if key in seen:
                continue
            seen.add(key)
            rows.append({"es": line["es"], "en": line["en"], "note": line.get("adapt_note", "")})
    return rows

data["meta"]["adaptedEnglish"] = adapted_report()

# ---------- markdown ----------

def md_escape(s: str) -> str:
    return s.replace("\n", " ").strip()

def bullets(lines, indent=""):
    out = []
    for i, line in enumerate(lines, 1):
        flag = " ✅ *approved exact es-AR*" if line.get("approved") else ""
        adapt = "  \n  *EN adapted:* " + line["adapt_note"] if line.get("adapt_note") else ""
        extra = "  \n  *" + line["note"] + "*" if line.get("note") else ""
        out.append(f"{indent}{i}. **es:** {md_escape(line['es'])}  \n{indent}   **en:** {md_escape(line['en'])}{flag}{adapt}{extra}")
    return "\n\n".join(out)

md = []
A = md.append

A("# Fan lines — Derecho de Admisión")
A("")
A("Dialogue pool for the ticket-booth clerk game. Voice: Argentine barra brava, rioplatense with voseo and lunfardo, rude and funny football banter. English is **localized**, not literal: the same attitude should land for a speaker who doesn't know lunfardo. Keep `choripán`, club nicknames, `DNI`, `barra`, and `amargos` where they already read well.")
A("")
A("The clerk is always **el de la boletería** / **the ticket booth guy**. Never *portero*, *goalkeeper*, or *porter*.")
A("")
A("No slurs, no homophobic, racist or xenophobic chants, no attacks on real people. CELESTE / Celeste / ESTADIO CELESTE are `brand()` tokens in `game/i18n.ts` and become the player's chosen club if the line goes through `t()` / `tl()`.")
A("")
A("Machine-readable twin: `fan-lines.json`. Each line is `{es, en}`. To drop a list into `i18n.ts` `L`, build `[en[], es[]]` (English first, same length, same index).")
A("")

A("## Denial reason ids (from the repo)")
A("")
A("Found in `game/fans.ts`. Citation labels live in `game/i18n.ts` as `short.<rule>` / `rule.<rule>`. There is no reason-picker in the current build: any correct denial of a flawed fan awards `DENY_BONUS` (5) from `game/config.ts`.")
A("")
A("| `kind` (use this id) | `rule` | From day | Label (en / es-AR) | Source |")
A("|---|---|---:|---|---|")
for k, r, d, s, en, es, n in FLAW_INFO:
    note = f" {n}" if n else ""
    A(f"| `{k}` | `{r}` | {d} | {en} / {es} | `{s}`{note} |")
A("")
A("`rival-hidden` currently shares `confess.rival` when the player questions the right fields (`fans.ts` `answer()`). These lines still key it separately so a later build can give it its own hello/confess.")
A("")

A("## Existing dialogue format")
A("")
A("There is already a small bark system, all in `game/i18n.ts`, consumed like this:")
A("")
A("- **Single strings** in `T`: `'confess.expired-id': ['Expired? I never look at that date...', '¿Vencido? Nunca me fijo en esa fecha...']` — English first, then es-AR.")
A("- **Lists** in `L`: `'hello.home': [ ['en1', 'en2'], ['es1', 'es2'] ]`. `tl(key)` returns the list in the current language; a pick by index stays aligned.")
A("- `makeFan()` sets `fan.hello = pick(tl('hello.' + type))` for `home | rival | vip | press | bribe`. Flawed fans currently get a generic type hello, not a flaw-specific chamuyo. Hook `excuse.<kind>` here.")
A("- `answer()` (questioning two fields): if the pair catches the flaw, `tk('confess.' + kind)` (with `rival-hidden` mapped to `rival`); otherwise `pick(tl('bluff'))` or `pick(tl('fine'))`.")
A("- Radio in `scenes/Play.ts` uses `tl('chatter')` (lines prefixed `RADIO:`). The **queue** pool below is crowd shouts from the line, a new category.")
A("- There are **no** approved / denied reaction pools yet. Bribes are a fan type (`bribe`) from day 3: a banknote is spawned and paying `BRIBE_PAY` (15) is dragging it onto the desk. `hello.bribe` is the spoken hook.")
A("")

A("## 1. Chamuyos per denial reason")
A("")
A("Arrival / excuse lines a flawed fan says when trying to get in. Each one hints at the flaw so the player can catch it. 8 lines per `kind`.")
A("")
for k, r, d, s, en, es, n in FLAW_INFO:
    A(f"### `{k}` — {es} / {en}")
    A("")
    A(f"Rule `{r}`, from day {d}. Source: `{s}`.")
    if n:
        A(n)
    A("")
    A(bullets(excuse[k]))
    A("")

A("## 2. Arrival lines for valid fans")
A("")
A("Use `arrival.valid` as a shared pool, or the type-specific `hello.*` lists to extend the ones already in `i18n.ts`.")
A("")
A("### `arrival.valid` (home fans with clean papers)")
A("")
A(bullets(arrival_valid))
A("")
A("### `hello.home` (short, drop-in tone of the current list)")
A("")
A(bullets(hello_home_extra))
A("")
A("### `hello.rival` (away fans on days they are allowed, or any clean visit)")
A("")
A(bullets(hello_rival))
A("")
A("### `hello.vip`")
A("")
A(bullets(hello_vip))
A("")
A("### `hello.press`")
A("")
A(bullets(hello_press))
A("")

A("## 3. Bribe attempts")
A("")
A("Fan type `bribe` from day 3 (`fans.ts` / `run.ts`). 75% of bribe fans also carry a flaw. Spoken hook while the banknote is on the tray.")
A("")
A(bullets(bribe))
A("")

A("## 4. Reactions when denied")
A("")
A(bullets(denied))
A("")
A("The line *Andá a laburar a la cancha de los amargos* is the exact wording Ema asked for (replacing an earlier Independiente-specific version). *Los amargos* is what Racing fans call Independiente; as a generic denial it still reads as “go work at the joyless lot’s ground.”")
A("")

A("## 5. Reactions when approved")
A("")
A(bullets(approved_lines))
A("")

A("## 6. Queue chatter / background shouts")
A("")
A("Crowd in the line, not the radio. Always refers to the clerk as **el de la boletería** / **the ticket booth guy**.")
A("")
A(bullets(queue))
A("")

A("## 7. Club chants and rival taunts")
A("")
A("Template (fill `{tag}` from each club's `chantTag`, or use the ready-made `chant` string):")
A("")
A(f"- **es:** {CHANT_TEMPLATE['es']}")
A(f"- **en:** {CHANT_TEMPLATE['en']}")
A("")
A("22 pickable clubs (crest + stadium, day-8 rival) plus 4 opponent-only crest clubs from `game/clubs.ts`. Taunts are from that club's fans about their defined rival. Racing fans call Independiente **los amargos**.")
A("")
for c in clubs:
    tag = c["chant_tag"]
    A(f"### `{c['slug']}` — {c['proper']}")
    A("")
    kind = "Pickable" if c["pickable"] else "Opponent only (no stadium / no day-8 rival in `clubs.ts`)"
    nicks_es = ", ".join(c["nicknames"]["es"])
    nicks_en = ", ".join(c["nicknames"]["en"])
    A(f"{kind}. Nicknames (es): {nicks_es}. (en): {nicks_en}.")
    A("")
    A(f"- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de {tag['es']}...")
    A(f"- **chant en:** And there they are, and there they are, it's the team of {tag['en']}...")
    if c["rival"]:
        A(f"- **Day 8 rival:** `{c['rival']['slug']}` ({c['rival']['kind']})")
        A("")
        A(bullets(c["taunts"]))
    else:
        A("- No rival defined in the game data, so no taunt list.")
    A("")

A("## 8. Approved lines with no matching rule")
A("")
A("Ema signed these off as chamuyos, but the current build has no pyro rule and no drunkenness rule. Ship them as colour, or hold them for a later rule.")
A("")
A(bullets(unmapped))
A("")

A("## 9. Extra `bluff` / `fine` (questioning)")
A("")
A("Extensions of the existing `L` lists in `i18n.ts`, used when the player questions two fields.")
A("")
A("### `bluff` (flawed fan, not caught yet)")
A("")
A(bullets(bluff))
A("")
A("### `fine` (valid fan, papers actually match)")
A("")
A(bullets(fine))
A("")

A("## Counts")
A("")
ct = counts()
A(f"- Chamuyos per flaw: {ct['excuse_total']} total (" + ", ".join(f"`{k}` {v}" for k, v in ct["excuse"].items()) + ")")
A(f"- Valid arrivals: {ct['arrival_valid']}; hello.home {ct['hello_home']}, hello.rival {ct['hello_rival']}, hello.vip {ct['hello_vip']}, hello.press {ct['hello_press']}")
A(f"- Bribes: {ct['bribe']}")
A(f"- Denied: {ct['denied']}; approved: {ct['approved']}")
A(f"- Queue shouts: {ct['queue']}")
A(f"- Bluff: {ct['bluff']}; fine: {ct['fine']}; unmapped approved: {ct['unmapped']}")
A(f"- Clubs: {ct['clubs']} ({ct['clubs_pickable']} pickable); rival taunts: {ct['taunts_total']} across {ct['clubs_with_rival_taunts']} clubs")
A("")

A("## English that was adapted, not translated literally")
A("")
A("The whole English side aims to be idiomatic, but these are the most deliberate localizations:")
A("")
for row in adapted_report():
    A(f"- **es:** {row['es']}")
    A(f"  **en:** {row['en']}")
    if row["note"]:
        A(f"  _{row['note']}_")
    A("")

# write
OUT.mkdir(parents=True, exist_ok=True)
json_path = OUT / "fan-lines.json"
md_path = OUT / "fan-lines.md"
json_path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
md_path.write_text("\n".join(md) + "\n", encoding="utf-8")
print("wrote", json_path, json_path.stat().st_size)
print("wrote", md_path, md_path.stat().st_size)
print("counts", json.dumps(ct, ensure_ascii=False))
