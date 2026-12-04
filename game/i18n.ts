// Every player-facing word, in English and in Spanish as spoken in Argentina (es-AR: voseo, hinchada, socio, DNI, fecha...).
// Each entry is [en, es]; `{name}` marks a value filled in by t(). The language is remembered like mute. A saved choice
// wins; otherwise the first launch is es-AR, whatever the browser language is.
import { game } from './engine.js';
import { brand, homeName, homeNow } from './config.js';
import { clubData } from './clubs.js';
import { CLUB_CHANTS, FAN_LISTS } from './fanLines.js';

export type Lang = 'en' | 'es';
let current: Lang = 'es';

export const lang = (): Lang => current;
const idx = (): 0 | 1 => (current === 'es' ? 1 : 0);

/** The saved language, or es-AR when none has been chosen yet. Call once at boot. */
export function initLang(): void
{
    const saved = game.save.read<string>('lang', '');
    current = (saved === 'en' || saved === 'es') ? saved : 'es';
}
export function setLang(l: Lang): void { current = l; game.save.write('lang', l); }
export const toggleLang = (): void => setLang(current === 'es' ? 'en' : 'es');

const T = {
    // title and menus
    'title.full': ['Right of Admission', 'Derecho de Admisión'],
    'title.1': ['RIGHT OF', 'DERECHO DE'],
    'title.2': ['ADMISSION', 'ADMISIÓN'],
    'title.sub': ['A match-day desk at the stadium gate', 'El puesto de la puerta, un día de partido'],
    'btn.start': ['Start', 'Empezar'],
    'btn.how': ['How to Play', 'Cómo se juega'],
    'teams.title': ['CHOOSE YOUR CLUB', 'ELEGÍ TU CLUB'],
    'teams.sub': ["Your gate is your club's stadium", 'Tu puerta es la cancha de tu club'],
    'teams.confirm': ['Confirm', 'Confirmar'],
    'teams.back': ['Back', 'Volver'],
    'teams.capacity': ['Capacity {n} · {province}', 'Capacidad {n} · {province}'],
    'teams.rival': ['Day 8 derby: {rival} · {tag}', 'Fecha 8: {rival} · {tag}'],
    'teams.small': ['Small ground: a lighter line, rent {rent}', 'Cancha chica: fila más tranquila, alquiler {rent}'],
    'teams.mid': ['Mid-size ground: a steady line, rent {rent}', 'Cancha mediana: fila normal, alquiler {rent}'],
    'teams.large': ['Big ground: a denser line, rent {rent}', 'Cancha grande: fila más densa, alquiler {rent}'],
    'tag.clasico': ['CLÁSICO', 'CLÁSICO'],
    'tag.caliente': ['HOT MATCH', 'PARTIDO CALIENTE'],
    'ticket.away': ['AWAY', 'VISITA'],
    'btn.mute': ['Mute', 'Silencio'],
    'btn.lang': ['Español (AR)', 'English'],
    'pause.title': ['Paused', 'Pausa'],
    'pause.resume': ['Resume', 'Seguir'],
    'pause.restart': ['Restart Run', 'Empezar de nuevo'],
    'pause.menu': ['Main menu', 'Menú principal'],
    'pause.leave.title': ['Leave the run?', '¿Salir de la partida?'],
    'pause.leave.body1': ['This run is not saved.', 'Esta partida no se guarda.'],
    'pause.leave.body2': ['Progress from every day will be lost.', 'Se pierde el progreso de todas las fechas.'],
    'pause.leave.confirm': ['Leave', 'Salir'],
    'pause.leave.cancel': ['Cancel', 'Cancelar'],
    // booth hud
    'hud.date': ['{d} {month} {year}', '{d} de {month} de {year}'],
    'hud.saved': ['SAVED {n}', 'AHORRO {n}'],
    // the desk's info slate and plates
    'slate.rival': ['VS', 'RIVAL'],
    'slate.day': ['MATCH DAY', 'FECHA'],
    'slate.passes': ['PASSES', 'PASES'],
    'plate.book': ['RULEBOOK', 'REGLAMENTO'],
    'day.1': ['Opening Fixture', 'Fecha inaugural'],
    'day.2': ['Midweek Qualifier', 'Clasificatorio de media semana'],
    'day.3': ['Away Ban Begins', 'Arranca la veda visitante'],
    'day.4': ['Cup Quarterfinal', 'Cuartos de final de Copa'],
    'day.5': ['Rival Club Night', 'Noche de club rival'],
    'day.6': ['VIP Showcase', 'Noche de palcos VIP'],
    'day.7': ['Semifinal Clash', 'Semifinal'],
    'day.8': ['The Derby Final', 'El clásico final'],
    // clubs' colours (in the rules and on the fixture card)
    'colors.home': ['blue-and-yellow', 'azul y amarillo'],
    'colors.rojinegro': ['red-and-black', 'rojo y negro'],
    'colors.verdinegro': ['green-and-black', 'verde y negro'],
    'colors.granate': ['maroon-and-white', 'granate y blanco'],
    'colors.aurinegro': ['yellow-and-black', 'amarillo y negro'],
    'colors.naranja': ['orange-and-white', 'naranja y blanco'],
    // rulebook
    'tab.ENTRY': ['ENTRY', 'ENTRADA'],
    'tab.GATES': ['GATES', 'PUERTAS'],
    'tab.DERBY': ['DERBY', 'CLÁSICO'],
    'tab.HEALTH': ['HEALTH', 'SALUD'],
    'tab.VIP': ['VIP', 'VIP'],
    'tab.PRESS': ['PRESS', 'PRENSA'],
    'tab.FORGERY': ['FORGERY', 'TRUCHOS'],
    'tab.FINAL': ['FINAL', 'FINAL'],
    'book.page': ['DAY {n} · {title}', 'FECHA {n} · {title}'],
    'book.hint': ['Tap a rule and a paper to question', 'Tocá una regla y un papel para preguntar'],
    'book.ban': ['{opp} FANS BARRED ({colors})', 'NO ENTRA LA HINCHADA DE {opp} ({colors})'],
    'book.banDerby': ['DERBY FINAL · {opp} FANS BARRED ({colors})', 'CLÁSICO FINAL · NO ENTRA {opp} ({colors})'],
    'book.noban': ['{date} · NO AWAY BAN YET', '{date} · TODAVÍA SIN VEDA A VISITANTES'],
    'brief.new': ['New today', 'Nuevo hoy'],
    'brief.active': ['Still in force', 'Sigue en vigor'],
    'brief.rush': ['Near the end of the shift the crowd surges — Kickoff Rush.',
        'Casi al final del turno la hinchada se viene encima: llega la avalancha.'],
    'brief.faded': ['Papers are printed in faint ink today.', 'Hoy los papeles vienen con tinta borrosa.'],
    'brief.scroll': ['Scroll to read every rule', 'Deslizá para ver todas las reglas'],
    'rule.basic-docs': ['Every fan shows a NATIONAL ID CARD and a MATCH TICKET. VIP guests and press show their own pass instead of a ticket.',
        'Todo hincha muestra su DNI y su ENTRADA. Los invitados VIP y la prensa muestran su pase propio en lugar de la entrada.'],
    'rule.ticket-date': ["Tickets must be for today's match: {date}.", 'La entrada tiene que ser para el partido de hoy: {date}.'],
    'rule.id-expiry': ['ID cards must not be expired.', 'El DNI no puede estar vencido.'],
    'rule.names': ['The name must match on every paper.', 'El nombre tiene que coincidir en todos los papeles.'],
    'rule.photo': ["The ID photo must match the fan's face.", 'La foto del DNI tiene que ser la de la persona.'],
    'rule.gates': ['Gates open today: {gates}. Other gates are closed.', 'Puertas abiertas hoy: {gates}. Las demás están cerradas.'],
    'rule.rival-ban': ["Away fans of today's opponent, {opp}, are barred: no {opp} badge on the ID, no {colors} jersey, no {opp} on the ticket's club line. Other clubs' fans may enter.",
        'No entran los visitantes de {opp}, el rival de hoy: ni escudo de {opp} en el DNI, ni camiseta {colors}, ni {opp} en la línea de club de la entrada. Los hinchas de otros clubes pueden pasar.'],
    'rule.ticket-crest': ["Every ticket carries the CELESTE crest. A ticket with another club's crest is forged.",
        'Toda entrada lleva el escudo de CELESTE. Una entrada con el escudo de otro club es trucha.'],
    'rule.vax': ['A VACCINATION CARD is required, with a dose on or after {date}.', 'Se pide el CARNET DE VACUNACIÓN, con una dosis desde el {date} en adelante.'],
    'rule.member': ['General fans need a CLUB MEMBERSHIP PASS: renewal date not passed, CELESTE crest.',
        'El hincha local necesita el CARNET DE SOCIO: cuota al día y escudo de CELESTE.'],
    'rule.guest-list': ['VIP guest list: {list}.', 'Lista de invitados VIP: {list}.'],
    'rule.press-list': ['Press outlets today: {list}. Credential date must be today.', 'Medios acreditados hoy: {list}. La credencial tiene que ser de hoy.'],
    'rule.city-ban': ['IDs issued in CORDOBA are suspended (forgeries).', 'Los DNI emitidos en CORDOBA están suspendidos (son truchos).'],
    'rule.sections': ['Final day: only sections NORTE and SUR are open.', 'Es la final: solo están abiertas las populares NORTE y SUR.'],
    // what a citation slip says the player missed
    'short.basic-docs': ['Missing a required paper', 'Faltaba un papel obligatorio'],
    'short.ticket-date': ['Ticket not for today', 'Entrada de otro partido'],
    'short.id-expiry': ['Expired ID card', 'DNI vencido'],
    'short.names': ['Names did not match', 'Los nombres no coinciden'],
    'short.photo': ['Photo did not match', 'La foto no coincide'],
    'short.gates': ['Gate closed today', 'Puerta cerrada hoy'],
    'short.ticket-crest': ['Forged ticket crest', 'Escudo trucho en la entrada'],
    'short.rival-ban': ['Barred away fan', 'Visitante vetado'],
    'short.vax': ['Vaccination not valid', 'Vacunación no válida'],
    'short.member': ['Membership not valid', 'Carnet de socio inválido'],
    'short.guest-list': ['VIP not on guest list', 'VIP que no estaba en la lista'],
    'short.press-list': ['Press credential not valid', 'Credencial de prensa inválida'],
    'short.city-ban': ['Suspended issuing city', 'Ciudad de emisión suspendida'],
    'short.sections': ['Section closed today', 'Sector cerrado hoy'],
    'slip.title': ['CITATION', 'ACTA'],
    'slip.missed': ['Missed: {rule}', 'Se te pasó: {rule}'],
    'slip.wrongDeny': ['Denied a fan with valid papers', 'Rechazaste a un hincha con los papeles en regla'],
    'slip.debug': ['Missed: a rule (debug)', 'Se te pasó: una regla (debug)'],
    'slip.warning': ['WARNING {n} OF {max}', 'ADVERTENCIA {n} DE {max}'],
    'slip.docked': ['WAGES DOCKED -{pay}  STRIKE {n}/{max}', 'DESCUENTO -{pay}  FALTA {n}/{max}'],
    'slip.practice': ['PRACTICE: NOT COUNTED', 'PRÁCTICA: NO CUENTA'],
    'slip.test': ['TEST MODE: NOT COUNTED', 'MODO PRUEBA: NO CUENTA'],
    // papers
    'stamp.approved': ['APPROVED', 'APROBADO'],
    'stamp.denied': ['DENIED', 'RECHAZADO'],
    'doc.id': ['NATIONAL ID CARD', 'DNI · DOCUMENTO'],
    'doc.ticket': ['MATCH TICKET', 'ENTRADA'],
    'doc.member': ['CLUB MEMBERSHIP PASS', 'CARNET DE SOCIO'],
    'doc.vip': ['VIP GUEST PASS', 'PASE VIP'],
    'doc.press': ['PRESS CREDENTIAL', 'CREDENCIAL DE PRENSA'],
    'doc.vax': ['VACCINATION CARD', 'CARNET DE VACUNACIÓN'],
    'cap.name': ['NAME', 'NOMBRE'],
    'cap.born': ['BORN', 'NACIÓ'],
    'cap.city': ['ISSUED IN', 'EMITIDO EN'],
    'cap.expires': ['EXPIRES', 'VENCE'],
    'cap.sex': ['SEX', 'SEXO'],
    'cap.holder': ['HOLDER', 'TITULAR'],
    'cap.match': ['MATCH', 'FECHA'],
    'cap.gate': ['GATE', 'PUERTA'],
    'cap.section': ['SECTION', 'SECTOR'],
    'cap.member': ['MEMBER', 'SOCIO'],
    'cap.number': ['NUMBER', 'N° SOCIO'],
    'cap.renew': ['RENEW BY', 'RENOVAR ANTES'],
    'cap.guest': ['GUEST', 'INVITADO'],
    'cap.access': ['ACCESS', 'ACCESO'],
    'cap.host': ['HOST', 'ANFITRIÓN'],
    'cap.reporter': ['REPORTER', 'PERIODISTA'],
    'cap.outlet': ['OUTLET', 'MEDIO'],
    'cap.valid': ['VALID ON', 'VÁLIDA EL'],
    'cap.clinic': ['CLINIC', 'CLÍNICA'],
    'cap.dose': ['LAST DOSE', 'ÚLT. DOSIS'],
    'tier.GOLD': ['GOLD', 'ORO'],
    'tier.PLATINUM': ['PLATINUM', 'PLATINO'],
    'tier.PALCO': ['PALCO', 'PALCO'],
    // booth messages
    'banner.day': ['MATCH DAY {n}', 'FECHA {n}'],
    'banner.dismissed': ['YOU ARE DISMISSED', '¡TE DESPIDIERON!'],
    'banner.rush': ['KICKOFF RUSH!', '¡LLEGA LA AVALANCHA!'],
    'banner.closed': ['GATE CLOSED', 'PUERTAS CERRADAS'],
    'banner.shift': ['THE SHIFT IS ON!', '¡A LABURAR!'],
    'radio.rush': ['RADIO: KICKOFF RUSH! The crowd is surging at the gates!', 'RADIO: ¡Avalancha! ¡La hinchada se viene encima de las puertas!'],
    'radio.closed': ['RADIO: The gates are closed! Kickoff!', 'RADIO: ¡Se cierran las puertas! ¡Arranca el partido!'],
    'radio.welcome': ['RADIO: Gates open! {pay} coins a fan, +1 per paper past two. Earn rent, food and heat tonight.',
        'RADIO: ¡Abren las puertas! {pay} monedas por hincha, +1 por papel extra. Hoy hay que juntar para el alquiler.'],
    'radio.newtab': ['RADIO: New rule tab today: {tab}. Check the rulebook!', 'RADIO: Pestaña nueva hoy: {tab}. ¡Mirá el reglamento!'],
    'radio.fixture': ['RADIO: Today at {stadium}: CELESTE vs {opp}. Their fans are barred!', 'RADIO: Hoy en {stadium}: CELESTE vs {opp}. ¡Su hinchada no entra!'],
    'radio.fixtureOpen': ['RADIO: Today at {stadium}: CELESTE vs {opp}. Their fans may come in, away sector.', 'RADIO: Hoy en {stadium}: CELESTE vs {opp}. Su hinchada puede entrar, sector visitante.'],
    'radio.fixtureDerby': ['RADIO: {tag} at {stadium}: CELESTE vs {opp}. Their fans are barred!', 'RADIO: {tag} en {stadium}: CELESTE vs {opp}. ¡Su hinchada no entra!'],
    'radio.shared': ['RADIO: {opp} plays at this ground too! Check the club line on every ticket.', 'RADIO: ¡{opp} también juega en esta cancha! Fijate en la línea de club de cada entrada.'],
    'hint.ticketfirst': ['Put the ticket on the desk first', 'Primero poné la entrada en el escritorio'],
    'hint.ticketstamped': ['The ticket is already stamped. Slide the papers back', 'La entrada ya está sellada. Devolvé los papeles'],
    'hint.ticketstampfirst': ['Stamp the ticket before sliding the papers back', 'Sellá la entrada antes de devolver los papeles'],
    'hint.idfirst': ['No ticket: put the ID card on the desk first', 'Sin entrada: primero poné el DNI en el escritorio'],
    'hint.stamped': ['The ID is stamped. Slide the papers back', 'El DNI está sellado. Devolvé los papeles'],
    'hint.stampfirst': ['No ticket: stamp the ID card before sliding the papers back', 'Sin entrada: sellá el DNI antes de devolver los papeles'],
    'hint.bribe': ['Drag the banknote onto the desk to take it', 'Arrastrá el billete al escritorio para quedártelo'],
    'hint.last': ['Last fan! Finish them and the gate closes', '¡Último hincha! Atendelo y se cierran las puertas'],
    'float.bribe': ['+{n} BRIBE', '+{n} COIMA'],
    'tut.1': ['Drag the papers from the tray onto the desk', 'Arrastrá los papeles de la bandeja al escritorio'],
    'tut.2': ["Tap the Daily Rulebook: today's fixture and rules are inside", 'Tocá el Reglamento del día: adentro está el fixture y las reglas'],
    'tut.3': ['These papers are fine. Press the green APPROVED stamp: it lands on the ticket', 'Estos papeles están bien. Tocá el sello verde de APROBADO: cae sobre la entrada'],
    'tut.4': ['Drag a paper back up to the tray to let the fan in', 'Arrastrá un papel hacia la bandeja para dejar pasar al hincha'],
    'tut.5': ["This fan's names don't match. Tap the name on the ID, then the name on the ticket",
        'A este hincha no le coinciden los nombres. Tocá el nombre del DNI y después el de la entrada'],
    'tut.6': ['Caught! Now stamp DENIED on the ticket and slide the papers back', '¡Lo descubriste! Ahora sellá RECHAZADO en la entrada y devolvé los papeles'],
    // night ledger
    'ledger.title': ['END OF DAY {n} · {name}', 'FIN DE LA FECHA {n} · {name}'],
    'ledger.pay': ['PAY EARNED', 'LO QUE GANASTE'],
    'ledger.bribes': ['BRIBES', 'COIMAS'],
    'ledger.denials': ['CORRECT DENIALS × {n}', 'RECHAZOS CORRECTOS × {n}'],
    'ledger.citations': ['CITATIONS ({n})', 'ACTAS ({n})'],
    'ledger.strikes': ['STRIKES (DISMISSED AT {max})', 'FALTAS (DESPIDO A LAS {max})'],
    'ledger.handled': ['FANS HANDLED {n} · RIGHT {ok}', 'HINCHAS ATENDIDOS {n} · BIEN {ok}'],
    'ledger.savings': ['SAVINGS', 'AHORROS'],
    'ledger.tonight': ['TONIGHT', 'ESTA NOCHE'],
    'ledger.left': ['LEFT AFTER BILLS: {n}', 'TE QUEDA: {n}'],
    'need.rent': ['RENT', 'ALQUILER'],
    'need.food': ['FOOD', 'COMIDA'],
    'need.heat': ['HEAT', 'ESTUFA'],
    'ledger.medicine': ['MEDICINE  {n}', 'REMEDIOS  {n}'],
    'ledger.nomed': ['MEDICINE (NO ONE IS SICK)', 'REMEDIOS (NADIE ESTÁ ENFERMO)'],
    'ledger.evict3': ['NO RENT = EVICTION. THE RUN ENDS TONIGHT.', 'SIN ALQUILER = DESALOJO. SE TERMINA LA PARTIDA.'],
    'ledger.evict2': ['Rent missed twice in a row: everyone suffers. A third night is eviction.', 'Dos noches sin alquiler: sufren todos. A la tercera, te desalojan.'],
    'ledger.evict1': ['Rent missed tonight: the landlord will be back.', 'Sin alquiler esta noche: el dueño va a volver.'],
    'ledger.family': ['THE FAMILY', 'LA FAMILIA'],
    'ledger.upgrades': ['BOOTH UPGRADES', 'MEJORAS DEL PUESTO'],
    'up.faster-stamp': ['Faster Stamp', 'Sello rápido'],
    'up.desk-lamp': ['Desk Lamp', 'Lámpara'],
    'ledger.continue': ['Continue', 'Seguir'],
    'ledger.finish': ['Finish the season', 'Terminar la temporada'],
    // the family
    'who.partner': ['Partner', 'Tu pareja'],
    'who.parent': ['Mother', 'Mamá'],
    'who.child': ['Son', 'El nene'],
    'state.healthy': ['HEALTHY', 'BIEN'],
    'state.hungry': ['HUNGRY', 'CON HAMBRE'],
    'state.cold': ['COLD', 'CON FRÍO'],
    'state.sick': ['SICK', 'MUY MAL'],
    'state.lost': ['LOST', 'SE FUE'],
    'note.healthy.child': ['Son: "Can we watch the final?"', 'El nene: "¿Vamos a ver la final?"'],
    'note.healthy': ['{who} is well.', '{who} está bien.'],
    'note.hungry.child': ['Son is hungry again.', 'El nene tiene hambre otra vez.'],
    'note.hungry': ['{who} skipped dinner.', '{who} se salteó la cena.'],
    'note.cold.parent': ['Mother shivers by the stove.', 'Mamá tirita al lado de la estufa.'],
    'note.cold': ['{who} is cold.', '{who} tiene frío.'],
    'note.sick': ['{who} is sick. Needs medicine.', '{who} está mal. Necesita remedios.'],
    'note.lost': ['{who} is lost.', '{who} se fue.'],
    'night.gone': ['{who} is gone. The house is quieter now.', '{who} ya no está. La casa quedó en silencio.'],
    'night.needmed': ['{who} needs medicine to get better.', '{who} necesita remedios para mejorar.'],
    'night.evict': ['Three nights without rent. The landlord changed the locks.', 'Tres noches sin alquiler. El dueño te cambió la cerradura.'],
    'night.final': ['Final warning: pay rent tomorrow or lose the house. Everyone feels it.', 'Última advertencia: pagá el alquiler mañana o perdés la casa. Lo sienten todos.'],
    'night.knock': ['The landlord knocked twice tonight.', 'El dueño golpeó la puerta dos veces esta noche.'],
    // the end screen newspaper
    'end.paper': ['LA GACETA DEL BARRA', 'LA GACETA DE LA BARRA'],
    'end.edition': ['MATCH DAY {n} EDITION · ESTADIO CELESTE', 'EDICIÓN DE LA FECHA {n} · ESTADIO CELESTE'],
    'end.head.win': ['BOOTH CLERK SURVIVES THE SEASON', 'EL BOLETERO AGUANTÓ TODA LA TEMPORADA'],
    'end.head.dismissed': ['BOOTH CLERK DISMISSED', 'DESPIDEN AL BOLETERO'],
    'end.head.evicted': ['FAMILY EVICTED FROM THEIR HOME', 'DESALOJAN A UNA FAMILIA DE SU CASA'],
    'end.head.family': ['A FAMILY LOST TO THE SEASON', 'UNA FAMILIA QUEDÓ DESHECHA'],
    'end.sub.win': ['Eight match days, and the gate held.', 'Ocho fechas, y la puerta aguantó.'],
    'end.sub.dismissed': ['Too many citations at the gate.', 'Demasiadas actas en la puerta.'],
    'end.sub.evicted': ['Three nights without rent. The landlord changed the locks.', 'Tres noches sin alquiler. El dueño cambió la cerradura.'],
    'end.sub.family': ['No one was left at home.', 'No quedó nadie en casa.'],
    'end.savings': ['SAVINGS: {n}', 'AHORROS: {n}'],
    'end.citations': ['CITATIONS: {n}', 'ACTAS: {n}'],
    'end.days': ['DAYS WORKED: {n}', 'FECHAS TRABAJADAS: {n}'],
    'end.score': ['SCORE (MONEY SAVED): {n}', 'PUNTAJE (PLATA AHORRADA): {n}'],
    'end.again': ['Play again', 'Jugar de nuevo'],
    'confess.expired-id': ['Expired? I never look at that date...', '¿Vencido? Nunca me fijo en esa fecha...'],
    'confess.ticket-date': ['Wrong match? My cousin sold me this one...', '¿Otro partido? Me la vendió un primo...'],
    'confess.name': ["Okay... it's my brother's. He's at work.", 'Bueno... es de mi hermano. Está laburando.'],
    'confess.photo': ["Fine, that's not me. I borrowed it.", 'Está bien, ese no soy yo. La pedí prestada.'],
    'confess.no-ticket': ['A ticket? I thought my ID was enough...', '¿Una entrada? Pensé que con el DNI alcanzaba...'],
    'confess.gate': ["That gate's closed? Nobody told me!", '¿Esa puerta está cerrada? ¡Nadie me avisó!'],
    'confess.vax-old': ['I was going to get the new dose. Next week.', 'Me iba a dar la dosis nueva. La semana que viene.'],
    'confess.no-vax': ['My vaccination card? Left it at home.', '¿El carnet de vacunación? Me lo olvidé en casa.'],
    'confess.member-old': ['I meant to renew. Money is tight.', 'Lo iba a renovar. Está todo muy caro.'],
    'confess.member-crest': ['A member is a member, no?', '¿Un socio es un socio, no?'],
    'confess.no-member': ["Membership? I've been coming for years!", '¿Carnet de socio? ¡Hace años que vengo!'],
    'confess.unlisted': ['Not on the list? Do you know who I am?', '¿No estoy en la lista? ¿Sabés quién soy yo?'],
    'confess.press-outlet': ['We are a small outlet. Very independent.', 'Somos un medio chico. Muy independiente.'],
    'confess.press-date': ['An old credential... it worked last time.', 'Una credencial vieja... la otra vez me sirvió.'],
    'confess.city': ['Forged? It cost me a lot of money!', '¿Trucho? ¡Me salió un montón de plata!'],
    'confess.section': ['ESTE is closed? But my friends are there!', '¿ESTE está cerrado? ¡Pero mis amigos están ahí!'],
    // El capo de la barra (capo.ts): the interface around Hooligan's lines (capoLines.ts); the flare rule is day 8's
    'rule.flares': ['No flares or pyrotechnics past the gate.', 'Prohibido entrar con bengalas o pirotecnia.'],
    'short.flares': ['Carrying a flare', 'Entraba con bengala'],
    'confess.flare': ["Alright, it's a flare. It's for the colour on the terrace, boss.", 'Bueno, sí, es una bengala. Es para el color de la popular, jefe.'],
    'capo.title.note': ['WORD FROM EL TURCO', 'MANDÓ A DECIR EL TURCO'],
    'capo.title.window': ['EL TURCO, AT THE WINDOW', 'EL TURCO, EN LA VENTANILLA'],
    'capo.title.inspection': ['INSPECTION TODAY', 'HOY HAY INSPECCIÓN'],
    'capo.title.night': ['THE BARRA AND THE CLUB', 'LA BARRA Y EL CLUB'],
    'capo.title.epilogue': ['EPILOGUE: {title}', 'EPÍLOGO: {title}'],
    'capo.ok': ['Got it', 'Entendido'],
    'capo.next': ['Go on', 'Seguí'],
    'capo.from': ['El Turco:', 'El Turco:'],
    'capo.removed': ['Struck off: {what}', 'Se borró: {what}'],
    'capo.ledger': ['BARRA & CLUB', 'BARRA Y CLUB'],
    'capo.ledger.none': ['Quiet night.', 'Noche tranquila.'],
    'capo.stamp.low': ['UNDER WATCH', 'EN LA MIRA'],
    'capo.stamp.mid': ['NOTED', 'OBSERVADO'],
    'capo.stamp.high': ['IN GOOD STANDING', 'CONFORME'],
    'capo.soplo': ['TIP-OFF: this one is carrying something forged', 'SOPLO: este viene con algo trucho'],
    'capo.caught': ['Let a barra man through', 'Dejaste pasar a uno de la barra'],
    'capo.caught.status': ['No warning: docked {pay} · {n}/{max}', 'Sin advertencia: -{pay} · {n}/{max}'],
    'capo.protected': ['Covered: a friend of the house', 'Cubierto: amigo de la casa'],
    'capo.radio.inspection': ['RADIO: Supervisor at the booth today. No warnings.', 'RADIO: Hoy hay supervisor en la boletería. Sin advertencias.'],
    // the booth upgrades shop (upgrades.ts; the item names, details and lines are Hooligan's, in upgradeLines.ts)
    'shop.open': ['Open the shop', 'Abrir la tienda'],
    'shop.close': ['Close', 'Cerrar'],
    'shop.buy': ['Buy · {n}', 'Comprar · {n}'],
    'shop.hint': ['Hover, focus or tap an upgrade to see what it does.', 'Pasá el cursor, enfocá o tocá una mejora para ver qué hace.'],
    'shop.bark': ['You: {line}', 'Vos: {line}'],
    'shop.wink': ['He winked at the photo: one of the muchachos', 'Le guiñó a la foto: es de los muchachos'],
    'shop.wink.tag': ['MUCHACHO', 'MUCHACHO'],
    'shop.confessed': ['He confessed: {rule}. Stamp DENIED (it pays {n}).', 'Confesó: {rule}. Sellá RECHAZADO (paga {n}).'],
    'shop.confessed.tag': ['CONFESSED', 'CONFESÓ'],
    'shop.ledger.cancelled': ['cancelled', 'anulada'],
    'up.faster-stamp.detail': ['What it does: the stamp comes down three times faster, and the fan slides on by himself as soon as he is stamped.\nCosts 40 · From night 1 · Permanent.',
        'Qué hace: el sello baja tres veces más rápido, y el hincha sigue de largo solo apenas lo sellás.\nCuesta 40 · Desde la noche 1 · Es para siempre.'],
    'up.desk-lamp.detail': ['What it does: the lamp lights up what is faint on the papers (a hidden crest or badge) so you can read it without questioning the fan.\nCosts 50 · From night 1 · Permanent.',
        'Qué hace: la lámpara ilumina lo que viene borroso en los papeles (un escudo o una insignia escondidos) y lo leés sin interrogar al hincha.\nCuesta 50 · Desde la noche 1 · Es para siempre.'],
    'confess.ticket-crest': ['A crest is a crest... it was cheaper!', 'Un escudo es un escudo... ¡me salió más barato!'],
    'confess.rival': ['Fine! I came for the other side!', '¡Bueno, sí! ¡Soy de la otra hinchada!'],
} as const satisfies Record<string, readonly [string, string]>;

