# Fan lines — Derecho de Admisión

Dialogue pool for the ticket-booth clerk game. Voice: Argentine barra brava, rioplatense with voseo and lunfardo, rude and funny football banter. English is **localized**, not literal: the same attitude should land for a speaker who doesn't know lunfardo. Keep `choripán`, club nicknames, `DNI`, `barra`, and `amargos` where they already read well.

The clerk is always **el de la boletería** / **the ticket booth guy**. Never *portero*, *goalkeeper*, or *porter*.

No slurs, no homophobic, racist or xenophobic chants, no attacks on real people. CELESTE / Celeste / ESTADIO CELESTE are `brand()` tokens in `game/i18n.ts` and become the player's chosen club if the line goes through `t()` / `tl()`.

Machine-readable twin: `fan-lines.json`. Each line is `{es, en}`. To drop a list into `i18n.ts` `L`, build `[en[], es[]]` (English first, same length, same index).

## Denial reason ids (from the repo)

Found in `game/fans.ts`. Citation labels live in `game/i18n.ts` as `short.<rule>` / `rule.<rule>`. There is no reason-picker in the current build: any correct denial of a flawed fan awards `DENY_BONUS` (5) from `game/config.ts`.

| `kind` (use this id) | `rule` | From day | Label (en / es-AR) | Source |
|---|---|---:|---|---|
| `expired-id` | `id-expiry` | 1 | Expired ID card / DNI vencido | `game/fans.ts FLAWS` |
| `ticket-date` | `ticket-date` | 1 | Ticket not for today / Entrada de otro partido | `game/fans.ts FLAWS` |
| `name` | `names` | 1 | Names did not match / Los nombres no coinciden | `game/fans.ts FLAWS` |
| `photo` | `photo` | 1 | Photo did not match / La foto no coincide | `game/fans.ts FLAWS` |
| `no-ticket` | `basic-docs` | 1 | Missing a required paper / Faltaba un papel obligatorio | `game/fans.ts FLAWS` Fan has no ticket. VIP/press use a pass instead; this flaw is for ticket holders. |
| `gate` | `gates` | 2 | Gate closed today / Puerta cerrada hoy | `game/fans.ts FLAWS` Gates A–D; only some are open that day. |
| `ticket-crest` | `ticket-crest` | 2 | Forged ticket crest / Escudo trucho en la entrada | `game/fans.ts FLAWS` Ticket should carry the home (CELESTE) crest. |
| `no-member` | `member` | 3 | Membership not valid (missing pass) / Carnet de socio inválido (falta el carnet) | `game/fans.ts FLAWS` |
| `member-old` | `member` | 3 | Membership not valid (renewal passed) / Carnet de socio inválido (cuota vencida) | `game/fans.ts FLAWS` |
| `member-crest` | `member` | 3 | Membership not valid (wrong crest) / Carnet de socio inválido (escudo ajeno) | `game/fans.ts FLAWS` |
| `vax-old` | `vax` | 4 | Vaccination not valid (old dose) / Vacunación no válida (dosis vieja) | `game/fans.ts FLAWS` |
| `no-vax` | `vax` | 4 | Vaccination not valid (missing card) / Vacunación no válida (falta el carnet) | `game/fans.ts FLAWS` |
| `unlisted` | `guest-list` | 5 | VIP not on guest list / VIP que no estaba en la lista | `game/fans.ts FLAWS` VIP fans only. |
| `press-outlet` | `press-list` | 6 | Press credential not valid (outlet) / Credencial de prensa inválida (medio) | `game/fans.ts FLAWS` Press fans only. |
| `press-date` | `press-list` | 6 | Press credential not valid (date) / Credencial de prensa inválida (fecha) | `game/fans.ts FLAWS` Press fans only. |
| `city` | `city-ban` | 7 | Suspended issuing city / Ciudad de emisión suspendida | `game/fans.ts FLAWS` IDs issued in CORDOBA are treated as forgeries. |
| `section` | `sections` | 8 | Section closed today / Sector cerrado hoy | `game/fans.ts FLAWS` Final day: only NORTE and SUR are open; ESTE/OESTE are closed. |
| `rival` | `rival-ban` | 3 | Barred away fan (obvious) / Visitante vetado (evidente) | `game/fans.ts rivalFlaw()` Away fans of today's opponent, from day 3 (BAN_FROM_DAY). Jersey and badge show the rival club. |
| `rival-hidden` | `rival-ban` | 3 | Barred away fan (hidden badge) / Visitante vetado (escudo disimulado) | `game/fans.ts rivalFlaw()` Home jersey, faint ID badge; ticket club line gives them away. Current code uses confess.rival for this kind too. |

`rival-hidden` currently shares `confess.rival` when the player questions the right fields (`fans.ts` `answer()`). These lines still key it separately so a later build can give it its own hello/confess.

## Existing dialogue format

There is already a small bark system, all in `game/i18n.ts`, consumed like this:

- **Single strings** in `T`: `'confess.expired-id': ['Expired? I never look at that date...', '¿Vencido? Nunca me fijo en esa fecha...']` — English first, then es-AR.
- **Lists** in `L`: `'hello.home': [ ['en1', 'en2'], ['es1', 'es2'] ]`. `tl(key)` returns the list in the current language; a pick by index stays aligned.
- `makeFan()` sets `fan.hello = pick(tl('hello.' + type))` for `home | rival | vip | press | bribe`. Flawed fans currently get a generic type hello, not a flaw-specific chamuyo. Hook `excuse.<kind>` here.
- `answer()` (questioning two fields): if the pair catches the flaw, `tk('confess.' + kind)` (with `rival-hidden` mapped to `rival`); otherwise `pick(tl('bluff'))` or `pick(tl('fine'))`.
- Radio in `scenes/Play.ts` uses `tl('chatter')` (lines prefixed `RADIO:`). The **queue** pool below is crowd shouts from the line, a new category.
- There are **no** approved / denied reaction pools yet. Bribes are a fan type (`bribe`) from day 3: a banknote is spawned and paying `BRIBE_PAY` (15) is dragging it onto the desk. `hello.bribe` is the spoken hook.

## 1. Chamuyos per denial reason

Arrival / excuse lines a flawed fan says when trying to get in. Each one hints at the flaw so the player can catch it. 8 lines per `kind`.

### `expired-id` — DNI vencido / Expired ID card

Rule `id-expiry`, from day 1. Source: `game/fans.ts FLAWS`.

1. **es:** ¿Cómo que el DNI está vencido? Si la cara es la misma, boludo, mirame.  
   **en:** What do you mean the ID's expired? It's the same face, mate, look at me. ✅ *approved exact es-AR*

2. **es:** ¿Vencido? Nunca me fijo en esa fecha, jefe, mirá que soy yo.  
   **en:** Expired? I never look at that date, boss — look, it's me.

3. **es:** Lo iba a renovar la semana que viene, te lo juro, no seas ortiva.  
   **en:** I was gonna renew it next week, I swear. Don't be a stickler.

4. **es:** El DNI está un toque vencido, pero la cara no venció, ¿o sí?  
   **en:** The ID's a tad out of date, but this face hasn't expired, has it?

5. **es:** En el Registro están de paro, flaco, por eso no lo renové.  
   **en:** The registry office is on strike, pal, that's why I didn't renew.

6. **es:** Mirá la foto y mirame a mí. El papel es un detalle, dale.  
   **en:** Look at the photo, then look at me. The date's a technicality, c'mon.

7. **es:** Está vencido de hace dos días, no me vas a rebotar por eso.  
   **en:** It's been expired two days. You're not bouncing me for that.

8. **es:** Mi vieja tiene el recibo de la renovación, pero se quedó en el bondi.  
   **en:** Mum's got the renewal receipt, but she left it on the bus.

### `ticket-date` — Entrada de otro partido / Ticket not for today

Rule `ticket-date`, from day 1. Source: `game/fans.ts FLAWS`.

1. **es:** ¿Otro partido? Me la vendió un primo, él dijo que era para hoy.  
   **en:** Wrong match? My cousin sold it to me — he swore it was for today.

2. **es:** Es la entrada de la fecha pasada, pero el rival es el mismo, boludo.  
   **en:** It's last fixture's ticket, but it's the same opponent, mate.

3. **es:** La fecha está mal impresa, el muchacho de afuera me la dio así.  
   **en:** The date's misprinted. The guy outside handed it to me like this.

4. **es:** Hoy, mañana, es el mismo campeonato, no jodás.  
   **en:** Today, tomorrow, it's the same tournament. Don't start.

5. **es:** La compré para el miércoles y lo pasaron a hoy, no es mi culpa.  
   **en:** I bought it for Wednesday and they moved the match to today. Not my fault.

6. **es:** Mirá bien, que el 7 y el 1 se parecen, no seas tramposo.  
   **en:** Look closer — the 7 and the 1 look alike. Don't be a nitpicker.

7. **es:** Esta es de la semana que viene, pero ya estoy acá, dejame pasar.  
   **en:** This one's for next week, but I'm already here. Just let me through.

8. **es:** Me equivoqué de día, jefe, pero el asiento es el mismo, dale.  
   **en:** I got the day wrong, boss, but it's the same seat. C'mon.

### `name` — Los nombres no coinciden / Names did not match

Rule `names`, from day 1. Source: `game/fans.ts FLAWS`.

1. **es:** ¿Derecho de admisión yo? Ese es otro con el mismo nombre, hay mil Gómez.  
   **en:** A stadium ban, me? That's some other bloke with the same name — there's a thousand Gómezes. ✅ *approved exact es-AR*  
  *EN adapted:* derecho de admisión → stadium ban (not 'right of admission'); bloke added for voice

2. **es:** El apellido en la entrada está mal escrito, es un error de la boletería, no mío.  
   **en:** The surname on the ticket's misspelled. That's the booth's typo, not mine.

3. **es:** Es el DNI de mi hermano, pero somos casi iguales, no vas a notar la diferencia.  
   **en:** It's my brother's ID, but we look the same. You won't even notice.

4. **es:** En un papel soy Fernández y en el otro Fernandes, es la misma persona, flaco.  
   **en:** One paper says Fernández, the other says Fernandes. Same person, pal.

5. **es:** Me casé y no actualicé todo, por eso no coinciden, ¿okey?  
   **en:** I got married and didn't update everything, that's why they don't match, okay?

