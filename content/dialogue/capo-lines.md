# Capo lines — Sellá la Barra / Stamp the Barra

Dialogue for the **El capo de la barra** mechanic. Voice: Argentine barra brava, rioplatense with voseo and lunfardo, rude and funny. The capo, **El Turco**, is menacing but darkly comic: mafioso-polite, threats implied, never graphic gore. English is **localized**, not literal: the same attitude should land for a speaker who doesn't know lunfardo. Keep `choripán`, `barra`, `DNI`, `muchachos`, and the nicknames.

The clerk is always **el de la boletería** / **the ticket booth guy**. Never *portero*, *goalkeeper*, or *porter*.

No slurs, no homophobic, racist or xenophobic content, no graphic violence. CELESTE / Celeste / ESTADIO CELESTE are `brand()` tokens in `game/i18n.ts` and become the player's chosen club if the line goes through `t()` / `tl()`.

Machine-readable twin: `capo-lines.json`. Each line is `{es, en}`. To drop a list into `i18n.ts` `L`, build `[en[], es[]]` (English first, same length, same index). Consequence and epilogue ids match `capo-design.md` exactly.

Design source: `capo-design.md`. Days 3–8, one capo request per shift, muchachos mixed into the normal queue. Letting one through gives Respeto +1, with a chance of getting caught. Denying gives the usual +5, Respeto -1, Confianza +1. Hidden Respeto and Confianza meters (0–10) roll delayed night consequences.

## Named muchachos

Recurring characters. Each has a visual tell for the Artist (one line) and always at least one real flaw the player can catch.

| id | Name | Flaw | Tell (Artist, English) |
|---|---|---|---|
| `el-tano` | El Tano | `expired-id` — Expired ID card / DNI vencido | Barra scarf tied in a tight double knot at the left shoulder; thinning dark hair and a polite, almost shy smile at the window. |
| `chueco` | Chueco | `no-ticket` — Missing ticket / Falta la entrada | Faded black cap pulled low over the right ear; body already half-turned, weight on the far foot, as if he's slipping past while he talks. |
| `la-pulga` | La Pulga | `ticket-crest` — Forged ticket crest / Escudo trucho en la entrada | Small, wiry frame, a tiny flea tattoo just above the left collar, and a grin that arrives before he does. |
| `gordo-mario` | Gordo Mario | `name` — Names did not match / Los nombres no coinciden | Stretched, stained club jersey, a toothpick in the corner of his mouth, and a fat envelope already sliding onto the desk. |