export type Key = keyof typeof T;

/** The text for a key in the current language, with `{name}` filled from vars. */
export function t(key: Key, vars?: Record<string, string | number>): string
{
    const s: string = brand(T[key][idx()]);
    return vars ? s.replace(/\{(\w+)\}/g, (_m, k: string) => String(vars[k] ?? `{${k}}`)) : s;
}
/** A key built at run time (a rule key, a flaw kind): the key as a plain string, checked to exist. */
export const tk = (key: string, vars?: Record<string, string | number>): string => (key in T ? t(key as Key, vars) : key);

const L = {
    ...FAN_LISTS,
    'chatter': [['RADIO: ...and the stands are filling up nicely...', 'RADIO: The coach keeps the same eleven as last week.',
        'RADIO: Smell of choripan all around the stadium!', 'RADIO: Fans singing in the north stand already.',
        'RADIO: Police report fake tickets sold outside.', 'RADIO: Weather looking interesting tonight, folks.'],
        ['RADIO: ...y las tribunas se van llenando bien...', 'RADIO: El DT mantiene los mismos once de la semana pasada.',
            'RADIO: ¡Olor a choripán por todo el estadio!', 'RADIO: La hinchada ya canta en la popular norte.',
            'RADIO: La policía avisa que afuera venden entradas truchas.', 'RADIO: Con este clima se viene una noche rara, muchachos.']],
} as const satisfies Record<string, readonly [readonly string[], readonly string[]]>;
export type ListKey = keyof typeof L;

