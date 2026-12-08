/*
 * De drie nieuwste spellen, van begin tot eind doorgespeeld.
 *
 * Dit test de spellogica, niet het scherm: er gaan acties in zoals een telefoon
 * ze zou sturen, en er komt uit wie wat moest drinken. Juist de controles op
 * wat een telefoon instuurt zijn het nakijken waard, want die zijn de enige
 * rem op een aangepaste app.
 */
const { laad } = require('./bundel.cjs')
const { start } = require('./tafel.cjs')
const { eis, gelijk, uitslag } = require('./keur.cjs')

/* ─── Blind Bieden ───────────────────────────── */

const { bieden, potMaxVoor } = laad('games/bieden/index.tsx')

{
  // De bovengrens loopt van 10 in de eerste ronde naar 20 in de laatste.
  gelijk('bieden: eerste ronde tot 10', potMaxVoor(1), 10)
  gelijk('bieden: zesde ronde tot 20', potMaxVoor(6), 20)
  for (let r = 1; r <= 6; r++) {
    gelijk(`bieden: ronde ${r} gaat met twee omhoog`, potMaxVoor(r), 10 + 2 * (r - 1))
  }
}

{
  const t = start(bieden, 3)
  gelijk('bieden: begint met bieden', t.state.fase, 'bieden')
  gelijk('bieden: de pot is nog dicht', t.state.pot, null)
  gelijk('bieden: maar de bovengrens staat er wel', t.state.potMax, 10)
  eis(
    'bieden: de echte pot ligt binnen de grenzen',
    t.state._geheim.pot >= 5 && t.state._geheim.pot <= 10,
    `${t.state._geheim.pot}`,
  )

  // Een bod boven de bovengrens hoort geweigerd te worden.
  t.stuur('A', 'bied', { bod: 11 })
  gelijk('bieden: bod boven de bovengrens wordt geweigerd', t.state.geboden, [])
  t.stuur('A', 'bied', { bod: -1 })
  gelijk('bieden: negatief bod wordt geweigerd', t.state.geboden, [])
  t.stuur('A', 'bied', { bod: 1.5 })
  gelijk('bieden: half bod wordt geweigerd', t.state.geboden, [])

  t.stuur('A', 'bied', { bod: 8 })
  gelijk('bieden: bod is geheim tot het eind', t.state.biedingen, {})
  gelijk('bieden: en de pot ook', t.state.pot, null)
  t.stuur('A', 'bied', { bod: 10 })
  gelijk('bieden: twee keer bieden kan niet', t.state.geboden, ['A'])

  t.stuur('B', 'bied', { bod: 1 })
  t.stuur('C', 'bied', { bod: 0 })

  const pot = t.state._geheim.pot
  gelijk('bieden: hoogste bod wint', t.state.winnaar, 'A')
  gelijk('bieden: de pot gaat pas nu open', t.state.pot, pot)
  gelijk('bieden: de winnaar drinkt zijn bod', t.boek.gedronken, { A: 8 })
  gelijk('bieden: daarna verdelen', t.state.fase, 'verdelen')

  // Alleen de winnaar verdeelt, en de som moet precies de pot zijn.
  t.stuur('B', 'verdeel', { verdeling: { A: pot } })
  gelijk('bieden: een ander mag niet verdelen', t.state.fase, 'verdelen')
  t.stuur('A', 'verdeel', { verdeling: { B: pot - 1 } })
  gelijk('bieden: te weinig verdelen wordt geweigerd', t.state.fase, 'verdelen')
  t.stuur('A', 'verdeel', { verdeling: { B: pot + 1 } })
  gelijk('bieden: te veel verdelen wordt geweigerd', t.state.fase, 'verdelen')
  t.stuur('A', 'verdeel', { verdeling: { A: pot } })
  gelijk('bieden: aan jezelf verdelen wordt geweigerd', t.state.fase, 'verdelen')

  t.stuur('A', 'verdeel', { verdeling: { B: pot - 1, C: 1 } })
  gelijk('bieden: de pot komt aan', t.boek.gedronken, { A: 8, B: pot - 1, C: 1 })
  gelijk('bieden: dan de uitslag', t.state.fase, 'uitslag')
}