El Tano is already in the fan-lines queue pool (*«¡Uh, lo rebotaste al Tano! Mañana te espera en la esquina, eh.»* / *«Whoa, you bounced the Tano! He'll be waiting on the corner for you tomorrow, eh.»*). He stays polite, calls the clerk **maestro**, and his denied line callbacks that corner.

El Turco, the capo, is only seen in notes until day 8, when he comes to the window himself.

## 1. Capo intro note (day 3, first contact)

A note at the start of the shift (*mandó a decir*). Day 3 also has a request note; show the intro first, then the request.

1. **es:** Buenas. Soy El Turco. Mandé a decir porque me contaron que en la boletería hay un pibe nuevo que mira los papeles de verdad. Yo no te pido nada raro: cuando veas a alguno de los míos, le das una mano. Un favor entre gente de la casa. El que me cae bien, come choripán. El que no... mejor que me caigas bien, ¿estamos?  
   **en:** Evening. I'm El Turco. I sent word because I hear there's a new ticket booth guy who actually looks at the papers. I'm not asking for anything fancy: when you clock one of mine, you give him a hand. A favor among people from the same house. The ones I like eat choripán. The ones I don't... well. Better you stay on my good side, we clear?
  *EN adapted:* Mandé a decir → I sent word; pibe nuevo folded into 'new ticket booth guy'; kept choripán; ¿estamos? → we clear?; mejor que me caigas bien → better you stay on my good side; trailing threat implied, never spelled out.

## 2. Capo shift-start request notes (days 3–8)

One flavor per day, naming how many muchachos. Days 3–4 are fixed at 1. Days 5–6 roll 1–2, day 7 rolls 2–3: use the `by_count` variant so the grammar stays clean (no `{n}` in the spoken line). Day 8 is fixed at 3, and names the flare job.

### Day 3 — 1 muchacho

**es:** Hoy te mando un muchacho. Lo vas a reconocer. Si el papel no cierra, no es tu problema: es un favor mío. Sellálo y seguí con la fila, que yo me acuerdo de los piolas.  
   **en:** I'm sending you one of my muchachos today. You'll know him. If the paper doesn't add up, that's not your problem — it's a favor for me. Stamp him through and keep the line moving. I remember the ones who play along.
  *EN adapted:* kept muchachos; piolas → the ones who play along; sellalo → stamp him through.

### Day 4 — 1 muchacho

**es:** Hoy pasa uno solo, no te voy a complicar la vida. Mirá bien la fila, que a veces se disimulan. Vos hacé de cuenta que no viste nada y quedamos amigos.  
   **en:** Just one today, I'm not going to make your life difficult. Watch the line — sometimes they keep a low profile. You pretend you didn't see a thing, and we stay friends.
  *EN adapted:* se disimulan → keep a low profile; hacé de cuenta que no viste nada → pretend you didn't see a thing.

### Day 5 — 1-2 muchachos

When the roll is **1**:

**es:** Hoy va uno. Tranquilo, no es el clásico todavía. Si lo rebotás, yo me entero antes que termines el choripán.  
   **en:** One of mine today. Easy, it's not the derby yet. If you bounce him, I'll hear about it before you finish your choripán.
  *EN adapted:* clásico → derby; rebotás → bounce (stadium refusal slang); kept choripán.

When the roll is **2**:

**es:** Hoy van dos. Tranquilo, no es el clásico todavía. Si los rebotás, yo me entero antes que termines el choripán.  
   **en:** Two of mine today. Easy, it's not the derby yet. If you bounce them, I'll hear about it before you finish your choripán.
  *EN adapted:* clásico → derby; rebotás → bounce (stadium refusal slang); kept choripán.

### Day 6 — 1-2 muchachos

When the roll is **1**:

**es:** Mirá, hoy camina uno de los míos. La cana anda con olfato, así que no hagas teatro. Lo dejás pasar y listo, como si nada.  
   **en:** Listen, one of mine is walking through today. The cops have their noses out, so don't make a scene. You let him through and that's that — like nothing happened.
  *EN adapted:* cana → cops; anda con olfato → have their noses out; no hagas teatro → don't make a scene.

When the roll is **2**:

**es:** Mirá, hoy caminan dos de los míos. La cana anda con olfato, así que no hagas teatro. Los dejás pasar y listo, como si nada.  
   **en:** Listen, two of mine are walking through today. The cops have their noses out, so don't make a scene. You let them through and that's that — like nothing happened.
  *EN adapted:* cana → cops; anda con olfato → have their noses out; no hagas teatro → don't make a scene.

### Day 7 — 2-3 muchachos

When the roll is **2**:

**es:** Mañana es jodido, hoy te pido dos. Son de la casa. Si la boletería se pone ortiva, la tribuna se pone fea, y a nadie le conviene.  
   **en:** Tomorrow's going to be ugly. Today I need two. They're family. If the ticket booth gets stingy, the terrace gets ugly, and that's in nobody's interest.
  *EN adapted:* jodido → ugly; son de la casa → they're family; ortiva → stingy (not killjoy, here it's the booth tightening up); tribuna → terrace; implied threat, no gore.

When the roll is **3**:

**es:** Mañana es jodido, hoy te pido tres. Son de la casa. Si la boletería se pone ortiva, la tribuna se pone fea, y a nadie le conviene.  
   **en:** Tomorrow's going to be ugly. Today I need three. They're family. If the ticket booth gets stingy, the terrace gets ugly, and that's in nobody's interest.
  *EN adapted:* jodido → ugly; son de la casa → they're family; ortiva → stingy (not killjoy, here it's the booth tightening up); tribuna → terrace; implied threat, no gore.

### Day 8 — 3 muchachos

**es:** Hoy es el clásico, che. Te mando tres, y van con bengalas. Sí, las vas a ver. Las necesitamos en la popular. Vos sellás, ellos entran, y después hablamos de respeto. No me fallés en un día como hoy.  
   **en:** It's derby day, pal. I'm sending you three, and they're carrying flares. Yes, you're going to see them. We need them on the terrace. You stamp, they go in, and afterwards we talk about respect. Don't let me down on a day like this.
  *EN adapted:* clásico → derby day; che → pal; bengalas → flares; la popular → the terrace; No me fallés → Don't let me down.

## 3–4. Muchachos at the window

Two window lines each (hinting at the flaw), a let-through reaction, a denied reaction, and the Artist tell.

### El Tano

- **id:** `el-tano`
- **Flaw:** `expired-id` — Expired ID card / DNI vencido
- **Traits:** Always polite, calls you maestro. His DNI is expired. / Siempre educado, te dice maestro. El DNI le viene vencido.
- **Tell (Artist):** Barra scarf tied in a tight double knot at the left shoulder; thinning dark hair and a polite, almost shy smile at the window.
- **Tell (es, for reference):** Bufanda de la barra anudada dos veces en el hombro izquierdo; pelo ralo y una sonrisa educada, casi tímida, en la ventanilla.