/** A list of lines in the current language; both languages have the same length, so a pick by index is the same in each. */
export const tl = (key: ListKey): readonly string[] => L[key][idx()].map(brand);
export const listLength = (key: ListKey): number => L[key][0].length;

export const hasList = (key: string): key is ListKey => key in L;

/** The followed club's chant tag in the current language, or the club's display name. */
export function chantTagOf(slug: string): string
{
    const c = CLUB_CHANTS[slug];
    return c ? c.chantTag[idx()] : (slug === homeNow.slug ? homeName() : slug);
}
/** The followed (or named) club's terrace chant in the current language. */
export function chantOf(slug: string): string
{
    const c = CLUB_CHANTS[slug];
    return c?.chant[idx()] ?? '';
}
/** Taunts this club's fans shout at their rival. */
export function tauntsOf(slug: string): readonly string[]
{
    const c = CLUB_CHANTS[slug];
    return c?.taunts[idx()] ?? [];
}
/** The followed club's derby rival: clubs.ts first, then the chant table. */
export function rivalSlugOf(followed = homeNow.slug): string | null
{
    return clubData(followed).rival?.slug ?? CLUB_CHANTS[followed]?.rival ?? null;
}

export type TerraceKind = 'auto' | 'queue' | 'chant' | 'taunt' | 'flavor';