{
  // Gelijkspel: alleen de top biedt opnieuw, en moet hoger.
  const t = start(bieden, 3)
  t.stuur('A', 'bied', { bod: 2 })
  t.stuur('B', 'bied', { bod: 2 })
  t.stuur('C', 'bied', { bod: 1 })

  gelijk('bieden: gelijkspel levert nog geen winnaar', t.state.winnaar, null)
  gelijk('bieden: de pot blijft dicht', t.state.pot, null)
  gelijk('bieden: er wordt doorgeboden', t.state.doorgeboden, 1)
  gelijk('bieden: de melding staat op 2', t.state.gelijkOp, 2)
  gelijk('bieden: alleen de top biedt opnieuw', t.state.bieders.sort(), ['A', 'B'])
  gelijk('bieden: en moet hoger dan 2', t.state.minBod, 3)
  gelijk('bieden: niemand drinkt van een gelijkspel', t.boek.gedronken, {})
  gelijk('bieden: de biedronde begint leeg', t.state.geboden, [])

  // Wie uit de race is mag niet meer meebieden.
  t.stuur('C', 'bied', { bod: 9 })
  gelijk('bieden: C is uit de race', t.state.geboden, [])
  // En onder het nieuwe minimum mag ook niet.
  t.stuur('A', 'bied', { bod: 2 })
  gelijk('bieden: lager dan het minimum wordt geweigerd', t.state.geboden, [])

  t.stuur('A', 'bied', { bod: 5 })
  t.stuur('B', 'bied', { bod: 3 })

  gelijk('bieden: nu is er een winnaar', t.state.winnaar, 'A')
  gelijk('bieden: hij drinkt zijn laatste bod', t.boek.gedronken, { A: 5 })
  gelijk('bieden: de verliezer van het opbieden drinkt niets', t.boek.gedronken.B, undefined)
  gelijk('bieden: het eerste bod van C staat er nog', t.state.biedingen.C, 1)
  gelijk('bieden: daarna verdelen', t.state.fase, 'verdelen')
}

{
  // Drie keer gelijk achter elkaar hoort te blijven doorlopen.
  const t = start(bieden, 2)
  for (const bod of [1, 2, 3]) {
    t.stuur('A', 'bied', { bod })
    t.stuur('B', 'bied', { bod })
    gelijk(`bieden: gelijk op ${bod} geeft weer een biedronde`, t.state.gelijkOp, bod)
    gelijk(`bieden: minimum na ${bod}`, t.state.minBod, bod + 1)
  }
  gelijk('bieden: drie keer doorgeboden', t.state.doorgeboden, 3)
  t.stuur('A', 'bied', { bod: 5 })
  t.stuur('B', 'bied', { bod: 4 })
  gelijk('bieden: en dan toch een winnaar', t.state.winnaar, 'A')
  gelijk('bieden: alleen de winnaar dronk', t.boek.gedronken, { A: 5 })
}

{
  // Allemaal nul is ook gelijk: dan moet er toch geboden worden.
  const t = start(bieden, 2)
  t.stuur('A', 'bied', { bod: 0 })
  t.stuur('B', 'bied', { bod: 0 })
  gelijk('bieden: nul tegen nul is gelijkspel', t.state.gelijkOp, 0)
  gelijk('bieden: en dus minstens 1', t.state.minBod, 1)
  gelijk('bieden: nog niemand dronk', t.boek.gedronken, {})
}

{
  // Gelijk op de bovengrens: niemand kan hoger, de pot gaat weg.
  const t = start(bieden, 2)
  t.stuur('A', 'bied', { bod: 10 })
  t.stuur('B', 'bied', { bod: 10 })
  gelijk('bieden: op het maximum is er geen winnaar', t.state.winnaar, null)
  gelijk('bieden: beiden drinken het maximum', t.boek.gedronken, { A: 10, B: 10 })
  gelijk('bieden: en liepen vast', t.state.vastgelopen.sort(), ['A', 'B'])
  gelijk('bieden: dat eindigt de ronde', t.state.fase, 'uitslag')
  eis('bieden: de pot komt wel in beeld', t.state.pot !== null)

  t.stuur('A', 'verder')
  gelijk('bieden: daarna een nieuwe dichte pot', t.state.pot, null)
  gelijk('bieden: zonder gelijkstand', t.state.gelijkOp, 0)
  gelijk('bieden: en weer vanaf nul te bieden', t.state.minBod, 0)
  gelijk('bieden: met een hogere bovengrens', t.state.potMax, 12)
}