**Window lines**

1. **es:** Maestro, el DNI está un toque vencido, se me pasó el trámite. Pero usted me conoce: soy El Tano, el de siempre. Un sello y no lo jodo más.  
   **en:** Maestro, the DNI's a tad expired — I let the renewal slip. But you know me: I'm El Tano, same as always. One stamp and I won't trouble you again.
  *EN adapted:* Kept Maestro (his tic) and DNI; un toque vencido → a tad expired; no lo jodo más → I won't trouble you again (polite, not crude).

2. **es:** Perdone, maestro, lo iba a renovar esta semana. Usted sabe que yo no le hago problema. El Turco manda recuerdos, nada más.  
   **en:** Sorry, maestro, I was going to renew it this week. You know I never give you trouble. El Turco sends his regards, that's all.
  *EN adapted:* Kept maestro and El Turco; manda recuerdos → sends his regards (mafioso-polite).

**Let through**

**es:** Gracias, maestro. En la esquina van a saber que en la boletería hay un tipo decente.  
   **en:** Thank you, maestro. On the corner they'll hear there's a decent bloke in the ticket booth.
  *EN adapted:* tipo decente → decent bloke; kept the corner motif from the existing Tano queue line.

**Denied**

**es:** No se preocupe, maestro. Yo paso mañana por la esquina y lo saludamos, eh.  
   **en:** Don't worry, maestro. I'll come by the corner tomorrow and we'll say hello, eh.
  *EN adapted:* Callbacks fan-lines queue shout about bouncing El Tano: he waits on the corner tomorrow. Polite, ominous, no gore.

### Chueco

- **id:** `chueco`
- **Flaw:** `no-ticket` — Missing ticket / Falta la entrada
- **Traits:** No ticket; tries to slip past while you talk. / No trae entrada y se quiere escurrir mientras vos hablás.
- **Tell (Artist):** Faded black cap pulled low over the right ear; body already half-turned, weight on the far foot, as if he's slipping past while he talks.
- **Tell (es, for reference):** Gorra negra destañada tirada sobre la oreja derecha; el cuerpo ya medio dado vuelta, el peso en el pie de afuera, como si se estuviera escabullendo mientras habla.

**Window lines**

1. **es:** Yo ya pasé, flaco, no me hagas dar toda la vuelta. La entrada se me quedó, pero El Turco te habló de mí, ¿o no?  
   **en:** I'm already through, pal, don't make me walk the long way round. I left the ticket behind, but El Turco told you about me, didn't he?
  *EN adapted:* flaco → pal; no me hagas dar toda la vuelta → don't make me walk the long way round; se me quedó → I left it behind.

2. **es:** Mirá, yo charlo y vos sellás, ¿dale? Si me quedo acá mucho, se arma fila y después te putean a vos, no a mí.  
   **en:** Look, I talk, you stamp, yeah? If I stand here much longer the line backs up, and then they curse you out, not me.
  *EN adapted:* ¿dale? → yeah?; se arma fila → the line backs up; te putean → they curse you out (rude, not a slur).

**Let through**

**es:** Ahí está, ni se notó. Yo ya estaba adentro, vos solo acompañaste, je.  
   **en:** There we go, nobody even noticed. I was already in; you just walked me through, heh.
  *EN adapted:* ni se notó → nobody even noticed; acompañaste → walked me through.

**Denied**

**es:** ¿En serio me vas a dejar afuera sin entrada? Bueno, che, avisale al Turco que el de la boletería se hizo el vivo.  
   **en:** You're seriously leaving me outside with no ticket? Fine, pal — tell El Turco the ticket booth guy thought he was clever.
  *EN adapted:* che → pal; se hizo el vivo → thought he was clever (not 'made himself alive').

### La Pulga

- **id:** `la-pulga`
- **Flaw:** `ticket-crest` — Forged ticket crest / Escudo trucho en la entrada
- **Traits:** Forged crest on the ticket; cracks jokes to cover it. / La entrada tiene el escudo trucho y tira chistes para disimular.
- **Tell (Artist):** Small, wiry frame, a tiny flea tattoo just above the left collar, and a grin that arrives before he does.
- **Tell (es, for reference):** Cuerpo chico y fibroso, un tatuaje mínimo de pulga justo arriba del cuello izquierdo, y una sonrisa que llega antes que él.

**Window lines**