/**
 * A line from the queue or the terrace: ordinary queue shouts, the followed club's chant,
 * a taunt aimed at that club's rival, or the leftover flavour lines. `auto` mixes them
 * (more taunts on a derby day) so the queue does not repeat the same kind of line.
 */
export function terraceLine(kind: TerraceKind = 'auto', derby = false): string
{
    const which: TerraceKind = kind !== 'auto' ? kind : (
        game.rng.chance(0.18) ? 'chant' :
        game.rng.chance(derby ? 0.28 : 0.14) ? 'taunt' :
        game.rng.chance(0.08) ? 'flavor' : 'queue'
    );
    const home = homeNow.slug;
    if (which === 'chant') {
        const line = chantOf(home);
        if (line) return line;
    }
    if (which === 'taunt') {
        const lines = tauntsOf(home);
        if (lines.length) return game.rng.pick(lines);
    }
    if (which === 'flavor') return game.rng.pick(tl('flavor'));
    return game.rng.pick(tl('queue'));
}

/** Occasional radio colour that names the followed club (and its rival on a derby day). */
export function radioTerrace(derby = false): string
{
    const tag = chantTagOf(homeNow.slug);
    const rival = rivalSlugOf(homeNow.slug);
    const rivalTag = rival ? chantTagOf(rival) : '';
    const en = [
        `RADIO: ${tag} already singing in the north stand.`,
        `RADIO: The barra of ${tag} is in full voice.`,
        ...(derby && rivalTag ? [`RADIO: Derby day, and ${tag} are already taunting ${rivalTag}.`] : []),
    ];
    const es = [
        `RADIO: La de ${tag} ya canta en la popular norte.`,
        `RADIO: La barra de ${tag} está que no para.`,
        ...(derby && rivalTag ? [`RADIO: Día de clásico, y ${tag} ya le canta a ${rivalTag}.`] : []),
    ];
    return game.rng.pick(idx() === 1 ? es : en);
}


const MONTHS: readonly [readonly string[], readonly string[]] = [
    ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'],
    ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'],
];
export const monthName = (m: number): string => MONTHS[idx()][m];

const MONTHS_FULL: readonly [readonly string[], readonly string[]] = [
    ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
];
/** The month's full name in the current language, for a calendar date on the HUD. */
export const monthNameFull = (m: number): string => MONTHS_FULL[idx()][m];

/** The size at which `text` fits in `maxW` px in a monospace face (0.6 of the size a letter), never above `size` or below `min`. */
export const fitSize = (text: string, maxW: number, size: number, min = 9): number => Math.max(min, Math.min(size, Math.floor(maxW / (Math.max(1, text.length) * 0.6))));
