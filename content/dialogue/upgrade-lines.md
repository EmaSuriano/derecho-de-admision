# Upgrade lines — Derecho de Admisión

Shop text and dialogue for the **booth upgrades** (mejoras de la boletería). Voice: Argentine rioplatense with voseo and lunfardo, rude and funny. English is **localized**, not literal: the same attitude should land for a speaker who doesn't know lunfardo. Keep `mate`, `termo`, `yerba`, `Gauchito Gil`, `estampita`, `el León`, `el León Santafesino`, `Leo`, `Mattioli`, `DNI`, `muchachos`, and `boletería`.

The clerk is always **el de la boletería** / **the ticket booth guy**. Never *portero*, *goalkeeper*, or *porter*. Purchase barks are the booth guy talking to himself when he buys. Confession lines are a flawed normal fan who sees the photo of **Leo Mattioli** (el León Santafesino) and backs down at the window. Wink lines are a capo muchacho outing himself — never his flaw.

Nods to Mattioli's songs and persona (`No te creas tan importante`, `Me va a extrañar`, `La ola`, the mate, the stare) are affectionate. He is a beloved late cumbia singer; do not mock his death. No slurs, no homophobic, racist or xenophobic content, no graphic violence.

Machine-readable twin: `upgrade-lines.json`. Each line is `{es, en}`. To drop a list into `i18n.ts` `L`, build `[en[], es[]]` (English first, same length, same index). Shop item ids and confession `kind` values match `upgrades-design.md` and `game/fans.ts` `FLAWS` exactly.

Design source: `upgrades-design.md`. The shop opens on the ledger after rent and bills, nights 1–7 (no shop after day 8). Upgrades are permanent. Five purchases, 107 coins in total, so the player has to choose (and still compete with medicine).

## Unlock schedule

| night | id | Name (es / en) | cost |
|---|---|---|---|
| 1 | `termo-mate` | Termo y mate / Termo y mate | 12 |
| 2 | `foto-mattioli` | Foto de Leo Mattioli / Photo of Leo Mattioli | 20 |
| 3 | `termo-mate-ii` | Termo y mate II / Termo y mate II | 20 |
| 4 | `estampita-gauchito` | Estampita del Gauchito Gil / Gauchito Gil prayer card | 30 |
| 5 | `foto-autografiada` | Foto autografiada / Autographed photo | 25 |

`termo-mate-ii` requires `termo-mate`. `foto-autografiada` requires `foto-mattioli`.

## Counts

- 5 shop names + 5 one-line descriptions
- 10 purchase barks (2 per item)
- 1 Gauchito save flavor line + 1 short stamp for the greyed-out card
- 8 Mattioli confession lines (one per kind)
- 3 muchacho wink lines

---

## 1. Shop names and descriptions

### `termo-mate` — night 1, 12 coins — shift +10s

**es:** Termo y mate  
**en:** Termo y mate