1. **es:** El escudo quedó medio raro, ¿no? Lo imprimió un primo. El chiste es que entre igual, jajaja. Soy La Pulga, no me hagas quedar mal.  
   **en:** The crest came out a bit funny, didn't it? A cousin printed it. The joke is I get in anyway, haha. I'm La Pulga — don't leave me hanging.
  *EN adapted:* medio raro → a bit funny; no me hagas quedar mal → don't leave me hanging (not 'don't make me look bad' word-for-word).

2. **es:** Si este escudo es trucho, yo soy el Papa de Roma. Dale, Pulga entra y sale, no se nota, y encima te dejo un chiste para el camino.  
   **en:** If this crest is forged, I'm the Pope of Rome. C'mon, Pulga in, Pulga out, nobody clocks it — and I'll even leave you a joke for the road.
  *EN adapted:* trucho → forged; no se nota → nobody clocks it; chiste para el camino → a joke for the road.

**Let through**

**es:** ¡Bien ahí, crack! En la popular voy a decir que el de la boletería tiene sentido del humor, no como los de la cana.  
   **en:** Nice one, legend! I'll tell the terrace the ticket booth guy's got a sense of humour — unlike the cops.
  *EN adapted:* crack → legend; la popular → the terrace; cana → cops.

**Denied**

**es:** Ah, no te gustó el chiste. Bueno, che, avisale al Turco que hoy el de la boletería se levantó amargo.  
   **en:** Ah, you didn't like the joke. Fine, pal — tell El Turco the ticket booth guy woke up amargo today.
  *EN adapted:* Kept amargo as a personality jab and a flavor word already used in the game (not Independiente, just joyless).

### Gordo Mario

- **id:** `gordo-mario`
- **Flaw:** `name` — Names did not match / Los nombres no coinciden
- **Traits:** Wrong name; also offers a bribe that stacks with the capo's favor (taking it counts as LET THROUGH plus BRIBE_PAY). / El nombre no es el suyo, y además ofrece coima. Tomarla cuenta como LET THROUGH más BRIBE_PAY.
- **Tell (Artist):** Stretched, stained club jersey, a toothpick in the corner of his mouth, and a fat envelope already sliding onto the desk.
- **Tell (es, for reference):** Camiseta del club estirada y manchada, un palito en la comisura, y un sobre gordo que ya se está deslizando al mostrador.

**Window lines**

1. **es:** El nombre no es el mío, es del cuñado, pero la plata sí es mía, ¿entendés? Soy Gordo Mario, El Turco te mandó a decir. Tomá, y sellá.  
   **en:** The name isn't mine, it's the brother-in-law's, but the money is, you get me? I'm Gordo Mario. El Turco sent word. Here — and stamp it.
  *EN adapted:* cuñado → brother-in-law; ¿entendés? → you get me?; te mandó a decir → sent word; Tomá, y sellá → Here — and stamp it.

2. **es:** El documento dice otra cosa, ya lo sé, no me hagas leer. Este sobre dice «Gordo Mario pasa». Queda entre nosotros, y El Turco se alegra dos veces.  
   **en:** The papers say somebody else, I know, don't make me read them. This envelope says “Gordo Mario goes in.” It stays between us, and El Turco's pleased twice.
  *EN adapted:* se alegra dos veces → pleased twice (favor + bribe stacking, without naming the mechanic).

**Let through**

**es:** Así se hace, hermano. No es mucho, pero es honesto... bueno, no es honesto, pero entra el Gordo.  
   **en:** That's how it's done, brother. It's not much, but it's honest... alright, it's not honest, but the Gordo gets in.
  *EN adapted:* Callbacks the approved fan-lines bribe pearl: 'No es mucho, pero es honesto... bueno, no es honesto, pero es plata.'

**Denied**

**es:** ¿Ni el sobre ni el favor? Che, qué ortiva. El Turco no pide dos veces, te lo dejo dicho.  
   **en:** Not the envelope, not the favor? Pal, what a killjoy. El Turco doesn't ask twice — I'm telling you now.
  *EN adapted:* ortiva → killjoy (same mapping as fan-lines); te lo dejo dicho → I'm telling you now.

## 5. Capo night notes, by Respeto band

The nightly note tone hints at the hidden Respeto meter. High is thanks (`>=7`), mid is neutral (`4–6`), low is a threat (`<=3`). Two variants each. Never show the number.

### High — thanks (Respeto >= 7)

1. **es:** Bien, pibe. Hoy se portaron los de la boletería. Hay choripán de este lado, si querés, y la tribuna tiene memoria buena también, no solo mala.  
   **en:** Good work, kid. The ticket booth did right by us today. There's choripán on this side if you want it, and the terrace has a good memory too, not only a bad one.
  *EN adapted:* pibe → kid; se portaron → did right by us; kept choripán; tribuna → terrace; generosity with a hint of menace.