6. **es:** Lo del segundo nombre no entra en la entrada, por eso parece otro.  
   **en:** The middle name wouldn't fit on the ticket, that's why it looks like someone else.

7. **es:** Hay un typo en el ticket, el muchacho del puesto lo cargó con los dedos gordos.  
   **en:** There's a typo on the ticket. The guy at the window had sausage fingers.

8. **es:** No es otro tipo, soy yo con el nombre dado vuelta, mirá bien.  
   **en:** It's not some other guy — it's me with the name back to front. Look properly.

### `photo` — La foto no coincide / Photo did not match

Rule `photo`, from day 1. Source: `game/fans.ts FLAWS`.

1. **es:** La foto es vieja, flaco, me corté el pelo y me dejé el bigote, soy yo.  
   **en:** It's an old photo, pal. I cut my hair and grew the moustache. It's me.

2. **es:** Está bien que no me parezco, la del DNI me la sacaron a los dieciséis.  
   **en:** Fine, I don't look like that. They took the ID photo when I was sixteen.

3. **es:** Me prestó el documento un amigo, pero mirame que tengo cara de honesto.  
   **en:** A mate lent me the ID, but look at me — I've got an honest face.

4. **es:** Los lentes los uso nomás para el documento, no soy otro tipo.  
   **en:** I only wear the glasses for the ID. I'm not some other guy.

5. **es:** Me puse moreno en el verano, por eso la foto está más clara, dale.  
   **en:** I got a tan over the summer, that's why the photo looks paler. C'mon.

6. **es:** ¿Esa no soy yo? Cotejá la oreja, jefe, la oreja no miente.  
   **en:** That's not me? Check the ear, boss. The ear never lies.

7. **es:** Me hinché la cara de tanto gritar, no es que sea otro.  
   **en:** My face is puffy from all the shouting. Doesn't mean I'm somebody else.

8. **es:** La foto es de mi primo, se parece un montón, no seas desconfiado.  
   **en:** The photo's my cousin's. He looks just like me, don't be so suspicious.

### `no-ticket` — Faltaba un papel obligatorio / Missing a required paper

Rule `basic-docs`, from day 1. Source: `game/fans.ts FLAWS`.
Fan has no ticket. VIP/press use a pass instead; this flaw is for ticket holders.

1. **es:** Maestro, la entrada la tiene mi primo que ya está adentro, te lo juro por mi vieja.  
   **en:** Boss, my cousin's already inside with the ticket, I swear on my mum. ✅ *approved exact es-AR*

2. **es:** ¿Una entrada? Pensé que con el DNI alcanzaba, nadie me avisó.  
   **en:** A ticket? I thought the ID was enough. Nobody told me.

3. **es:** La dejé en el auto, te lo juro, dejame ir a buscarla y vuelvo.  
   **en:** I left it in the car, I swear. Let me go grab it and I'll be right back.

4. **es:** Se la pedí prestada a un pibe de la fila, ahora no aparece, la concha de la lora.  
   **en:** I borrowed it off a kid in the queue, and now he's vanished. For fuck's sake.  
  *EN adapted:* la concha de la lora → for fuck's sake (not a literal translation)

5. **es:** Me la comió el molinete de la otra puerta, mirá si te voy a mentir.  
   **en:** The turnstile at the other gate ate it. Why would I lie about that?

6. **es:** Pagué por transferencia y no me llegó el PDF, fijate en el sistema.  
   **en:** I paid by transfer and the PDF never arrived. Check the system.

7. **es:** Está en el bolsillo del otro pantalón, el que se quedó en el lavarropas.  
   **en:** It's in the pocket of my other trousers — the ones still in the wash.

8. **es:** Hoy entran de arriba, no hace falta entrada, me dijo un soberano de la popular.  
   **en:** Today it's open house, no ticket needed. A regular from the terrace told me.

### `gate` — Puerta cerrada hoy / Gate closed today

Rule `gates`, from day 2. Source: `game/fans.ts FLAWS`.
Gates A–D; only some are open that day.

1. **es:** ¿Esta puerta está cerrada? ¡Nadie me avisó, la puta madre!  
   **en:** This gate's closed? Nobody told me, for fuck's sake!  
  *EN adapted:* la puta madre → for fuck's sake

2. **es:** Siempre entro por esta puerta, desde el noventa y ocho, no me vengas ahora.  
   **en:** I've always come in this gate, since '98. Don't change it on me now.

3. **es:** El ticket dice Puerta C, pero C queda del otro lado del mundo, bancame.  
   **en:** The ticket says Gate C, but C is on the other side of the planet. Work with me.

4. **es:** Me vendieron esta puerta porque las otras estaban agotadas, no es mi problema.  
   **en:** They sold me this gate because the others were sold out. Not my problem.

5. **es:** La A y la B se parecen en el papel, no me rebotes por una letra.  
   **en:** A and B look the same on the paper. Don't bounce me over one letter.

6. **es:** Está mal impresa la puerta, fijate que el resto está impecable.  
   **en:** The gate letter's misprinted. Check the rest, it's spotless.

7. **es:** Dejame cruzar a la puerta que sí está abierta, no soy un vivo.  
   **en:** Let me walk over to the gate that's actually open. I'm not trying it on.

8. **es:** Hoy abrieron esta también, me dijo el de seguridad de afuera.  
   **en:** They opened this one too today. The security guy outside told me.

### `ticket-crest` — Escudo trucho en la entrada / Forged ticket crest

Rule `ticket-crest`, from day 2. Source: `game/fans.ts FLAWS`.
Ticket should carry the home (CELESTE) crest.

1. **es:** Un escudo es un escudo... ¡me salió más barato afuera!  
   **en:** A crest is a crest... it was cheaper off the guy outside!

2. **es:** El muchacho de la esquina me la vendió con este escudo, yo qué sé.  
   **en:** The guy on the corner sold it to me with this crest on it. How would I know?

3. **es:** Está medio borroso el escudo, pero es de CELESTE, te lo juro.  
   **en:** The crest's a bit blurry, but it's CELESTE's, I swear.

4. **es:** Es una reimpresión, por eso el escudo parece de otro, no es trucha.  
   **en:** It's a reprint, that's why the crest looks off. It's not a fake.

5. **es:** Me la consiguieron de una reventa, el escudo vino así, no me mires mal.  
   **en:** Someone got it off a reseller. The crest came like that, don't look at me like that.

6. **es:** El de la imprenta se equivocó de cliché, no soy un falsificador, boludo.  
   **en:** The printer used the wrong plate. I'm not a forger, mate.

7. **es:** Mirá el código, el código está bien, el dibujito es un detalle.  
   **en:** Look at the code, the code is fine. The little picture's a detail.

8. **es:** Si el papel es oficial, el escudito qué más da, dejame entrar.  
   **en:** If the paper's official, who cares about the little badge? Let me in.

### `no-member` — Carnet de socio inválido (falta el carnet) / Membership not valid (missing pass)

Rule `member`, from day 3. Source: `game/fans.ts FLAWS`.

1. **es:** ¿Carnet de socio? ¡Hace años que vengo y nunca me lo pidieron!  
   **en:** A membership pass? I've been coming for years and they never asked!

2. **es:** Lo dejé en el bar de la esquina, con el vasito, vuelvo en un toque.  
   **en:** I left it at the corner bar, with my drink. I'll be back in a second.

3. **es:** Soy socio, no traje el plástico, tengo el número acá en el celular.  
   **en:** I am a member, I just didn't bring the plastic. I've got the number on my phone.

4. **es:** Hoy dejan pasar a los no socios, es fecha especial, me dijeron.  
   **en:** They're letting non-members in today, it's a special fixture. That's what I was told.

5. **es:** Lo tramité y todavía no me lo entregaron, tengo el comprobante... en casa.  
   **en:** I applied and they still haven't issued it. I've got the receipt... at home.

6. **es:** Mi hermano el socio ya entró con los dos carnets, dejame que te lo traiga.  
   **en:** My brother the member already went in with both passes. Let me go fetch it.

7. **es:** En la popular no pedían carnet, ¿por qué acá sí, la puta madre?  
   **en:** On the terrace they weren't asking for a pass. Why here, for fuck's sake?  
  *EN adapted:* la puta madre → for fuck's sake

8. **es:** Se me quedó en el otro saco, el de los partidos, no soy un colado.  
   **en:** I left it in my other jacket, the match-day one. I'm not a gatecrasher.  
  *EN adapted:* colado → gatecrasher

### `member-old` — Carnet de socio inválido (cuota vencida) / Membership not valid (renewal passed)

Rule `member`, from day 3. Source: `game/fans.ts FLAWS`.

1. **es:** Lo iba a renovar. Está todo muy caro, bancame esta fecha.  
   **en:** I was going to renew. Everything's so expensive. Cover me for this match.

2. **es:** La cuota se me venció ayer, mañana pago, no me dejes afuera.  
   **en:** The dues lapsed yesterday. I'll pay tomorrow, don't leave me outside.

3. **es:** El débito no me lo tomó el banco, el carnet está al día en espíritu.  
   **en:** The bank bounced the direct debit. The card's up to date in spirit.

4. **es:** Renové online y no me llegó el mail, fijate en el sistema de socios.  
   **en:** I renewed online and the email never came. Check the members' system.

5. **es:** Soy socio desde que nací, no me vas a rebotar por una fecha, boludo.  
   **en:** I've been a member since I was born. You're not bouncing me over a date, mate.

6. **es:** Mi viejo paga la cuota y se olvidó este mes, no es mi culpa.  
   **en:** My old man pays the dues and he forgot this month. Not my fault.

7. **es:** Está vencido el carnet pero el número de socio es el mismo, dale.  
   **en:** The pass is expired but the membership number is the same. C'mon.

8. **es:** Me di de baja por error y ya llamé al club, estoy en trámite.  
   **en:** I got unsigned by mistake and I already called the club. It's being sorted.

### `member-crest` — Carnet de socio inválido (escudo ajeno) / Membership not valid (wrong crest)

Rule `member`, from day 3. Source: `game/fans.ts FLAWS`.

1. **es:** ¿Un socio es un socio, no? El escudo es un detalle.  
   **en:** A member is a member, no? The crest is a detail.

2. **es:** Me prestaron el carnet, pero yo también soy de CELESTE, de toda la vida.  
   **en:** Someone lent me the pass, but I'm CELESTE too, all my life.