{
  // Zes rondes, en de pot blijft overal binnen zijn grenzen.
  const t = start(bieden, 2)
  for (let r = 1; r <= 6; r++) {
    gelijk(`bieden: ronde ${r} heeft de goede bovengrens`, t.state.potMax, potMaxVoor(r))
    eis(
      `bieden: ronde ${r} zit tussen 5 en ${potMaxVoor(r)}`,
      t.state._geheim.pot >= 5 && t.state._geheim.pot <= potMaxVoor(r),
      `${t.state._geheim.pot}`,
    )
    const pot = t.state._geheim.pot
    t.stuur('A', 'bied', { bod: 1 })
    t.stuur('B', 'bied', { bod: 0 })
    t.stuur('A', 'verdeel', { verdeling: { B: pot } })
    t.stuur('A', 'verder')
  }
  eis('bieden: na zes rondes klaar', t.boek.klaar && t.state.klaar)
}

/* ─── Durven of Drinken ─────────────────────────────────────── */

const { durven } = laad('games/durven/index.tsx')

{
  const t = start(durven, 4)
  gelijk('durven: eerste speler is aan zet', t.state.aanZet, 'A')
  eis('durven: er staat een opdracht', t.state.opdracht.length > 10)

  // Alleen wie aan zet is mag kiezen.
  t.stuur('B', 'drink')
  gelijk('durven: een ander mag niet kiezen', t.state.fase, 'kiezen')

  t.stuur('A', 'drink')
  gelijk('durven: meteen drinken kost 4', t.boek.gedronken, { A: 4 })
  gelijk('durven: dan de uitslag', t.state.uitkomst, 'gedronken')

  t.stuur('A', 'verder')
  gelijk('durven: de beurt schuift door', t.state.aanZet, 'B')
}

{
  // Gedaan en goedgekeurd: uitdelen.
  const t = start(durven, 4)
  t.stuur('A', 'gedaan')
  gelijk('durven: daarna stemmen', t.state.fase, 'stemmen')

  t.stuur('A', 'stem', { genoeg: true })
  gelijk('durven: wie aan zet is stemt niet mee', t.state.stemmen, {})

  t.stuur('B', 'stem', { genoeg: true })
  t.stuur('B', 'stem', { genoeg: false })
  gelijk('durven: twee keer stemmen kan niet', t.state.stemmen, { B: true })

  t.stuur('C', 'stem', { genoeg: true })
  t.stuur('D', 'stem', { genoeg: false })
  gelijk('durven: meerderheid keurt goed', t.state.uitkomst, 'goedgekeurd')
  gelijk('durven: goedgekeurd kost niets', t.boek.gedronken, {})
  gelijk('durven: en dan verdelen', t.state.fase, 'verdelen')

  t.stuur('A', 'verdeel', { verdeling: { B: 1 } })
  gelijk('durven: te weinig verdelen wordt geweigerd', t.state.fase, 'verdelen')
  t.stuur('A', 'verdeel', { verdeling: { B: 2, C: 1 } })
  gelijk('durven: de beloning komt aan', t.boek.gedronken, { B: 2, C: 1 })
}

{
  // Afgekeurd: dubbel drinken, meer dan meteen drinken.
  const t = start(durven, 4)
  t.stuur('A', 'gedaan')
  t.stuur('B', 'stem', { genoeg: false })
  t.stuur('C', 'stem', { genoeg: false })
  t.stuur('D', 'stem', { genoeg: true })
  gelijk('durven: minderheid wordt afgekeurd', t.state.uitkomst, 'afgekeurd')
  gelijk('durven: afgekeurd is dubbel', t.boek.gedronken, { A: 8 })
}

{
  // Gelijkspel valt in het voordeel van de speler uit.
  const t = start(durven, 3)
  t.stuur('A', 'gedaan')
  t.stuur('B', 'stem', { genoeg: true })
  t.stuur('C', 'stem', { genoeg: false })
  gelijk('durven: gelijkspel is in zijn voordeel', t.state.uitkomst, 'goedgekeurd')
}

{
  // Met twee spelers beslist de ander alleen.
  const t = start(durven, 2)
  t.stuur('A', 'gedaan')
  t.stuur('B', 'stem', { genoeg: false })
  gelijk('durven: met twee beslist de ander', t.state.uitkomst, 'afgekeurd')
}

{
  // Acht rondes en dan klaar.
  const t = start(durven, 4)
  for (let r = 1; r <= 8; r++) {
    t.stuur(t.state.aanZet, 'drink')
    t.stuur('A', 'verder')
  }
  eis('durven: na acht rondes klaar', t.boek.klaar && t.state.klaar)
}

/* ─── Rangschikken ──────────────────────────────────────────── */

const { rangschikken } = laad('games/rangschikken/index.tsx')