2. **es:** Te lo agradezco. Los muchachos entraron y nadie se hizo el vivo. Seguí así y vas a tener amigos en la popular, que no es poca cosa.  
   **en:** I'm grateful. The muchachos got in and nobody got cute about it. Keep it up and you'll have friends on the terrace, which is no small thing.
  *EN adapted:* se hizo el vivo → nobody got cute about it; la popular → the terrace; no es poca cosa → no small thing.

### Mid — neutral (Respeto 4–6)

1. **es:** Hoy se empató. Unos sí, unos no. Yo no estoy enojado, pero tampoco te voy a mandar saludos a la familia. Mañana es otro partido.  
   **en:** Today was a draw. Some yes, some no. I'm not angry, but I'm not sending my regards to the family either. Tomorrow's another match.
  *EN adapted:* se empató → was a draw (football idiom kept); mandar saludos a la familia left slightly cold on purpose.

2. **es:** Regular, che. Ni te luciste ni me cagaste el día. La cuenta sigue abierta, nada más. Dormí tranquilo... por ahora.  
   **en:** Middling, pal. You didn't shine and you didn't ruin my day. The tab's still open, that's all. Sleep easy... for now.
  *EN adapted:* Regular → Middling; che → pal; me cagaste el día → ruin my day; la cuenta sigue abierta → the tab's still open.

### Low — threat (Respeto <= 3)

1. **es:** Hoy te hiciste el vivo en la boletería. Yo no grito, no hace falta. Fijate bien dónde dejás el abrigo mañana, y andá mirando el camino a tu casa, nada más.  
   **en:** Today the ticket booth thought it was clever. I don't raise my voice, I don't need to. Be careful where you leave your coat tomorrow, and maybe watch the road home. That's all.
  *EN adapted:* te hiciste el vivo → thought it was clever; implied threat (coat / road home) pointing at later cards like Vidrio roto, never graphic.

2. **es:** Los muchachos se quedaron afuera y yo me enteré. No voy a ser grosero en un papelito. Solo te digo que la esquina es de nosotros, y la memoria también.  
   **en:** The muchachos were left outside, and I heard. I won't be rude on a scrap of paper. I'll just say the corner is ours. So is the memory.
  *EN adapted:* papelito → scrap of paper; la esquina es de nosotros continues the Tano/corner motif; threat implied.

## 6. Consequence cards

One flavor line each, for the night ledger (the result is delayed: 50% the next night, 50% the night after). Ids match the design exactly.

### Barra retaliation (Respeto <= 3)

**`Amenaza`** — A warning / Amenaza

**es:** En el vidrio de la boletería alguien escribió, con el dedo: «El Turco manda recuerdos.» No rompieron nada. Todavía.  
   **en:** On the ticket booth glass, someone wrote with a finger: “El Turco sends his regards.” They didn't break anything. Yet.
  *EN adapted:* manda recuerdos → sends his regards; Todavía. → Yet. (dread, no damage yet).

**`Vidrio roto`** — Broken glass / Vidrio roto

**es:** Amaneció la ventanilla hecha pelota. Un ladrillo, un papelito: «Los favores se pagan.» La reparación te sale del bolsillo.  
   **en:** The window was smashed in overnight. A brick, a scrap of paper: “Favors come due.” The repair comes out of your pocket.
  *EN adapted:* hecha pelota → smashed in overnight; Los favores se pagan → Favors come due (not 'favors are paid').

**`Impuesto barra`** — Barra dues / Impuesto barra

**es:** Pasó un pibe de la barra a «recolectar la cuota». Dos noches, dijo. «Para los gastos de la popular, che. Todos colaboran.»  
   **en:** A kid from the barra stopped by to “collect the dues.” Two nights, he said. “For the terrace expenses, pal. Everybody chips in.”
  *EN adapted:* Kept barra; cuota → dues; la popular → the terrace; Todos colaboran → Everybody chips in.

**`Fila caliente`** — A hot line / Fila caliente

**es:** La fila de mañana viene caliente: más gente, más chamuyo, y por lo menos un vivo con la entrada trucha. La tribuna está de mal humor.  
   **en:** Tomorrow's line is going to be spicy: more people, more stories, and at least one smartass with a forged ticket. The terrace is in a mood.
  *EN adapted:* caliente → spicy; chamuyo → stories; un vivo → a smartass; entrada trucha → forged ticket; de mal humor → in a mood.

**`Infiltrado`** — A plant / Infiltrado

**es:** Mañana se te cuela un visitante con los papeles casi perfectos. Si lo sellás, la cana te hace el acta ahí nomás. Alguien te lo mandó de recuerdo.  
   **en:** Tomorrow a visitor's going to slip in with papers that are almost perfect. If you stamp him through, the cops write you up on the spot. Somebody sent him as a reminder.
  *EN adapted:* se te cuela → slip in; cana → cops; te hace el acta → write you up; de recuerdo → as a reminder.