3. **es:** El escudo está descolorido, parece de otro, pero es el nuestro.  
   **en:** The crest's faded, it looks like another club's, but it's ours.

4. **es:** Lo imprimieron mal en la sede, no es un carnet trucho, jefe.  
   **en:** They printed it wrong at the club office. It's not a fake pass, boss.

5. **es:** Es el carnet de cuando era socio del otro club, ahora soy de acá, te lo juro.  
   **en:** It's from when I was a member of the other club. I'm with this lot now, I swear.

6. **es:** El plástico es viejo, le pusieron el escudo anterior, no me mires así.  
   **en:** The plastic's old, they stuck the previous crest on it. Don't look at me like that.

7. **es:** Compré el carnet a un muchacho de afuera, el escudo vino así.  
   **en:** I bought the pass off a guy outside. The crest came like that.

8. **es:** Si el nombre soy yo, el escudito qué más da, no seas tramposo.  
   **en:** If the name's mine, who cares about the little badge? Don't be a nitpicker.

### `vax-old` — Vacunación no válida (dosis vieja) / Vaccination not valid (old dose)

Rule `vax`, from day 4. Source: `game/fans.ts FLAWS`.

1. **es:** Me iba a dar la dosis nueva la semana que viene, lo juro.  
   **en:** I was going to get the new dose next week, I swear.

2. **es:** La fecha está atrasada un toque, pero la vacuna es la misma, flaco.  
   **en:** The date's a little behind, but it's the same vaccine, pal.

3. **es:** El hospital no tenía turnos, por eso es de hace un año, no seas ortiva.  
   **en:** The hospital had no appointments, that's why it's from a year ago. Don't be a stickler.

4. **es:** ¿Está vencida la dosis? A mí no me avisó nadie, jefe.  
   **en:** The dose is out of date? Nobody told me, boss.

5. **es:** Me la puse el año pasado y no me enfermé nunca, alcanza, ¿no?  
   **en:** I had it last year and I never got sick. That's good enough, right?

6. **es:** El carnet no lo actualizaron, la dosis nueva está en otro papel que no traje.  
   **en:** They never updated the card. The new dose is on another slip I didn't bring.

7. **es:** Es de la campaña anterior, pero el sticker es auténtico, mirá.  
   **en:** It's from the last campaign, but the sticker's genuine. Look.

8. **es:** Dos meses de diferencia no es para rebotarme, dale, empieza el partido.  
   **en:** Two months out is not worth bouncing me. C'mon, the match is starting.

### `no-vax` — Vacunación no válida (falta el carnet) / Vaccination not valid (missing card)

Rule `vax`, from day 4. Source: `game/fans.ts FLAWS`.

1. **es:** ¿El carnet de vacunación? Me lo olvidé en casa, te lo juro por mamá.  
   **en:** The vaccination card? I left it at home, I swear on my mum.

2. **es:** No sabía que lo pedían hoy, la semana pasada no hacía falta.  
   **en:** I didn't know they were asking for it today. Last week you didn't need it.

3. **es:** Lo tiene mi señora en la cartera, ella ya entró por la otra puerta.  
   **en:** My wife's got it in her bag, and she's already in through the other gate.

4. **es:** Se me mojó en el choripán y se hizo un chicle, no lo pude traer.  
   **en:** I got choripán grease on it and it turned to mush. I couldn't bring it.  
  *EN adapted:* kept choripán; 'se hizo un chicle' → turned to mush

5. **es:** Estoy exento, tengo un certificado, pero lo dejé en el trabajo.  
   **en:** I'm exempt, I've got a certificate, but I left it at work.

6. **es:** En el celular lo tengo, ¿no te sirve una captura, jefe?  
   **en:** I've got it on my phone. A screenshot won't do, boss?

7. **es:** Me lo pidió el de la otra cola y no me lo devolvió, ese hijo de puta.  
   **en:** A guy in the other queue borrowed it and never gave it back, the bastard.  
  *EN adapted:* hijo de puta → the bastard

8. **es:** Hoy no controlan el carnet, me dijo un pibe de la fila, no me jodás.  
   **en:** They're not checking the card today, a kid in the line told me. Don't start.

### `unlisted` — VIP que no estaba en la lista / VIP not on guest list

Rule `guest-list`, from day 5. Source: `game/fans.ts FLAWS`.
VIP fans only.

1. **es:** ¿No estoy en la lista? ¿Sabés quién soy yo, pibe?  
   **en:** Not on the list? Do you know who I am, kid?

2. **es:** Me invitó el presidente en persona, fijate bien el apellido.  
   **en:** The president invited me personally. Look at the surname properly.

3. **es:** Estoy como acompañante del de oro, él ya está en el palco, llamalo.  
   **en:** I'm the plus-one of a gold-tier guest. He's already in the box, call him.

4. **es:** Mi nombre está con una typo, buscá parecido, no me hagas quedar mal.  
   **en:** My name's got a typo. Search something close, don't make me look bad.

5. **es:** Me agregaron anoche por WhatsApp, el de protocolo se olvidó de imprimir.  
   **en:** They added me last night on WhatsApp. Protocol forgot to print the new list.

6. **es:** Soy el reemplazo del que figura, se enfermó, acá está el pase igual.  
   **en:** I'm standing in for the name on the list, he got sick. The pass is still good.

7. **es:** No me hagas esperar, me están filmando para la tele, dale.  
   **en:** Don't keep me waiting, they're filming me for TV. Come on.

8. **es:** La lista esa está desactualizada, llamá a la oficina de los palcos, ahora.  
   **en:** That list is out of date. Call the box office, right now.

### `press-outlet` — Credencial de prensa inválida (medio) / Press credential not valid (outlet)

Rule `press-list`, from day 6. Source: `game/fans.ts FLAWS`.
Press fans only.

1. **es:** Somos un medio chico. Muy independiente. Muy de barrio.  
   **en:** We're a small outlet. Very independent. Very neighbourhood.

2. **es:** El medio no está en tu listita, pero tengo veinte mil seguidores, flaco.  
   **en:** The outlet's not on your little list, but I've got twenty thousand followers, pal.

3. **es:** Laburo freelance para todos, ¿qué más da el logo, no?  
   **en:** I freelance for everybody. Who cares about the logo, yeah?

4. **es:** Nos cambiamos de nombre la semana pasada, antes éramos los de la lista.  
   **en:** We changed our name last week. Before that we were the ones on the list.

5. **es:** Soy el fotógrafo del que sí está acreditado, él ya entró con la cámara chica.  
   **en:** I'm the photographer for the guy who is accredited. He's already in with the small camera.

6. **es:** Es un medio del interior, no los cargaron, no es mi culpa.  
   **en:** It's a paper from the provinces. They didn't load it in. Not my fault.

7. **es:** La credencial la imprimí yo, pero el medio existe, googlealo.  
   **en:** I printed the credential myself, but the outlet exists. Google it.

8. **es:** Hoy cubro para un amigo del canal, el pase es de él, yo soy el móvil.  
   **en:** I'm covering for a mate at the network. The pass is his, I'm the live unit.

### `press-date` — Credencial de prensa inválida (fecha) / Press credential not valid (date)

Rule `press-list`, from day 6. Source: `game/fans.ts FLAWS`.
Press fans only.

1. **es:** Una credencial vieja... la otra vez me sirvió, no jodás.  
   **en:** An old credential... it worked last time. Don't start.

2. **es:** Es de la fecha pasada, pero el torneo es el mismo, jefe.  
   **en:** It's from last matchday, but it's the same tournament, boss.

3. **es:** El de prensa no nos mandó la nueva, tengo el mail pidiéndola.  
   **en:** Press office never sent the new one. I've got the email chasing it.

4. **es:** La fecha está corrida un día, error de imprenta, mirá el resto.  
   **en:** The date's off by a day, printer's error. Look at the rest of it.

5. **es:** Me acreditaron para todo el mes, esta es la plastificada de siempre.  
   **en:** I'm accredited for the whole month. This is the usual laminated one.

6. **es:** La vigente está en el auto de producción, el pibe está dando vueltas.  
   **en:** The current one is in the production van. The kid's still driving around.

7. **es:** Hoy no pedían fecha nueva, me dijo un colega que ya entró.  
   **en:** They weren't asking for a new date today. A colleague who's already in told me.

8. **es:** Renovarla cuesta una fortuna y cobramos en choripán, bancame.  
   **en:** Renewing it costs a fortune and we get paid in choripán. Give me a break.

### `city` — Ciudad de emisión suspendida / Suspended issuing city

Rule `city-ban`, from day 7. Source: `game/fans.ts FLAWS`.
IDs issued in CORDOBA are treated as forgeries.

1. **es:** ¿Trucho? ¡Me salió un montón de plata en Córdoba, no me jodás!  
   **en:** Forged? It cost me a fortune in Córdoba, don't mess me about!

2. **es:** Soy de Córdoba, el DNI es así, no todos nacimos en Buenos Aires, eh.  
   **en:** I'm from Córdoba, that's how the ID is. Not all of us were born in Buenos Aires, eh.

3. **es:** La veda de Córdoba no me la puedo creer, yo no falsifiqué nada.  
   **en:** I can't believe the Córdoba ban. I didn't forge a thing.

4. **es:** Lo tramité en Córdoba porque laburo allá, no es un documento trucho.  
   **en:** I applied for it in Córdoba because I work there. It's not a fake document.

5. **es:** Cambiame la ciudad en el sistema si querés, pero la cara es mía.  
   **en:** Change the city in the system if you want, but the face is mine.

6. **es:** Hay una cédula nueva, esta es la vieja de Córdoba, igual soy yo.  
   **en:** There's a new card out, this is the old Córdoba one. It's still me.

7. **es:** Si todos los de Córdoba están vetados, la tribuna va a quedar vacía, boludo.  
   **en:** If everybody from Córdoba is barred, the stand's going to be empty, mate.

8. **es:** Me mudé a Rosario hace años, no actualicé el lugar de emisión, es todo.  
   **en:** I moved to Rosario years ago and never updated the issuing city. That's all.

### `section` — Sector cerrado hoy / Section closed today

Rule `sections`, from day 8. Source: `game/fans.ts FLAWS`.
Final day: only NORTE and SUR are open; ESTE/OESTE are closed.

1. **es:** ¿ESTE está cerrado? ¡Pero mis amigos están ahí, la puta que te parió!  
   **en:** ESTE is closed? But my mates are in there, for fuck's sake!  
  *EN adapted:* la puta que te parió → for fuck's sake