**es:** El termo humeando en la ventanilla. Te regala +10 segundos por turno, antes de que arranque la avalancha.  
**en:** A thermos of mate — the hot yerba brew in a gourd — on the booth desk. Gives you +10 seconds per shift, before the rush hits.  
*EN adapted:* Kept termo and mate in the English name; the description lightly explains mate as the hot yerba brew in a gourd. avalancha → the rush (the design's rush length stays fixed; only the calm part gets longer).

### `termo-mate-ii` — night 3, 20 coins — another +10s (+20s total)

**es:** Termo y mate II  
**en:** Termo y mate II

**es:** Más yerba, termo más grande. Otros +10 segundos, +20 en total. El mate no se termina y vos tampoco.  
**en:** More yerba, a bigger thermos. Another +10 seconds, +20 in all. The mate doesn't run out, and neither do you.  
*EN adapted:* Kept yerba and mate; 'vos tampoco' → 'neither do you' (the booth guy lasting longer, not a literal 'you don't finish either').

### `estampita-gauchito` — night 4, 30 coins — one charge per night, cancels the worst rolled bad card

**es:** Estampita del Gauchito Gil  
**en:** Gauchito Gil prayer card

**es:** Una estampita del Gauchito. Una vez por noche te cancela la peor consecuencia que te toque. Él cubre, vos laburás.  
**en:** A prayer card of Gauchito Gil, the folk saint of the roadside. Once a night he cancels the worst consequence that lands. He covers you, you keep working.  
*EN adapted:* estampita → prayer card (the little holy card, not a postage 'stamp', which would clash with the game's sello). Gauchito Gil kept and lightly explained as the folk saint of the roadside. laburás → keep working.

Does not block a citation for getting caught at the window, player mistakes, or rent / the trip cuotas. Respeto and Confianza still move.

### `foto-mattioli` — night 2, 20 coins — 15% confession chance

**es:** Foto de Leo Mattioli  
**en:** Photo of Leo Mattioli

**es:** El León Santafesino, con el mate, mirando la fila. Un 15% de los vivos se arrepienten y te lo confiesan en la ventanilla.  
**en:** El León Santafesino — Leo Mattioli, the beloved cumbia singer — with his mate, watching the line. A 15% chance a sneak loses their nerve and confesses at the window.  
*EN adapted:* Kept El León Santafesino, Leo Mattioli, and mate; English adds a light gloss (beloved cumbia singer) so players who don't know him still feel the affection. vivos se arrepienten → a sneak loses their nerve (Ema's 'se arrepiente' mechanic, not a church 'repent'). ventanilla → window.

A confession highlights the flaw and pre-selects the DENY reason; the player still stamps. A confessed denial pays +3 instead of +5. A fan who confesses never offers a bribe. Muchachos never confess.

### `foto-autografiada` — night 5, 25 coins — 25% confession chance (Leo II)

**es:** Foto autografiada  
**en:** Autographed photo

**es:** La misma foto, firmada por el León. Los vivos se quebrantan más seguido: 25% de confesiones.  
**en:** The same photo, signed by the León himself. The sneaks fold more often: 25% chance of a confession.  
*EN adapted:* Kept León; se quebrantan → fold (lose their nerve, not 'break'); más seguido → more often.

Muchacho wink chance also rises from 20% to 35%.

---

## 2. Purchase barks

Two per item. Speaker: **el de la boletería** / **the ticket booth guy**, reacting as he buys.

### Termo y mate

1. **es:** Por fin un mate de verdad en la boletería. Que se vengan todos, ahora aguanto hasta el segundo tiempo.  
   **en:** At last, a proper mate in the ticket booth. Let the whole line come — I can last until the second half.  
  *EN adapted:* Kept mate; boletería → ticket booth; segundo tiempo → second half (football clock, not 'second time').

2. **es:** Doce mangos el termo, che. Si me lo afanan juro que cierro la ventanilla, la puta madre.  
   **en:** Twelve coins for a thermos, pal. If somebody nicks it I swear I'm shutting the window, for fuck's sake.  
  *EN adapted:* mangos → coins (game currency, not 'mangoes' or 'bucks'); che → pal; afanan → nicks; la puta madre → for fuck's sake (same mapping as fan-lines / capo-lines).

### Termo y mate II

1. **es:** Ahora sí, termo de litro. Me va a durar más que el aliento de esta fila.  
   **en:** That's more like it — a litre thermos. It'll outlast the breath on this line.  
  *EN adapted:* Ahora sí → That's more like it; el aliento de esta fila → the breath on this line (the close, shouting queue).

2. **es:** Veinte más. Inversión de crack, che: más mate, menos gritos, y yo llego a cobrar unos cuantos de más.  
   **en:** Another twenty. Smart money, pal: more mate, fewer shouts, and I get to stamp a few extra and actually get paid.  
  *EN adapted:* Inversión de crack → Smart money (Arg. 'crack' = a brilliant move; MUST NOT be literal 'crack', which reads as drugs in English). cobrar unos cuantos de más → stamp a few extra and actually get paid (the design's extra calm-shift fans / coins, without naming the mechanic).

### Estampita del Gauchito Gil

1. **es:** Gauchito, yo te prendo una velita si me cubrís el pellejo. Trato hecho, santo.  
   **en:** Gauchito, I'll light you a candle if you cover my hide. We've got a deal, saint.  
  *EN adapted:* Kept Gauchito; velita → a candle (the classic offering); me cubrís el pellejo → cover my hide; Trato hecho → We've got a deal.

2. **es:** Treinta mangos la estampita, pero si me salva el cuero una sola vez, ya está paga. Amén, che.  
   **en:** Thirty coins for a prayer card, but if it saves my skin even once, it's already paid for. Amen, pal.  
  *EN adapted:* mangos → coins; estampita → prayer card; me salva el cuero → saves my skin; ya está paga (agrees with estampita) → it's already paid for; che → pal.

### Foto de Leo Mattioli

1. **es:** El León en la mesa, hermano. A ver si estos vivos se dan cuenta de que acá se labura con dignidad.  
   **en:** The León on the desk, brother. Let's see if these sneaks remember that in this booth we work with a bit of dignity.  
  *EN adapted:* Kept León; vivos → sneaks; se labura → we work; 'en la boletería' folded into 'in this booth'.

2. **es:** Lo pongo mirando a la fila. El que se quiere colar, que le vaya a explicar al Santafesino, no a mí.  
   **en:** I'm pointing him at the line. Anybody trying to sneak in can explain it to the guy from Santa Fe, not to me.  
  *EN adapted:* colar → sneak in; al Santafesino → the guy from Santa Fe (unfolds the nickname once, without a lecture).

### Foto autografiada

1. **es:** Firmada, papá. Esto no se toca ni con el sello. El León me cuida la ventanilla.  
   **en:** Signed, and all. Nobody touches this, not even with the stamp. The León's looking after my window.  
  *EN adapted:* papá as interjection → and all (not 'dad'); no se toca ni con el sello → not even with the stamp (booth flavor); me cuida la ventanilla → looking after my window.

2. **es:** Autografiada y todo, che. Si con el León firmando no se arrepienten, son de piedra.  
   **en:** Autographed and everything, pal. If they don't back down with the León's name on it, they're made of stone.  
  *EN adapted:* y todo → and everything; se arrepienten → back down (the mechanic); son de piedra → made of stone; che → pal.

---

## 3. Gauchito save line

Fires when the estampita auto-cancels the worst bad consequence card of the night roll (priority: Expediente > Inspeccion > Infiltrado > Vidrio roto > Multa > Sin paga > Impuesto barra > Fila caliente > Amenaza). Does not fire for a citation caught at the window, player mistakes, or rent / the trip cuotas. Respeto and Confianza still move; only the card's effect is cancelled.

`upgrades-design.md` greys the card with *«El Gauchito te cuido»*. That is ungrammatical 1st person. These lines use the natural past **El Gauchito te cuidó**.

**Stamp** (overlay on the greyed card)

**es:** El Gauchito te cuidó  
**en:** Gauchito Gil looked after you  
*EN adapted:* Corrected 'te cuido' (1st person) to 'te cuidó' (he looked after you), which is what people say after a close call. English lightly keeps the name and uses 'looked after you' instead of a churchy 'protected thee'.

**Flavor** (ledger)

**es:** El Gauchito te cuidó, che. Esta noche esa carta no te toca. Prendéle una velita y no seas ingrato.  
**en:** Gauchito Gil looked after you, pal — the folk saint of the road. That card doesn't land tonight. Light him a candle, and don't be ungrateful.  
*EN adapted:* Kept Gauchito and added a short gloss (folk saint of the road) so English players get who just saved them. esa carta no te toca → that card doesn't land tonight (the cancelled consequence); velita → a candle; no seas ingrato → don't be ungrateful; che → pal.

---

## 4. Mattioli confession lines

A flawed **normal** fan (not a muchacho, not an infiltrado, not a day-8 flare muchacho) sees the photo, backs down, and confesses at the window. A cumbia sting plays, the flaw is highlighted, and the DENY reason is pre-selected; the player still stamps. Eight lines, one per kind, covering the flaws Ema and the designer called out.

### `expired-id` — DNI vencido / Expired ID card

**es:** Para, para... con el León mirándome no puedo, jefe. El DNI está vencido. Rebotame y listo, no le falto el respeto al Santafesino.  
**en:** Hang on, hang on... I can't do it with the León watching me, boss. The DNI's expired. Bounce me and we're done — I won't disrespect the guy from Santa Fe.  
*EN adapted:* Kept DNI, León; al Santafesino → the guy from Santa Fe (nickname unfolded once). Rebotame → Bounce me (stadium refusal slang, same as capo-lines). no le falto el respeto → I won't disrespect (affection for Leo, not piety).

### `name` — Los nombres no coinciden / Names did not match

**es:** Che, no me creo tan importante. El nombre no es el mío, es del hermano. El León me está mirando y se me fueron las ganas de chamuyar.  
**en:** Pal, I don't think I'm that important. The name isn't mine, it's my brother's. The León's looking at me and I lost all taste for the story.  
*EN adapted:* 'no me creo tan importante' is an affectionate nod to Mattioli's song *No Te Creas Tan Importante*, not a lyric quote. chamuyar → the story (the excuse, not 'chat'); che → pal; kept León.

### `ticket-crest` — Escudo trucho en la entrada / Forged ticket crest

**es:** Ya fue, el escudo está trucho. Lo saqué en un kiosco. Con el León en la mesa no puedo hacer pasar un papelito de mentira, hermano.  
**en:** Alright, I'm done — the crest is fake. I got it at a kiosk. With the León on the desk I can't slide a phony little ticket past you, brother.  
*EN adapted:* Ya fue → Alright, I'm done (backing down, not 'it already went'); trucho → fake; papelito de mentira → phony little ticket; hacer pasar → slide past you; kept León.

### `no-ticket` — Faltaba un papel obligatorio / Missing a required paper

**es:** Me arrepiento, jefe. No tengo entrada. Vi al León con el mate y se me hizo un nudo... sellame el no y no jodo más.  
**en:** I changed my mind, boss. I haven't got a ticket. I saw the León with his mate and it tied a knot in me... stamp the no, and I won't trouble you again.  
*EN adapted:* Me arrepiento → I changed my mind (Ema's verb, not a church 'I repent'). Kept mate (the drink in the photo). se me hizo un nudo → tied a knot in me. sellame el no → stamp the no (the DENY reason is pre-selected; the player still stamps). no jodo más → I won't trouble you again (same mapping as El Tano).

### `ticket-date` — Entrada de otro partido / Ticket not for today

**es:** Te lo confieso: la entrada es de otro partido. Bueno, la tribuna me va a extrañar, pero el León no cantaba para los vivos. Hoy me toca irme.  
**en:** I'll come clean: the ticket's for another match. Well, the terrace will miss me, but the León didn't sing for sneaks. Today's my day to walk.  
*EN adapted:* 'la tribuna me va a extrañar' is an affectionate nod to the song *Me Va a Extrañar*, spoken as the fan leaving the ground — never as a death joke. tribuna → terrace; vivos → sneaks; Hoy me toca irme → Today's my day to walk.

### `photo` — La foto no coincide / Photo did not match

**es:** Esa foto no soy yo, se la pedí al primo. Pero mirá al León... él no se escondía atrás de nadie. ¿Yo qué me creo, che?  
**en:** That photo isn't me — I borrowed it from my cousin. But look at the León... he never hid behind anybody. Who do I think I am, pal?  
*EN adapted:* él no se escondía atrás de nadie is about Leo's upfront lion persona, not his death. ¿Yo qué me creo? carries the same humility as the 'No te creas tan importante' nod. se la pedí al primo → I borrowed it from my cousin; che → pal.

### `member-old` — Carnet de socio inválido (cuota vencida) / Membership not valid (renewal passed)

**es:** La cuota del carnet está vencida, no te miento más. El León me clava esos ojitos y me da vergüenza, la puta madre.  
**en:** The membership dues lapsed, I won't lie to you any more. The León's giving me those eyes and I'm ashamed, for fuck's sake.  
*EN adapted:* cuota del carnet → membership dues (the renewal date has passed, kind `member-old`). me clava esos ojitos → giving me those eyes (the stare from the photo, with the mate). la puta madre → for fuck's sake.

### `no-vax` — Vacunación no válida (falta el carnet) / Vaccination not valid (missing card)

**es:** El carnet de vacunación no lo traje, jefe. Lo juro por el León: se me quedó en casa. Hoy no entro, qué le vamos a hacer.  
**en:** I didn't bring the vaccination card, boss. I swear it on the León: I left it at home. I'm not going in today — what can you do.  
*EN adapted:* Lo juro por el León → I swear it on the León (affectionate oath, not a death omen). se me quedó en casa → I left it at home; qué le vamos a hacer → what can you do (a shrug, not a plea to be let in).

---

## 5. Muchacho wink lines

With the photo up, a capo muchacho has a 20% chance (tier II: 35%) to wink at the photo. That outs him as a muchacho, but **not** his flaw. The let-through / deny choice and the meters stay the same. Three pool lines. Infiltrados and the day-8 flare muchachos are immune and have no lines here.

1. **es:** Le hice la ola al León, ¿viste? Un guiñito y ya está. Él sabe de qué palo soy; el papel, miralo vos.  
   **en:** I gave the León a little wave — you see? One wink and that's enough. He knows what side I'm on; the papers, you can look for yourself.  
  *EN adapted:* 'Le hice la ola' is an affectionate nod to the song *La Ola* and also a wave/wink at the photo. de qué palo soy → what side I'm on (affiliation with the barra, not the specific flaw). el papel, miralo vos → the papers, you can look for yourself (the tell is 'this is a muchacho'; the flaw stays hidden).

2. **es:** El Leo sabe, jefe. Yo también. Un guiño y no me preguntes más: soy de los muchachos, el resto es cuento.  
   **en:** Leo knows, boss. So do I. One wink and don't ask me more: I'm one of the muchachos. The rest is noise.  
  *EN adapted:* Kept the design's 'El Leo sabe' almost intact, and kept muchachos. el resto es cuento → the rest is noise (not 'the rest is a story', which could sound like a bluff about the papers).

3. **es:** Mirá qué lindo el Santafesino, che. Le guiñé porque somos de la misma vereda. Vos fijate los papeles, si querés; yo ya saludé.  
   **en:** Look how lovely the Santafesino is, pal. I winked because we're on the same side of the street. Check the papers if you want; I've already said hello.  
  *EN adapted:* de la misma vereda → on the same side of the street (barra affiliation, not the flaw). yo ya saludé → I've already said hello (the wink was the greeting). Affectionate toward Leo, not oily. che → pal.


## 6. Shop detail panel (what each upgrade does)

Each shop item has `detail` {es,en} with the exact effect, limits, requirement, cost and unlock night, shown when the player taps the item's info button. `shop_ui` has the button and state labels.

### `termo-mate`

**es:** Qué hace: +10 segundos en cada turno, en la parte tranquila antes de la avalancha. La avalancha dura lo mismo.  
Cuesta 12 · Desde la noche 1 · Es para siempre.

**en:** What it does: +10 seconds every shift, in the calm part before the rush. The rush itself stays the same length.  
Costs 12 · From night 1 · Permanent.

### `termo-mate-ii`

**es:** Qué hace: otros +10 segundos por turno (+20 en total con el primero). La avalancha dura lo mismo.  
Necesitás: Termo y mate.  
Cuesta 20 · Desde la noche 3 · Es para siempre.

**en:** What it does: another +10 seconds per shift (+20 total with the first one). The rush stays the same length.  
Requires: Termo y mate.  
Costs 20 · From night 3 · Permanent.

### `estampita-gauchito`

**es:** Qué hace: una vez por noche anula la peor consecuencia mala que te toque (amenaza, multa, vidrio roto...).  
No te salva de: que te agarren en la ventanilla, tus propios errores, ni el alquiler ni las cuotas del viaje. El respeto y la confianza se mueven igual.  
Cuesta 30 · Desde la noche 4 · Es para siempre.

**en:** What it does: once per night, it cancels the worst bad consequence you draw (threat, fine, smashed window...).  
Doesn't cover: getting caught at the window, your own mistakes, or rent and the trip cuotas. Respect and trust still move.  
Costs 30 · From night 4 · Permanent.

### `foto-mattioli`

**es:** Qué hace: 15% de chance de que un hincha con algo trucho se arrepienta y te lo confiese. Te marca el error y la razón, pero el sello lo ponés vos. Ese rechazo paga +3 en vez de +5, y el que confiesa no te ofrece coima.  
Los muchachos del capo no confiesan, pero a veces (20%) le guiñan al León y quedan regalados. Los infiltrados y los de las bengalas ni lo miran.  
Cuesta 20 · Desde la noche 2 · Es para siempre.

**en:** What it does: 15% chance a fan with something fishy changes his mind and confesses. It flags the flaw and picks the reason, but you still stamp. That denial pays +3 instead of +5, and a confessing fan never offers a bribe.  
The capo's muchachos never confess, but sometimes (20%) they wink at the León and give themselves away. Infiltrators and the flare crew ignore him.  
Costs 20 · From night 2 · Permanent.

### `foto-autografiada`

**es:** Qué hace: sube la chance de confesión al 25%, y la del guiño de los muchachos al 35%.  
Necesitás: Foto de Leo Mattioli.  
Cuesta 25 · Desde la noche 5 · Es para siempre.

**en:** What it does: raises the confession chance to 25%, and the muchachos' wink chance to 35%.  
Requires: Photo of Leo Mattioli.  
Costs 25 · From night 5 · Permanent.

### `shop_ui`

- `info_button`: ¿Qué hace? / What does it do?
- `locked`: Se desbloquea la noche {night} / Unlocks on night {night}
- `needs`: Primero comprá: {item} / Buy this first: {item}
- `owned`: Ya lo tenés / Owned
- `cant_afford`: No te alcanza, rata / Can't afford it, cheapskate