### Barra favor (Respeto >= 7)

**`Soplo`** — A tip-off / Soplo

**es:** Un muchacho te tira un soplo al oído: «El de la campera roja trae la entrada trucha.» Y se pierde en la fila, como si nada.  
   **en:** One of the muchachos whispers in your ear: “The one in the red jacket's got a forged ticket.” Then he melts back into the line, like nothing happened.
  *EN adapted:* te tira un soplo → whispers / tip-off (title: A tip-off); se pierde en la fila → melts back into the line.

**`Proteccion`** — Cover / Protección

**es:** Te llega un papelito doblado: «Si la cana se te acerca, mencioná que sos amigo de la casa. Esta va por nosotros.»  
   **en:** A folded scrap arrives: “If the cops come near you, mention you're a friend of the house. This one's on us.”
  *EN adapted:* amigo de la casa → a friend of the house; Esta va por nosotros → This one's on us.

**`Sobre`** — An envelope / Sobre

**es:** Debajo de la persiana, un sobre sin nombre. Adentro, diez monedas y una servilleta: «Choripán para la familia. El Turco.»  
   **en:** Under the shutter, an envelope with no name. Inside, ten coins and a napkin: “Choripán for the family. El Turco.”
  *EN adapted:* Kept choripán and El Turco; persiana → shutter.

**`Olla popular`** — Olla popular / Olla popular

**es:** En la puerta de tu casa dejaron una olla tapada, todavía caliente. Un recado: «Que coma la familia. La popular no olvida a los piolas.»  
   **en:** They left an olla popular at your door, still warm. A note: “Let the family eat. The terrace doesn't forget the ones who play along.”
  *EN adapted:* Kept olla popular as flavor (community pot); piolas → the ones who play along; la popular → the terrace.

### Club / police (Confianza <= 3)

**`Multa`** — A fine / Multa

**es:** Acta del club: «Irregularidades en el control de accesos.» Diez monedas menos, y una firma que no te mira a los ojos.  
   **en:** A club fine: “Irregularities in access control.” Ten coins lighter, and a signature that won't meet your eye.
  *EN adapted:* Acta del club → A club fine (the money hit, distinct from a gate citation); no te mira a los ojos → won't meet your eye.

**`Inspeccion`** — Inspection / Inspección

**es:** Aviso interno: mañana hay inspección. Un supervisor en la ventanilla, sin advertencias. Cada error es acta, y si se te escapa un muchacho, te pescan más fácil.  
   **en:** Internal notice: inspection tomorrow. A supervisor at the window, no warnings. Every mistake is a citation, and if one of the muchachos slips through, they'll catch you easier.
  *EN adapted:* acta → citation (game term); te pescan → they'll catch you.

**`Sin paga`** — No pay / Sin paga

**es:** El club te descuenta el inicio del turno: «Los primeros cinco ingresos no se pagan, a cuenta de observaciones.» Bienvenido al laburo de verdad.  
   **en:** The club docks the start of your shift: “The first five admissions will not be paid, pending observations.” Welcome to the real job.
  *EN adapted:* te descuenta → docks; laburo de verdad → the real job (not 'true work').

**`Expediente`** — A file / Expediente

**es:** Te abrieron un expediente. Un acta que no se borra, aunque mañana seas un santo. «Queda constancia», dice el sello, y duele más que la multa.  
   **en:** They opened a file on you. A citation that doesn't wipe, even if you play the saint tomorrow. “Let the record show,” the stamp says, and it stings worse than the fine.
  *EN adapted:* Queda constancia → Let the record show; no se borra → doesn't wipe; duele más → stings worse.

### Club favor (Confianza >= 7)

**`Bono del club`** — Club bonus / Bono del club

**es:** Bono del club: «Por cumplimiento en boletería.» Ocho monedas y una palmada en el hombro que, por una vez, no es una amenaza.  
   **en:** Club bonus: “For diligence at the ticket booth.” Eight coins and a pat on the shoulder that, for once, isn't a threat.
  *EN adapted:* cumplimiento → diligence; palmada en el hombro → pat on the shoulder.

**`Vista gorda`** — Looking the other way / Vista gorda

**es:** El supervisor te guiña un ojo: «Mañana te dejo una advertencia de más. Hacé como que no sabés de dónde sale. Vista gorda, le dicen.»  
   **en:** The supervisor winks: “Tomorrow I'll give you one extra warning. Act like you don't know where it came from. Looking the other way, they call it.”
  *EN adapted:* Vista gorda → Looking the other way (idiom, not 'fat sight'); Hacé como que no sabés → Act like you don't know.