2. **es:** El ticket dice OESTE, no sabía que hoy solo abrían Norte y Sur.  
   **en:** The ticket says OESTE. I didn't know only North and South were open today.

3. **es:** Me vendieron ESTE porque NORTE estaba agotado, ahora qué hago, flaco.  
   **en:** They sold me ESTE because NORTE was sold out. What am I supposed to do now, pal.

4. **es:** Cambio de sector, me siento en el Sur, dejame pasar y me acomodo.  
   **en:** I'll switch sections, I'll sit in the South. Let me through and I'll sort myself out.

5. **es:** ESTE y OESTE los cerraron recién, yo ya tenía la entrada, no es justo.  
   **en:** They only just shut ESTE and OESTE. I already had the ticket, that's not fair.

6. **es:** Es un error de impresión, yo pedí popular Norte, mirá el resto del ticket.  
   **en:** It's a printing error, I asked for the North terrace. Look at the rest of the ticket.

7. **es:** Mis pibes ya están en el Oeste, no me dejes solo afuera, dale.  
   **en:** My lads are already in the West. Don't leave me out here on my own, c'mon.

8. **es:** Hoy la final es un caos, todos los sectores cuentan, no seas tramposo.  
   **en:** It's the final, it's chaos, every section should count. Don't be a nitpicker.

### `rival` — Visitante vetado (evidente) / Barred away fan (obvious)

Rule `rival-ban`, from day 3. Source: `game/fans.ts rivalFlaw()`.
Away fans of today's opponent, from day 3 (BAN_FROM_DAY). Jersey and badge show the rival club.

1. **es:** No, no, esta camiseta es de mi hermano, yo soy de los nuestros de toda la vida.  
   **en:** No, no, this shirt's my brother's — I've been one of ours my whole life. ✅ *approved exact es-AR*  
  *EN adapted:* los nuestros → one of ours (home support), not a literal 'ours'

2. **es:** Soy un hincha neutral, te lo juro, vine a ver el partido nomás.  
   **en:** I'm a neutral, I swear, I only came to watch the match.

3. **es:** La camiseta es trucha, la compré porque era barata, yo soy de CELESTE.  
   **en:** The shirt's a knock-off, I bought it because it was cheap. I support CELESTE.

4. **es:** El escudo del DNI es de cuando era chico, ahora soy de acá, cambié.  
   **en:** The badge on the ID is from when I was a kid. I support this lot now, I switched.

5. **es:** Vine con un amigo de la otra, pero yo no, no me juntes, jefe.  
   **en:** I came with a mate from the other side, but I'm not one of them. Don't lump me in, boss.

6. **es:** Esto no es una camiseta rival, es un modelo viejo de los nuestros, fijate.  
   **en:** This isn't a rival shirt, it's an old home kit of ours. Have a proper look.

7. **es:** Sí, laburo cerca de su cancha, por eso el documento, no soy de ellos.  
   **en:** Yeah, I work near their ground, that's why the papers look like that. I'm not one of them.

8. **es:** Bueno, soy de la otra, pero hoy vengo en paz, no voy a cantar, lo juro.  
   **en:** Alright, I support the other lot, but I'm here in peace today. I won't even sing, I swear.

### `rival-hidden` — Visitante vetado (escudo disimulado) / Barred away fan (hidden badge)

Rule `rival-ban`, from day 3. Source: `game/fans.ts rivalFlaw()`.
Home jersey, faint ID badge; ticket club line gives them away. Current code uses confess.rival for this kind too.

1. **es:** Mirá qué camiseta de CELESTE que tengo, soy de los nuestros, obvio.  
   **en:** Look at this CELESTE shirt. I'm one of ours, obviously.

2. **es:** El documento está un poco borrado, se me mojó, no es que esconda nada.  
   **en:** The ID's a bit faded, it got wet. I'm not hiding anything.

3. **es:** ¿En la entrada dice otra cosa? Error de la máquina, yo soy local, papá.  
   **en:** The ticket says something else? Machine error. I'm home support, pal.

4. **es:** El escudito del DNI no se lee? Mejor, así no discutimos, dejame entrar.  
   **en:** Can't read the badge on the ID? Even better, then we don't have to argue. Let me in.

5. **es:** Hoy me vestí de local para no calentar la previa, no me mires mal.  
   **en:** I dressed in the home colours so I wouldn't wind up the buildup. Don't look at me like that.

6. **es:** Soy de acá, de toda la vida, lo que no se ve en el papel no existe.  
   **en:** I'm from here, all my life. If you can't see it on the paper, it doesn't exist.

7. **es:** La línea del club en el ticket está mal, yo pedí local, te lo juro.  
   **en:** The club line on the ticket is wrong. I asked for a home seat, I swear.

8. **es:** No soy de la veda, jefe, si fuera de la otra vendría con la camiseta, ¿no?  
   **en:** I'm not one of the banned lot, boss. If I was, I'd have shown up in their shirt, wouldn't I?

## 2. Arrival lines for valid fans

Use `arrival.valid` as a shared pool, or the type-specific `hello.*` lists to extend the ones already in `i18n.ts`.

### `arrival.valid` (home fans with clean papers)

1. **es:** ¡Vamos Celeste! Acá tenés mis papeles, todo en regla.  
   **en:** C'mon Celeste! Here are my papers, all in order.

2. **es:** ¡Hoy hay partidazo, eh! Dale que quiero entrar a cantar.  
   **en:** Big match today, eh! C'mon, I want to get in and sing.

3. **es:** Buenas, jefe, DNI y entrada, como corresponde.  
   **en:** Afternoon, boss. ID and ticket, as it should be.

4. **es:** Llegué temprano para no pelearla, mirá qué ordenado que vengo.  
   **en:** I got here early so I wouldn't have to fight it. Look how tidy I came.

5. **es:** La popular ya se escucha de acá, dejame pasar que me pierdo el recibimiento.  
   **en:** You can already hear the terrace from here. Let me through or I'll miss the welcome.

6. **es:** Todo impecable, ni una fecha rara, soy un profesional de la fila.  
   **en:** All spotless, not a dodgy date in sight. I'm a professional at this queue.

7. **es:** Buenas tardes, acá está todo, no te voy a hacer perder tiempo.  
   **en:** Good afternoon, here's everything. I won't waste your time.

8. **es:** Traje hasta el carnet de socio al día, no vas a tener que pensar, eh.  
   **en:** I even brought the membership pass, paid up. You won't even have to think, eh.

9. **es:** Qué olor a choripán, hermano, aprobame rápido que me muero de hambre.  
   **en:** Smell of choripán, brother. Stamp me through quick, I'm starving.

10. **es:** Soy de CELESTE desde la cuna, papeles postales, dale.  
   **en:** I've been CELESTE since the cradle. Papers are textbook, c'mon.

11. **es:** No te voy a chamuyar, está todo bien, revisá tranquilo.  
   **en:** I'm not going to feed you a line. It's all good, check at your leisure.  
  *EN adapted:* chamuyar → feed you a line

12. **es:** El de atrás mío es un vivo, yo no, mirá qué lindo que está mi ticket.  
   **en:** The guy behind me is a sly one, I'm not. Look how lovely my ticket is.  
  *EN adapted:* vivo → sly one

13. **es:** Me vine con tiempo, con el termo y con los papeles, haceme el favor.  
   **en:** I came early, flask and papers and all. Do me the courtesy.

14. **es:** Hoy no vengo a discutir, vengo a entrar, está todo en orden, jefe.  
   **en:** I'm not here to argue today, I'm here to go in. It's all in order, boss.

### `hello.home` (short, drop-in tone of the current list)

1. **es:** ¡Vamos Celeste! Acá tenés mis papeles.  
   **en:** C'mon Celeste! Here are my papers.

2. **es:** ¡Hoy hay partidazo, eh!  
   **en:** Big match today, eh?

3. **es:** ¡Rápido, que me pierdo el inicio!  
   **en:** Hurry up, I'm going to miss kick-off!

4. **es:** Buenas tardes, jefe.  
   **en:** Good afternoon, boss.

### `hello.rival` (away fans on days they are allowed, or any clean visit)

1. **es:** Soy visita, pero vengo con la entrada en regla, sin bardo.  
   **en:** I'm away support, but the ticket's in order. No trouble.

2. **es:** Hoy se puede, ¿no? Papeles lindos, camiseta a la vista, sin chamuyo.  
   **en:** We're allowed in today, right? Nice papers, shirt out in the open, no spiel.

3. **es:** Vine a alentar a los míos, no a pelearla en la puerta, dejame pasar.  
   **en:** I came to back my lot, not to have a row at the gate. Let me through.

4. **es:** Soy un hincha de visita educado, mirá qué orden que traigo.  
   **en:** I'm a well-behaved away fan. Look how organised I am.

5. **es:** La veda no es hoy, jefe, relajá, acá está todo.  
   **en:** The ban isn't today, boss. Relax, here's everything.

6. **es:** Qué lindo puesto. ¿Puedo pasar? Tengo la de visitante en regla.  
   **en:** Nice booth. Can I go in? The away ticket's legit.

### `hello.vip`

1. **es:** Hace treinta años que vengo a esta tribuna, jefe. Acá tenés.  
   **en:** Thirty years in this stand, boss. Here you go.

2. **es:** Me traía mi viejo cuando era pibe. Después seguí viniendo yo.  
   **en:** My old man used to bring me when I was a kid. I just never stopped coming.

3. **es:** Buenas. Esta popular me vio crecer, no te voy a entretener.  
   **en:** Afternoon. This terrace watched me grow up. I won't keep you.

4. **es:** Che, qué épocas. Yo ya estaba acá cuando la tribuna era de madera.  
   **en:** Those were the days, eh? I was already here when this stand was still made of wood.

5. **es:** Soy de los que vienen igual, llueva o haga un frío de locos. Tomá.  
   **en:** I'm one of those who show up rain or freezing cold. Here.

6. **es:** Buenas, jefe. Toda una vida en esta popular. Dale, que quiero entrar a cantar.  
   **en:** Afternoon, boss. I've been in this stand all my life. C'mon, I want to get in and sing.

### `hello.press`

1. **es:** Prensa. Necesito el túnel antes del inicio.  
   **en:** Press. I need the tunnel before kick-off.

2. **es:** Dos minutos, tengo un móvil en vivo.  
   **en:** Two minutes, I've got a live report.