{
  const t = start(rangschikken, 3)
  gelijk('rangschikken: begint met ordenen', t.state.fase, 'ordenen')

  // De lijst moet precies de hele tafel zijn.
  t.stuur('A', 'lever', { lijst: ['A', 'B'] })
  gelijk('rangschikken: te korte lijst wordt geweigerd', t.state.ingeleverd, [])
  t.stuur('A', 'lever', { lijst: ['A', 'A', 'B'] })
  gelijk('rangschikken: dubbele naam wordt geweigerd', t.state.ingeleverd, [])
  t.stuur('A', 'lever', { lijst: ['A', 'B', 'Z'] })
  gelijk('rangschikken: onbekende naam wordt geweigerd', t.state.ingeleverd, [])
  t.stuur('A', 'lever', { lijst: 'ABC' })
  gelijk('rangschikken: geen lijst wordt geweigerd', t.state.ingeleverd, [])

  t.stuur('A', 'lever', { lijst: ['A', 'B', 'C'] })
  gelijk('rangschikken: de lijst blijft geheim', t.state.groepsrij, [])
  t.stuur('A', 'lever', { lijst: ['C', 'B', 'A'] })
  gelijk('rangschikken: twee keer inleveren kan niet', t.state.ingeleverd, ['A'])

  t.stuur('B', 'lever', { lijst: ['A', 'B', 'C'] })
  t.stuur('C', 'lever', { lijst: ['C', 'B', 'A'] })

  /*
   * A en B zetten ABC, C zet CBA. Gemiddelden: A (1+1+3)/3 = 1.67,
   * B 2, C (3+3+1)/3 = 2.33. Groepsuitslag dus A, B, C.
   */
  gelijk('rangschikken: de groepsuitslag', t.state.groepsrij, ['A', 'B', 'C'])
  gelijk('rangschikken: A zat er niet naast', t.state.afwijking.A, 0)
  gelijk('rangschikken: B ook niet', t.state.afwijking.B, 0)
  gelijk('rangschikken: C zat er vier naast', t.state.afwijking.C, 4)
  gelijk('rangschikken: de slechtste drinkt 4', t.boek.gedronken.C, 4 + 2 + 2)
  gelijk('rangschikken: beide besten deelden uit', t.state.besten.sort(), ['A', 'B'])
}

{
  // Zit iedereen er even ver naast, dan gebeurt er niets.
  const t = start(rangschikken, 3)
  t.stuur('A', 'lever', { lijst: ['A', 'B', 'C'] })
  t.stuur('B', 'lever', { lijst: ['A', 'B', 'C'] })
  t.stuur('C', 'lever', { lijst: ['A', 'B', 'C'] })
  gelijk('rangschikken: allemaal gelijk kost niemand iets', t.boek.gedronken, {})
  gelijk('rangschikken: en gaat naar de uitslag', t.state.fase, 'uitslag')
}

{
  // Vijf rondes en dan klaar.
  const t = start(rangschikken, 3)
  for (let r = 1; r <= 5; r++) {
    for (const uid of t.uids) t.stuur(uid, 'lever', { lijst: ['A', 'B', 'C'] })
    t.stuur('A', 'verder')
  }
  eis('rangschikken: na vijf rondes klaar', t.boek.klaar && t.state.klaar)
}

/* ─── De inhoud ─────────────────────────────────────────────── */

{
  const { OPDRACHTEN } = laad('games/durven/opdrachten.ts')
  const { RANGEN } = laad('games/rangschikken/stellingen.ts')

  const sleutel = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, '')

  gelijk('durven: geen dubbele opdrachten', new Set(OPDRACHTEN.map(sleutel)).size, OPDRACHTEN.length)
  eis('durven: ruim genoeg opdrachten', OPDRACHTEN.length >= 50, `${OPDRACHTEN.length}`)
  for (const o of OPDRACHTEN) {
    eis('durven: opdracht is een hele zin', o.length > 15 && /[.!?]$/.test(o), o)
  }

  const vragen = RANGEN.map((r) => r.vraag)
  gelijk('rangschikken: geen dubbele stellingen', new Set(vragen.map(sleutel)).size, vragen.length)
  eis('rangschikken: ruim genoeg stellingen', RANGEN.length >= 40, `${RANGEN.length}`)
  for (const r of RANGEN) {
    eis('rangschikken: stelling is een vraag', /\?$/.test(r.vraag), r.vraag)
    eis('rangschikken: en zegt wat nummer 1 is', r.eerste.length > 2, r.vraag)
  }
}

process.exit(uitslag('nieuwe spellen'))