**`Inspector amigo`** — A friendly inspector / Inspector amigo

**es:** Un inspector conocido te saca un papel del montón y lo hace desaparecer. «Dejá de deberle a la cana, che. Esta vez va por la amistad.»  
   **en:** An inspector you know pulls a paper from the pile and makes it vanish. “Stop owing the cops, pal. This time it's for friendship.”
  *EN adapted:* conocido → you know (not 'known inspector'); cana → cops; va por la amistad → it's for friendship.

## 7. Police / supervisor

### Caught at the window

Fired when a muchacho is let through and the “caught” roll hits. Citation right away, no warning.

1. **es:** ¿Este es el muchacho que «se te pasó»? No hay advertencia. Acta ahora, y decile a tu amigo de la tribuna que la cana también tiene memoria.  
   **en:** Is this the muchacho who “slipped past you”? No warning. Citation, now — and tell your friend on the terrace the cops have a memory too.
  *EN adapted:* se te pasó → slipped past you; acta → citation; tribuna → terrace; cana → cops.

2. **es:** Lo vimos, el de la boletería. Papeles en regla, no. Favor de la barra, sí. Firmá acá, y no te hagas el boludo.  
   **en:** We saw that, ticket booth guy. Papers in order? No. A favor for the barra? Yes. Sign here, and don't play dumb.
  *EN adapted:* Kept barra; no te hagas el boludo → don't play dumb (not a literal 'don't make yourself a fool').

### Inspection-day greeting

Said when the shift starts under an `Inspeccion` consequence: a supervisor watches, no warnings, every error is a citation, caught chance +15%.

1. **es:** Inspección, no te asustes... o sí. Hoy estoy acá, no hay advertencias, y cada error es acta. Sonreí, que te queda lindo en la foto del expediente.  
   **en:** Inspection — don't be nervous... or do. I'm here today, no warnings, and every mistake is a citation. Smile, it looks nice in the file photo.
  *EN adapted:* no te asustes... o sí → don't be nervous... or do; acta → citation; expediente → file; darkly comic, not brutal.

## 8. Day 8 — El Turco at the window

The only time the player sees the capo in person. He asks for the three flare muchachos. Two lines, usable in sequence (greeting, then the ask) or as variants.

1. **es:** Buenas, soy El Turco, el de los papelitos. Hoy no mando a decir: vengo yo. Tengo tres muchachos con bengalas para la popular. Los vas a ver, el bulto se nota. Los sellás, entran, y este clásico queda lindo. ¿Estamos?  
   **en:** Evening. I'm El Turco, the one behind the notes. Today I didn't send word: I came myself. I've got three muchachos with flares for the terrace. You'll see them — the bulge is obvious. You stamp them, they go in, and this derby looks right. We clear?
  *EN adapted:* el de los papelitos → the one behind the notes; no mando a decir → didn't send word; bengalas → flares; la popular → the terrace; el bulto se nota → the bulge is obvious (visible flare flaw, not crude); clásico → derby; ¿Estamos? → We clear?

2. **es:** No te pedí un favor chico un día cualquiera, te lo pedí en el clásico. Tres bengalas, tres sellos, y después hablamos como la gente. Si me fallás hoy, no hace falta que te lo explique, che.  
   **en:** I didn't ask you a small favor on any old day. I asked you on derby day. Three flares, three stamps, and afterwards we talk like civilized people. If you let me down today, I don't need to spell it out, pal.
  *EN adapted:* hablamos como la gente → we talk like civilized people; no hace falta que te lo explique → I don't need to spell it out; che → pal; implied, not spelled out.

## 9. Epilogues

Short paragraphs, evaluated in this order after the day-8 derby: **Intocable** (both meters `>=6`), **Respetado en la tribuna** (Respeto `>=7`), **Hombre del club** (Confianza `>=7`), **Sin amigos** (both `<=3`, flavor, not a fail state), otherwise **Uno mas en la boleteria**.

### `Intocable` — Untouchable / Intocable

*Condition:* Both Respeto and Confianza >= 6

**es:** Terminó el clásico y, por una vez, nadie te busca. En la popular te dejan el choripán sin cobrar, y en el club te firman la planilla con una sonrisa rara, de las que no se ven en boletería. El Turco manda a decir que sos intocable, y el supervisor, que no es tonto, hace de cuenta que no escuchó. Te vas a tu casa por la calle de siempre, y la esquina, esta vez, te saluda.  
   **en:** The derby is over, and for once nobody is looking for you. On the terrace they leave you a choripán and won't take your money, and at the club they sign your sheet with a rare smile, the kind you don't see in the ticket booth. El Turco sends word that you're untouchable, and the supervisor, who isn't stupid, pretends he didn't hear. You walk home down the usual street, and this time the corner says hello.
  *EN adapted:* intocable → untouchable; kept choripán; manda a decir → sends word; la esquina te saluda flips the Tano/corner motif into a blessing.