3. **es:** Credencial de hoy, medio de la lista, no me hagas perder el himno.  
   **en:** Today's credential, outlet's on the list. Don't make me miss the anthem.

4. **es:** Voy al mixed zone, jefe, si me frenás se cae la nota.  
   **en:** I'm heading to the mixed zone, boss. If you stop me, the piece is dead.

5. **es:** Cámara y pase, todo en regla, dejame pasar que ya están saliendo.  
   **en:** Camera and pass, all in order. Let me through, they're already coming out.

6. **es:** No vengo a cantar, vengo a laburar, abrime la puerta de prensa.  
   **en:** I'm not here to sing, I'm here to work. Open the press gate.

## 3. Bribe attempts

Fan type `bribe` from day 3 (`fans.ts` / `run.ts`). 75% of bribe fans also carry a flaw. Spoken hook while the banknote is on the tray.

1. **es:** Dale, te tiro una moneda y quedamos como amigos.  
   **en:** C'mon, I'll slip you a coin and we'll be mates. ✅ *approved exact es-AR*  
  *EN adapted:* te tiro una moneda → slip you a coin (idiomatic bribe, not 'throw a coin')

2. **es:** Psst... ¿y si mirás para otro lado? El alquiler también te llega a vos, ¿no? Tomá.  
   **en:** Psst... maybe you look the other way? Rent's due for you too, right? Take this.

3. **es:** Esta no es una coima, es un presente, para el café, jefe.  
   **en:** This isn't a bribe, it's a little gift. For a coffee, boss.

4. **es:** Te dejo un billete abajo del documento, vos no viste nada, yo tampoco.  
   **en:** I'll leave a note under the ID. You didn't see a thing, and neither did I.

5. **es:** Quince monedas y este papelito desaparece de tu memoria, trato hecho.  
   **en:** Fifteen coins and this little paper disappears from your memory. Deal?

6. **es:** No soy un delincuente, es un empujoncito, todos lo hacen en esta puerta.  
   **en:** I'm not a crook, it's a little nudge. Everybody does it at this gate.

7. **es:** Tomá, y fijate menos el escudo, que hoy está medio raro, ¿sí?  
   **en:** Here. And maybe look a little less closely at the crest, it's a bit off today, yeah?

8. **es:** La familia come igual, boludo, quedate con esto y sellá positivo.  
   **en:** The family still has to eat, mate. Keep this and stamp me through.

9. **es:** Si me aprobás, hay otro tanto cuando salga, palabra de hincha.  
   **en:** If you let me in, there's as much again when I come out. Fan's honour.

10. **es:** No es mucho, pero es honesto... bueno, no es honesto, pero es plata.  
   **en:** It's not much, but it's honest... alright, it's not honest, but it is money.

## 4. Reactions when denied

1. **es:** Sos un botón, hermano, un botón.  
   **en:** You're a snitch, brother. A bloody snitch. ✅ *approved exact es-AR*  
  *EN adapted:* botón → snitch (not 'button')