### `Respetado en la tribuna` — Respected on the terrace / Respetado en la tribuna

*Condition:* Respeto >= 7 (and not both meters >= 6)

**es:** La tribuna se acordó de tu nombre. No es un aplauso: es un asiento en la popular, un apodo que ya te pusieron, y un «este es el de la boletería» dicho con respeto de verdad. El club te mira medio de reojo, como quien no termina de confiar, pero en la calle los muchachos te cuidan el camino. El Turco no te debe un favor: te considera de los suyos, que es otra cosa, y más jodida.  
   **en:** The terrace remembered your name. It isn't a round of applause: it's a seat on the terrace, a nickname they already gave you, and “that's the ticket booth guy” said with real respect. The club eyes you a little sideways, like they're not quite sure, but in the street the muchachos watch the road for you. El Turco doesn't owe you a favor: he counts you as one of his, which is something else, and a lot messier.
  *EN adapted:* tribuna / popular → terrace; de reojo → sideways; de los suyos → one of his; más jodida → a lot messier (not just 'more difficult').

### `Hombre del club` — A man of the club / Hombre del club

*Condition:* Confianza >= 7 (and not both meters >= 6, and not Respeto >= 7)

**es:** Te llamaron «hombre del club» en una nota que huele a oficina y café frío. Hay un bono, una palmada, y la promesa de que, si seguís así, capaz te saquen de la ventanilla. En la tribuna, El Turco no te puteó: peor, te hizo el silencio. Los muchachos pasan de largo y no te miran. Dormís más tranquilo con la cana, y un poco más solo cuando suena el bombo.  
   **en:** They called you “a man of the club” in a note that smells of office and cold coffee. There's a bonus, a pat on the back, and a hint that if you keep this up they might even take you off the window. On the terrace, El Turco didn't curse you out: worse, he gave you silence. The muchachos walk past and don't look at you. You sleep easier about the cops, and a little lonelier when the drum starts up.
  *EN adapted:* hombre del club → a man of the club (not 'club man' / 'company man', kept close to the title); no te puteó → didn't curse you out; te hizo el silencio → he gave you silence; bombo → drum; cana → cops.

### `Sin amigos` — No friends / Sin amigos

*Condition:* Both Respeto and Confianza <= 3 (flavor, not a fail state)

**es:** No es que te echen: es que no te espera nadie. El club te cargó el expediente y la barra te dejó de hablar, que a veces duele más que un ladrillo. El clásico se jugó igual, el choripán se vendió igual, y vos cerraste la boletería con las dos manos temblando un poco, de bronca y de frío. Sin amigos, sí. Mañana, si hay mañana, la fila sigue.  
   **en:** It's not that they fired you: it's that nobody's waiting. The club filled out a file on you, and the barra stopped talking to you, which sometimes stings more than a brick. The derby got played anyway, the choripán sold anyway, and you shut the ticket booth with both hands shaking a little, from anger and from cold. No friends, yeah. Tomorrow, if there's a tomorrow, the line is still there.
  *EN adapted:* No es que te echen underlines the design note (flavor, not a fail state); kept barra and choripán; duele más que un ladrillo callbacks Vidrio roto without gore; bronca → anger.

### `Uno mas en la boleteria` — One more in the booth / Uno más en la boletería

*Condition:* Otherwise (no other epilogue band hit)

**es:** Hiciste el laburo. Ni héroe ni botón, ni de la barra ni del escritorio. El Turco te mandó un recado tibio, el club te pagó lo justo, y en la popular alguien dijo «ese es el de la boletería» como se dice de cualquiera. Cerrás la ventanilla, te comprás un choripán con tu plata, y te vas a casa siendo uno más. A veces, eso también es un final decente.  
   **en:** You did the job. Not a hero, not a snitch, not the barra's, not the office's. El Turco sent you a lukewarm note, the club paid you exactly what you were owed, and on the terrace somebody said “that's the ticket booth guy” the way you'd say it about anybody. You shut the window, you buy a choripán with your own money, and you walk home as one more in the booth. Sometimes that's a decent ending too.
  *EN adapted:* laburo → the job; botón → snitch (same mapping as fan-lines); recado tibio → lukewarm note; kept barra and choripán; uno más → one more in the booth.

---

*If a line doesn't land, swap it. The English should keep the attitude even when the words change.*