2. **es:** Andá a laburar a la cancha de los amargos.  
   **en:** Go work the booth at the amargos' ground. ✅ *approved exact es-AR*  
  *EN adapted:* kept amargos (Racing's name for Independiente); cancha → ground; booth added to keep 'el de la boletería' in world

3. **es:** Bueno, entro por la otra puerta, gil.  
   **en:** Fine, I'll go in the other door, you mug. ✅ *approved exact es-AR*  
  *EN adapted:* gil → you mug (terrace English, not just 'idiot')

4. **es:** La concha de la lora, te creés policía ahora.  
   **en:** For fuck's sake, you think you're a cop now.  
  *EN adapted:* la concha de la lora → for fuck's sake

5. **es:** Me estás robando el partido, hijo de puta.  
   **en:** You're stealing the match from me, you bastard.  
  *EN adapted:* hijo de puta → you bastard

6. **es:** Anotame el apellido, que en la próxima fecha nos vemos, eh.  
   **en:** Write my name down. We'll see each other next matchday, eh.

7. **es:** Rebotame, rebotame, después pedís agua en la popular y nadie te da.  
   **en:** Go on, bounce me. Next time you want a drink on the terrace, nobody's got one for you.

8. **es:** Qué amargo que sos, flaco, parece que no te gusta el fútbol.  
   **en:** You're a joyless sod, pal. Anyone would think you don't like football.  
  *EN adapted:* amargo as a personality jab → joyless sod

9. **es:** Vas a dejar la tribuna vacía de tanto rechazar, copado el criterio.  
   **en:** You'll leave the stand empty at this rate. Love the judgement.

10. **es:** No me grites el sello en la cara, ya entendí, tramposo.  
   **en:** Don't shout the stamp in my face, I got it, you nitpicker.

11. **es:** Buena la de durito, después no te quejes si te silban de afuera.  
   **en:** Nice tough-guy act. Don't complain later if they whistle at you from outside.

12. **es:** Andá, sellá, hacete el vivo, el partido lo vemos igual en un televisor de la esquina.  
   **en:** Go on, stamp it, play the big man. We'll watch the match on a TV on the corner anyway.

13. **es:** Qué botón que te mandaste, la puta que te parió.  
   **en:** What a snitch move, for fuck's sake.  
  *EN adapted:* botón + la puta que te parió localized

14. **es:** Me rebotaste por un papelito, sos un ortiva de manual.  
   **en:** You bounced me over a scrap of paper. You're a killjoy straight out of the manual.  
  *EN adapted:* ortiva → killjoy

The line *Andá a laburar a la cancha de los amargos* is the exact wording Ema asked for (replacing an earlier Independiente-specific version). *Los amargos* is what Racing fans call Independiente; as a generic denial it still reads as “go work at the joyless lot’s ground.”

## 5. Reactions when approved

1. **es:** ¡Eso, mi jefe! Sabía que eras de los buenos.  
   **en:** That's it, boss! I knew you were one of the good ones.

2. **es:** Dale, que te debo un choripán, hermano.  
   **en:** C'mon then, I owe you a choripán, brother.

3. **es:** ¡Vamos Celeste! Gracias, no te voy a olvidar.  
   **en:** C'mon Celeste! Thank you, I won't forget this.

4. **es:** Bien ahí, no todos en la boletería tienen corazón.  
   **en:** Nice one. Not everybody in the ticket booth has a heart.

5. **es:** Sellame rápido que se me escapa el bombo, ¡vamos!  
   **en:** Stamp me quick, the drum's getting away from me, let's go!

6. **es:** Sos un capo, la puta madre, adentro a cantar.  
   **en:** You're a legend, bloody hell, I'm going in to sing.  
  *EN adapted:* la puta madre → bloody hell (celebration, not an attack)

7. **es:** Buena esa, ahora a llenar la popular, nos vemos adentro.  
   **en:** That's the stuff. Now let's fill the terrace, see you inside.

8. **es:** Te lo agradezco, flaco, ojalá te toque un aguinaldo.  
   **en:** I appreciate it, pal. Hope you get a little bonus for that.

9. **es:** Eso se hace, no ser un ortiva, te debo una.  
   **en:** That's how you do it — not being a killjoy. I owe you one.  
  *EN adapted:* ortiva → killjoy

10. **es:** ¡Arriba CELESTE! Este de la boletería es de los nuestros.  
   **en:** Up the CELESTE! This ticket booth guy is one of ours.

## 6. Queue chatter / background shouts

Crowd in the line, not the radio. Always refers to the clerk as **el de la boletería** / **the ticket booth guy**.

1. **es:** ¡Dale que empieza el partido, la puta que te parió!  
   **en:** Get a move on, the match is kicking off, for fuck's sake! ✅ *approved exact es-AR*  
  *EN adapted:* la puta que te parió → for fuck's sake (not a literal maternal insult)

2. **es:** ¡Este de la boletería es más lento que el VAR!  
   **en:** This ticket booth guy is slower than VAR! ✅ *approved exact es-AR*

3. **es:** ¡Abrí la puerta que se nos enfría el choripán!  
   **en:** Open the gate, the choripán's going cold! ✅ *approved exact es-AR*

4. **es:** ¡Uh, lo rebotaste al Tano! Mañana te espera en la esquina, eh.  
   **en:** Whoa, you bounced the Tano! He'll be waiting on the corner for you tomorrow, eh. ✅ *approved exact es-AR*  
  *EN adapted:* rebotaste → bounced (stadium refusal slang)

5. **es:** ¡Mové el sello, el de la boletería, que se nos va el primer tiempo!  
   **en:** Move the stamp, ticket booth guy, we're going to miss the first half!

6. **es:** ¡La fila da la vuelta a la manzana, acelerá un poco, hermano!  
   **en:** The queue's around the block, speed it up a bit, brother!

7. **es:** ¡Dejá de hojear tanto, el de la boletería, no es la Biblia!  
   **en:** Stop leafing through everything, ticket booth guy, it's not the Bible!

8. **es:** ¡A este lo van a jubilar en la ventanilla, más lento no se consigue!  
   **en:** They're going to retire this one at the window. You couldn't find anyone slower!

9. **es:** ¡Que cante la popular, y que despierte el de la boletería!  
   **en:** Let the terrace sing, and somebody wake the ticket booth guy!

10. **es:** ¡Si seguís así, el de la boletería, nos comemos el segundo tiempo en la calle!  
   **en:** If you keep this up, ticket booth guy, we'll be watching the second half in the street!

11. **es:** ¡Un poco de muñeca, jefe, que atrás hay gente con nenes!  
   **en:** A bit of wrist, boss, there are people with kids behind us!

12. **es:** ¡El de la boletería se quedó mirando el DNI como si fuera un Picasso!  
   **en:** The ticket booth guy's staring at the ID like it's a Picasso!

13. **es:** ¡Dale, hay olor a bengala y a cebolla, abrí de una vez!  
   **en:** C'mon, it smells of flares and onions, open up already!

14. **es:** ¡No te hagas el vivo con los papeles, apurate, boludo!  
   **en:** Don't play the clever one with the papers, hurry up, mate!

15. **es:** ¡La previa se nos está muriendo acá afuera, la concha de la lora!  
   **en:** The buildup's dying out here, for fuck's sake!  
  *EN adapted:* la concha de la lora → for fuck's sake

16. **es:** ¡El de la boletería está más trabado que el VAR en la lluvia!  
   **en:** The ticket booth guy is more stuck than VAR in the rain!

17. **es:** ¡Pasalo al de adelante, está todo bien, se ve de acá!  
   **en:** Wave the guy in front through, it's all fine, we can see from here!

18. **es:** ¡Si rebotás a uno más, la fila te va a cantar de todo, eh!  
   **en:** If you bounce one more, the queue's going to sing you the whole songbook, eh!

19. **es:** ¡Un sellito, un sellito, que el de la boletería se quedó dormido!  
   **en:** A little stamp, a little stamp, the ticket booth guy's fallen asleep!

20. **es:** ¡Y ya lo ve, y ya lo ve, el de la boletería no nos deja entrar...!  
   **en:** And there they are, and there they are, the ticket booth guy won't let us in...!  
  *EN adapted:* chant cadence kept; 'Y ya lo ve' → 'And there they are'

## 7. Club chants and rival taunts

Template (fill `{tag}` from each club's `chantTag`, or use the ready-made `chant` string):

- **es:** Y ya lo ve, y ya lo ve, es el equipo de {tag}...
- **en:** And there they are, and there they are, it's the team of {tag}...

22 pickable clubs (crest + stadium, day-8 rival) plus 4 opponent-only crest clubs from `game/clubs.ts`. Taunts are from that club's fans about their defined rival. Racing fans call Independiente **los amargos**.

### `river` — River

Pickable. Nicknames (es): los Millonarios, la Banda, el Más Grande. (en): the Millionaires, la Banda, the Biggest.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de River Plate...
- **chant en:** And there they are, and there they are, it's the team of River Plate...
- **Day 8 rival:** `boca` (clasico)

1. **es:** La Bombonera se cae, se cae, se cae...  
   **en:** The Bombonera is falling down, falling down, falling down...

2. **es:** Los de la Ribera vinieron a gritar y se van calladitos.  
   **en:** The Ribera lot came to shout and they're leaving quiet as mice.

3. **es:** Xeneizes de cartón, hoy la Banda los deja sin voz.  
   **en:** Cardboard Xeneizes, la Banda's leaving them voiceless today.

### `boca` — Boca

Pickable. Nicknames (es): los Xeneizes, los de la Ribera, el Azul y Oro. (en): the Xeneizes, the Ribera lot, Blue and Gold.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de Boca Juniors...
- **chant en:** And there they are, and there they are, it's the team of Boca Juniors...
- **Day 8 rival:** `river` (clasico)

1. **es:** Las gallinas vinieron en limusina y se van en colectivo.  
   **en:** The chickens came in a limousine and they're going home on the bus.  
  *EN adapted:* gallinas is the classic Boca taunt for River; kept as chickens

2. **es:** La Banda de enfrente siempre llorando al árbitro.  
   **en:** The Banda from across the way, always crying to the referee.

3. **es:** Millonarios de mentira, hoy la Ribera canta y ustedes callan.  
   **en:** Fake millionaires: today the Ribera sings and you lot stay quiet.

### `independiente` — Independiente

Pickable. Nicknames (es): el Rojo, los Diablos Rojos, el Rey de Copas. (en): the Rojo, the Red Devils, the King of Cups.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de el Rojo...
- **chant en:** And there they are, and there they are, it's the team of the Rojo...
- **Day 8 rival:** `racing` (clasico)

1. **es:** La Academia de cartón, hoy el Rojo les enseña la lección.  
   **en:** Cardboard Academy, today the Rojo's teaching them the lesson.

2. **es:** Los de Avellaneda de al lado vinieron a mirar, se van a callar.  
   **en:** The lot from the other side of Avellaneda came to watch, and they'll leave quiet.

3. **es:** Que se rinda la Acadé, que se rinda la Acadé...  
   **en:** Let the Acadé surrender, let the Acadé surrender...

### `san-lorenzo` — San Lorenzo

Pickable. Nicknames (es): el Ciclón, los Cuervos, los Santos. (en): the Cyclone, the Crows, the Saints.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de el Ciclón...
- **chant en:** And there they are, and there they are, it's the team of the Cyclone...
- **Day 8 rival:** `huracan` (clasico)

1. **es:** El Globo se pinchó, se pinchó, se pinchó...  
   **en:** The Globo popped, it popped, it popped...

2. **es:** Los quemeros vinieron a volar y se quedan en el piso.  
   **en:** The Quemeros came to fly and they're staying on the ground.

3. **es:** Hoy el Ciclón se lleva al Globo puesto, como siempre.  
   **en:** Today the Cyclone's walking off with the Globo, as usual.

### `racing` — Racing

Pickable. Nicknames (es): la Academia, la Acadé, el Primer Grande. (en): the Academy, the Acadé, the First Great.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de la Acadé...
- **chant en:** And there they are, and there they are, it's the team of the Acadé...
- **Day 8 rival:** `independiente` (clasico)

1. **es:** Que se rinda el amargo, que se rinda el amargo...  
   **en:** Let the amargo surrender, let the amargo surrender...

2. **es:** Los amargos lloran en su casita, como siempre.  
   **en:** The amargos are crying in their little house, as usual.

3. **es:** El Rojo de al lado, pecho frío y amargo, como siempre.  
   **en:** The Rojo next door, ice-cold and amargo, as usual.  
  *EN adapted:* pecho frío → ice-cold; amargos kept (Racing's name for Independiente)

### `rosario-central` — Central

Pickable. Nicknames (es): los Canallas, el Canalla, la Academia rosarina. (en): the Canallas, the Canalla, the Rosario Academy.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de los Canallas...
- **chant en:** And there they are, and there they are, it's the team of the Canallas...
- **Day 8 rival:** `newells` (clasico)

1. **es:** La Lepra no se cura, se queda en el Coloso llorando.  
   **en:** The Lepra doesn't get better, they're left crying in the Coloso.

2. **es:** Rojinegros de cartón, hoy el Canalla les tapa la boca.  
   **en:** Cardboard red-and-blacks, today the Canalla's shutting them up.

3. **es:** Del otro lado del parque vinieron y se van callados.  
   **en:** They came from the other side of the park and they're leaving quiet.

### `velez` — Vélez

Pickable. Nicknames (es): el Fortín, el Veedett, el Fortín de Liniers. (en): the Fortín, the Veedett, the Fort of Liniers.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de el Fortín...
- **chant en:** And there they are, and there they are, it's the team of the Fortín...
- **Day 8 rival:** `argentinos` (caliente)

1. **es:** El Bicho vino a picar y se queda sin aguijón.  
   **en:** The Bicho came to sting and it's leaving without a stinger.

2. **es:** Los de La Paternal vinieron de visita y se van calladitos.  
   **en:** The La Paternal lot came as visitors and they're leaving quiet.

3. **es:** Hoy el Fortín no se cae, y el Bicho no entra.  
   **en:** Today the Fortín isn't falling, and the Bicho isn't getting in.

### `huracan` — Huracán

Pickable. Nicknames (es): el Globo, los Quemeros, el Globo de Parque Patricios. (en): the Globo, the Quemeros, the Globo of Parque Patricios.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de el Globo...
- **chant en:** And there they are, and there they are, it's the team of the Globo...
- **Day 8 rival:** `san-lorenzo` (clasico)

1. **es:** El Ciclón se desinfló, se desinfló, se desinfló...  
   **en:** The Cyclone fizzled out, fizzled out, fizzled out...

2. **es:** Los cuervos vinieron a graznar y se quedan sin voz.  
   **en:** The crows came to caw and they're left without a voice.

3. **es:** Hoy el Globo vuela y el Ciclón se queda en Boedo llorando.  
   **en:** Today the Globo flies and the Cyclone's left crying in Boedo.

### `lanus` — Lanús

Pickable. Nicknames (es): el Granate, la Granate, el Ciclón del Sur. (en): the Granate, the Maroon, the Cyclone of the South.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de el Granate...
- **chant en:** And there they are, and there they are, it's the team of the Granate...
- **Day 8 rival:** `banfield` (clasico)

1. **es:** El Taladro se rompió, se rompió, se rompió...  
   **en:** The Taladro snapped, it snapped, it snapped...

2. **es:** Los del Sur de al lado vinieron a perforar y se van torcidos.  
   **en:** The southern neighbours came to drill and they're leaving bent.

3. **es:** Hoy el Granate pinta la noche y el Taladro no hace un agujero.  
   **en:** Today the Granate paints the night and the Taladro can't make a hole.

### `estudiantes` — Estudiantes

Pickable. Nicknames (es): el Pincha, el León, el Pincharrata. (en): the Pincha, the Lion, the Pincharrata.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de el Pincha...
- **chant en:** And there they are, and there they are, it's the team of the Pincha...
- **Day 8 rival:** `gimnasia` (clasico)

1. **es:** El Lobo está de ronda, pero hoy no aúlla nadie.  
   **en:** The Lobo's on the prowl, but nobody's howling today.

2. **es:** Los triperos vinieron al Único y se van sin voz.  
   **en:** The Triperos came to the Único and they're leaving voiceless.

3. **es:** Que se rinda el Lobo, que se rinda el Lobo...  
   **en:** Let the Lobo surrender, let the Lobo surrender...

### `gimnasia` — Gimnasia

Pickable. Nicknames (es): el Lobo, los Triperos, el Lobo de El Bosque. (en): the Lobo, the Triperos, the Wolf of El Bosque.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de el Lobo...
- **chant en:** And there they are, and there they are, it's the team of the Lobo...
- **Day 8 rival:** `estudiantes` (clasico)

1. **es:** El Pincha se pinchó, se pinchó, se pinchó...  
   **en:** The Pincha popped, it popped, it popped...

2. **es:** Los del León vinieron al Bosque y se van sin rugido.  
   **en:** The Lion lot came to El Bosque and they're leaving without a roar.

3. **es:** Hoy aúlla el Lobo y el Pincha se queda mudo.  
   **en:** Today the Lobo howls and the Pincha stays mute.

### `newells` — Newell's

Pickable. Nicknames (es): la Lepra, los Rojinegros, la Lepra rosarina. (en): the Lepra, the Red-and-Blacks, the Rosario Lepra.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de la Lepra...
- **chant en:** And there they are, and there they are, it's the team of the Lepra...
- **Day 8 rival:** `rosario-central` (clasico)

1. **es:** El Canalla se quedó sin alma, se quedó sin alma...  
   **en:** The Canalla's got no soul left, no soul left...

2. **es:** Los de Arroyito vinieron a ladrar y se van con la cola entre las patas.  
   **en:** The Arroyito lot came to bark and they're leaving with their tails between their legs.

3. **es:** Hoy la Lepra canta y el Canalla se esconde en el Gigante.  
   **en:** Today the Lepra sings and the Canalla's hiding in the Gigante.

### `talleres` — Talleres

Pickable. Nicknames (es): la T, el Matador, el Albiazul. (en): la T, the Matador, the Blue-and-White.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de la T...
- **chant en:** And there they are, and there they are, it's the team of la T...
- **Day 8 rival:** `central-cordoba` (caliente)

1. **es:** El Ferro vino de visita y se vuelve sin silbato.  
   **en:** El Ferro came as visitors and they're going home with no whistle.

2. **es:** Los ferroviarios de Santiago hoy no pasan, la T no los deja.  
   **en:** The railwaymen from Santiago aren't getting through today, la T won't have it.

3. **es:** Que se rinda el Ferro, que se rinda el Ferro...  
   **en:** Let el Ferro surrender, let el Ferro surrender...

### `aldosivi` — Aldosivi

Pickable. Nicknames (es): el Tiburón, el Tiburón del Atlántico, el Verde y Amarillo. (en): the Shark, the Atlantic Shark, the Green-and-Yellow.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de el Tiburón...
- **chant en:** And there they are, and there they are, it's the team of the Shark...
- **Day 8 rival:** `sarmiento` (caliente)

1. **es:** El Verde de Junín vino a morder y se queda sin dientes.  
   **en:** The Green from Junín came to bite and they're leaving with no teeth.

2. **es:** Los del Eva Perón hoy no nadan, el Tiburón se los come.  
   **en:** The Eva Perón lot aren't swimming today, the Shark's having them for dinner.

3. **es:** Que se rinda el Guapo, que se rinda el Guapo...  
   **en:** Let the Guapo surrender, let the Guapo surrender...

### `argentinos` — Argentinos

Pickable. Nicknames (es): el Bicho, el Semillero, el Bicho de La Paternal. (en): the Bicho, the Nursery, the Bicho of La Paternal.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de el Bicho...
- **chant en:** And there they are, and there they are, it's the team of the Bicho...
- **Day 8 rival:** `velez` (caliente)

1. **es:** El Fortín se cae, se cae, se cae...  
   **en:** The Fortín is falling down, falling down, falling down...

2. **es:** Los de Liniers vinieron a hacerse los grandes y se van callados.  
   **en:** The Liniers lot came to play the big side and they're leaving quiet.

3. **es:** Hoy pica el Bicho y el Fortín no tiene muralla.  
   **en:** Today the Bicho stings and the Fortín hasn't got a wall.

### `platense` — Platense

Pickable. Nicknames (es): el Calamar, el Marrón, el Calamar de Vicente López. (en): the Squid, the Brown, the Squid of Vicente López.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de el Calamar...
- **chant en:** And there they are, and there they are, it's the team of the Squid...
- **Day 8 rival:** `velez` (caliente)

1. **es:** El Fortín se moja, se moja, se moja...  
   **en:** The Fortín's getting soaked, getting soaked, getting soaked...

2. **es:** Los de Liniers vinieron a nadar y el Calamar los envuelve.  
   **en:** The Liniers lot came for a swim and the Squid's wrapping them up.

3. **es:** Hoy tinta el Calamar y el Fortín no ve la pelota.  
   **en:** Today the Squid's inking the water and the Fortín can't see the ball.

### `banfield` — Banfield

Pickable. Nicknames (es): el Taladro, el Verde, el Taladro del Sur. (en): the Taladro, the Green, the Drill of the South.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de el Taladro...
- **chant en:** And there they are, and there they are, it's the team of the Taladro...
- **Day 8 rival:** `lanus` (clasico)

1. **es:** El Granate se desteñó, se desteñó, se desteñó...  
   **en:** The Granate faded, it faded, it faded...

2. **es:** Los de Lanús vinieron a pintarla y se van sin color.  
   **en:** The Lanús lot came to paint the town and they're leaving colourless.

3. **es:** Hoy perfora el Taladro y el Granate no para un centro.  
   **en:** Today the Taladro drills through and the Granate can't stop a cross.

### `sarmiento` — Sarmiento

Pickable. Nicknames (es): el Verde, el Guapo, el Verde de Junín. (en): the Green, the Guapo, the Green of Junín.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de el Verde...
- **chant en:** And there they are, and there they are, it's the team of the Green...
- **Day 8 rival:** `aldosivi` (caliente)

1. **es:** El Tiburón se ahogó, se ahogó, se ahogó...  
   **en:** The Shark drowned, it drowned, it drowned...

2. **es:** Los de Mar del Plata vinieron a nadar y se quedan en la orilla.  
   **en:** The Mar del Plata lot came for a swim and they're stuck on the shore.

3. **es:** Hoy el Guapo no se rinde, y el Tiburón se vuelve al mar.  
   **en:** Today the Guapo doesn't surrender, and the Shark's going back to the sea.

### `atletico-tucuman` — Atlético Tucumán

Pickable. Nicknames (es): el Decano, el Gigante del Norte, el Celeste tucumano. (en): the Decano, the Giant of the North, the Tucumán Sky-Blues.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de el Decano...
- **chant en:** And there they are, and there they are, it's the team of the Decano...
- **Day 8 rival:** `central-cordoba` (caliente)

1. **es:** El Ferro se descarriló, se descarriló, se descarriló...  
   **en:** El Ferro came off the rails, off the rails, off the rails...

2. **es:** Los de Santiago vinieron al Fierro y se vuelven sin canto.  
   **en:** The Santiago lot came to the Fierro and they're going home with no song.

3. **es:** Hoy canta el Decano y el Ferro no silba más.  
   **en:** Today the Decano sings and el Ferro doesn't whistle any more.

### `union` — Unión

Pickable. Nicknames (es): el Tatengue, el Rojo de Santa Fe, el Tatengue de Santa Fe. (en): the Tatengue, the Red of Santa Fe, the Tatengue of Santa Fe.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de el Tatengue...
- **chant en:** And there they are, and there they are, it's the team of the Tatengue...
- **Day 8 rival:** `rosario-central` (caliente)

1. **es:** El Canalla vino a Santa Fe y se vuelve sin voz.  
   **en:** The Canalla came to Santa Fe and they're going home voiceless.

2. **es:** Los de Arroyito hoy no ladran, el Tatengue les tapa la boca.  
   **en:** The Arroyito lot aren't barking today, the Tatengue's shutting them up.

3. **es:** Que se rinda el Canalla, que se rinda el Canalla...  
   **en:** Let the Canalla surrender, let the Canalla surrender...

### `defensa` — Defensa

Pickable. Nicknames (es): el Halcón, el Halcón de Varela, el Verde y Amarillo. (en): the Hawk, the Hawk of Varela, the Green-and-Yellow.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de el Halcón...
- **chant en:** And there they are, and there they are, it's the team of the Hawk...
- **Day 8 rival:** `banfield` (caliente)

1. **es:** El Taladro se oxidó, se oxidó, se oxidó...  
   **en:** The Taladro rusted, it rusted, it rusted...

2. **es:** Los del Sur de al lado vinieron a perforar y el Halcón los mira de arriba.  
   **en:** The southern neighbours came to drill and the Hawk's watching from above.

3. **es:** Hoy vuela el Halcón y el Taladro no hace un agujero.  
   **en:** Today the Hawk flies and the Taladro can't make a hole.

### `central-cordoba` — Central Córdoba

Pickable. Nicknames (es): el Ferro, el Ferroviario, el Ferro de Santiago. (en): el Ferro, the Railwaymen, el Ferro of Santiago.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de el Ferro...
- **chant en:** And there they are, and there they are, it's the team of el Ferro...
- **Day 8 rival:** `atletico-tucuman` (caliente)

1. **es:** El Decano se quedó sin cátedra, se quedó sin cátedra...  
   **en:** The Decano's lost the lecture hall, lost the lecture hall...

2. **es:** Los de Tucumán vinieron a darse tono y se vuelven sin canto.  
   **en:** The Tucumán lot came to put on airs and they're going home with no song.

3. **es:** Hoy silba el Ferro y el Gigante del Norte no responde.  
   **en:** Today el Ferro whistles and the Giant of the North doesn't answer.

### `arsenal` — Arsenal

Opponent only (no stadium / no day-8 rival in `clubs.ts`). Nicknames (es): el Arse, el Viaducto, el de Sarandí. (en): el Arse, the Viaduct, the Sarandí lot.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de el Arse...
- **chant en:** And there they are, and there they are, it's the team of el Arse...
- No rival defined in the game data, so no taunt list.

### `colon` — Colón

Opponent only (no stadium / no day-8 rival in `clubs.ts`). Nicknames (es): el Sabalero, el de Santa Fe, el Sabalero de Santa Fe. (en): the Sabalero, the Santa Fe lot, the Sabalero of Santa Fe.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de el Sabalero...
- **chant en:** And there they are, and there they are, it's the team of the Sabalero...
- No rival defined in the game data, so no taunt list.

### `godoy-cruz` — Godoy Cruz

Opponent only (no stadium / no day-8 rival in `clubs.ts`). Nicknames (es): el Tomba, el Bodeguero, el Tomba de Mendoza. (en): the Tomba, the Winemaker, the Tomba of Mendoza.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de el Tomba...
- **chant en:** And there they are, and there they are, it's the team of the Tomba...
- No rival defined in the game data, so no taunt list.

### `patronato` — Patronato

Opponent only (no stadium / no day-8 rival in `clubs.ts`). Nicknames (es): el Patrón, el Patrón de Paraná, el de Entre Ríos. (en): el Patrón, el Patrón of Paraná, the Entre Ríos lot.

- **chant es:** Y ya lo ve, y ya lo ve, es el equipo de el Patrón...
- **chant en:** And there they are, and there they are, it's the team of el Patrón...
- No rival defined in the game data, so no taunt list.

## 8. Approved lines with no matching rule

Ema signed these off as chamuyos, but the current build has no pyro rule and no drunkenness rule. Ship them as colour, or hold them for a later rule.

1. **es:** Es una bengalita nomás, para el cumple de la hinchada, no seas ortiva.  
   **en:** It's just a little flare, for the barra's birthday, don't be a killjoy. ✅ *approved exact es-AR*  
  *EN adapted:* bengalita → little flare (kept barra); ortiva → killjoy  
  *No pyro / flare rule exists in the current game. Keep as colour, or as queue / bag-check flavour if a later rule is added.*

2. **es:** No estoy en pedo, flaco, es que vengo caminando desde Avellaneda.  
   **en:** I'm not pissed, pal, I've been walking all the way from Avellaneda. ✅ *approved exact es-AR*  
  *EN adapted:* en pedo → pissed (drunk, not literal); kept Avellaneda  
  *No drunkenness rule exists in the current game. Avellaneda is the Racing/Independiente neighbourhood, nice flavour on derby days.*

## 9. Extra `bluff` / `fine` (questioning)

Extensions of the existing `L` lists in `i18n.ts`, used when the player questions two fields.

### `bluff` (flawed fan, not caught yet)

1. **es:** ¡Eso está bien! Fijate vos.  
   **en:** That's fine! Check it yourself.

2. **es:** No sé de qué hablás.  
   **en:** I've got no idea what you mean.

3. **es:** Ahí está todo normal.  
   **en:** Everything's normal there.

4. **es:** Estás viendo mal, jefe, te juro que no hay nada raro.  
   **en:** You're seeing it wrong, boss, I swear there's nothing off.

5. **es:** Compará otra vez, te estás confundiendo solo.  
   **en:** Compare them again, you're confusing yourself.

6. **es:** Si hubiera algo mal, ¿te vendría con esa cara de palo, boludo?  
   **en:** If something was wrong, would I be standing here with a straight face, mate?

7. **es:** Revisá tranquilo, no me vas a encontrar nada, te lo firmo.  
   **en:** Take your time, you won't find a thing. I'll put my name on that.

8. **es:** Eso lo miré yo antes de venir, está impecable.  
   **en:** I checked that before I came. It's spotless.

### `fine` (valid fan, papers actually match)

1. **es:** Dicen lo mismo, jefe.  
   **en:** They both say the same, boss.

2. **es:** Está todo en orden. Mirá de nuevo.  
   **en:** That's all in order. Look again.

3. **es:** No hay nada mal ahí, te lo juro.  
   **en:** Nothing wrong there, I swear.

4. **es:** Compará despacio, vas a ver que cierra.  
   **en:** Compare them slowly, you'll see it adds up.

5. **es:** Traje todo en regla, no me hagas perder el recibimiento.  
   **en:** I brought everything in order. Don't make me miss the welcome.

6. **es:** Soy un hincha común, papeles comunes, no hay chamuyo acá.  
   **en:** I'm an ordinary fan, ordinary papers. No spiel here.

7. **es:** Fijate otra vez, que esta vez te digo que está bien.  
   **en:** Have another look. I'm telling you it's good this time.

8. **es:** Si querés llamá a un supervisor, pero te va a decir lo mismo.  
   **en:** Call a supervisor if you want, they'll tell you the same.

## Counts

- Chamuyos per flaw: 152 total (`expired-id` 8, `ticket-date` 8, `name` 8, `photo` 8, `no-ticket` 8, `gate` 8, `ticket-crest` 8, `vax-old` 8, `no-vax` 8, `member-old` 8, `member-crest` 8, `no-member` 8, `unlisted` 8, `press-outlet` 8, `press-date` 8, `city` 8, `section` 8, `rival` 8, `rival-hidden` 8)
- Valid arrivals: 14; hello.home 4, hello.rival 6, hello.vip 6, hello.press 6
- Bribes: 10
- Denied: 14; approved: 10
- Queue shouts: 20
- Bluff: 8; fine: 8; unmapped approved: 2
- Clubs: 26 (22 pickable); rival taunts: 66 across 22 clubs

## English that was adapted, not translated literally

The whole English side aims to be idiomatic, but these are the most deliberate localizations:

- **es:** ¿Derecho de admisión yo? Ese es otro con el mismo nombre, hay mil Gómez.
  **en:** A stadium ban, me? That's some other bloke with the same name — there's a thousand Gómezes.
  _derecho de admisión → stadium ban (not 'right of admission'); bloke added for voice_

- **es:** Se la pedí prestada a un pibe de la fila, ahora no aparece, la concha de la lora.
  **en:** I borrowed it off a kid in the queue, and now he's vanished. For fuck's sake.
  _la concha de la lora → for fuck's sake (not a literal translation)_

- **es:** ¿Esta puerta está cerrada? ¡Nadie me avisó, la puta madre!
  **en:** This gate's closed? Nobody told me, for fuck's sake!
  _la puta madre → for fuck's sake_

- **es:** Se me mojó en el choripán y se hizo un chicle, no lo pude traer.
  **en:** I got choripán grease on it and it turned to mush. I couldn't bring it.
  _kept choripán; 'se hizo un chicle' → turned to mush_

- **es:** Me lo pidió el de la otra cola y no me lo devolvió, ese hijo de puta.
  **en:** A guy in the other queue borrowed it and never gave it back, the bastard.
  _hijo de puta → the bastard_

- **es:** En la popular no pedían carnet, ¿por qué acá sí, la puta madre?
  **en:** On the terrace they weren't asking for a pass. Why here, for fuck's sake?
  _la puta madre → for fuck's sake_

- **es:** Se me quedó en el otro saco, el de los partidos, no soy un colado.
  **en:** I left it in my other jacket, the match-day one. I'm not a gatecrasher.
  _colado → gatecrasher_

- **es:** ¿ESTE está cerrado? ¡Pero mis amigos están ahí, la puta que te parió!
  **en:** ESTE is closed? But my mates are in there, for fuck's sake!
  _la puta que te parió → for fuck's sake_

- **es:** No, no, esta camiseta es de mi hermano, yo soy de los nuestros de toda la vida.
  **en:** No, no, this shirt's my brother's — I've been one of ours my whole life.
  _los nuestros → one of ours (home support), not a literal 'ours'_

- **es:** No te voy a chamuyar, está todo bien, revisá tranquilo.
  **en:** I'm not going to feed you a line. It's all good, check at your leisure.
  _chamuyar → feed you a line_

- **es:** El de atrás mío es un vivo, yo no, mirá qué lindo que está mi ticket.
  **en:** The guy behind me is a sly one, I'm not. Look how lovely my ticket is.
  _vivo → sly one_

- **es:** Dale, te tiro una moneda y quedamos como amigos.
  **en:** C'mon, I'll slip you a coin and we'll be mates.
  _te tiro una moneda → slip you a coin (idiomatic bribe, not 'throw a coin')_

- **es:** Sos un botón, hermano, un botón.
  **en:** You're a snitch, brother. A bloody snitch.
  _botón → snitch (not 'button')_

- **es:** Andá a laburar a la cancha de los amargos.
  **en:** Go work the booth at the amargos' ground.
  _kept amargos (Racing's name for Independiente); cancha → ground; booth added to keep 'el de la boletería' in world_

- **es:** Bueno, entro por la otra puerta, gil.
  **en:** Fine, I'll go in the other door, you mug.
  _gil → you mug (terrace English, not just 'idiot')_

- **es:** La concha de la lora, te creés policía ahora.
  **en:** For fuck's sake, you think you're a cop now.
  _la concha de la lora → for fuck's sake_

- **es:** Me estás robando el partido, hijo de puta.
  **en:** You're stealing the match from me, you bastard.
  _hijo de puta → you bastard_

- **es:** Qué amargo que sos, flaco, parece que no te gusta el fútbol.
  **en:** You're a joyless sod, pal. Anyone would think you don't like football.
  _amargo as a personality jab → joyless sod_

- **es:** Qué botón que te mandaste, la puta que te parió.
  **en:** What a snitch move, for fuck's sake.
  _botón + la puta que te parió localized_

- **es:** Me rebotaste por un papelito, sos un ortiva de manual.
  **en:** You bounced me over a scrap of paper. You're a killjoy straight out of the manual.
  _ortiva → killjoy_

- **es:** Sos un capo, la puta madre, adentro a cantar.
  **en:** You're a legend, bloody hell, I'm going in to sing.
  _la puta madre → bloody hell (celebration, not an attack)_

- **es:** Eso se hace, no ser un ortiva, te debo una.
  **en:** That's how you do it — not being a killjoy. I owe you one.
  _ortiva → killjoy_

- **es:** ¡Dale que empieza el partido, la puta que te parió!
  **en:** Get a move on, the match is kicking off, for fuck's sake!
  _la puta que te parió → for fuck's sake (not a literal maternal insult)_

- **es:** ¡Uh, lo rebotaste al Tano! Mañana te espera en la esquina, eh.
  **en:** Whoa, you bounced the Tano! He'll be waiting on the corner for you tomorrow, eh.
  _rebotaste → bounced (stadium refusal slang)_

- **es:** ¡La previa se nos está muriendo acá afuera, la concha de la lora!
  **en:** The buildup's dying out here, for fuck's sake!
  _la concha de la lora → for fuck's sake_

- **es:** ¡Y ya lo ve, y ya lo ve, el de la boletería no nos deja entrar...!
  **en:** And there they are, and there they are, the ticket booth guy won't let us in...!
  _chant cadence kept; 'Y ya lo ve' → 'And there they are'_

- **es:** Es una bengalita nomás, para el cumple de la hinchada, no seas ortiva.
  **en:** It's just a little flare, for the barra's birthday, don't be a killjoy.
  _bengalita → little flare (kept barra); ortiva → killjoy_

- **es:** No estoy en pedo, flaco, es que vengo caminando desde Avellaneda.
  **en:** I'm not pissed, pal, I've been walking all the way from Avellaneda.
  _en pedo → pissed (drunk, not literal); kept Avellaneda_

- **es:** Y ya lo ve, y ya lo ve, es el equipo de {tag}...
  **en:** And there they are, and there they are, it's the team of {tag}...
  _Y ya lo ve kept as a stadium cadence: 'And there they are' (not a word-for-word 'and already he sees it')._

- **es:** Las gallinas vinieron en limusina y se van en colectivo.
  **en:** The chickens came in a limousine and they're going home on the bus.
  _gallinas is the classic Boca taunt for River; kept as chickens_

- **es:** El Rojo de al lado, pecho frío y amargo, como siempre.
  **en:** The Rojo next door, ice-cold and amargo, as usual.
  _pecho frío → ice-cold; amargos kept (Racing's name for Independiente)_

