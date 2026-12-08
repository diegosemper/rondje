/*
 * Een neppe tafel om een spel aan te sluiten.
 *
 * Een spel praat alleen met de SpelContext: drinken, uitdelen, loggen, klaar.
 * Door daar een opschrijfboekje van te maken kun je een heel potje spelen
 * zonder telefoons, zonder database en zonder host -- en precies nakijken wie
 * wat moest drinken.
 *
 * Het rekent de zwaarte niet mee (die staat op normaal, één op één), zodat de
 * getallen in de test dezelfde zijn als die in het spel staan.
 */

/** Maakt een tafel met n spelers: A, B, C, ... */
function maakTafel(n, opties = {}) {
  const namen = 'ABCDEFGH'.slice(0, n).split('')
  const spelers = namen.map((naam) => ({
    uid: naam,
    naam,
    emoji: '🍺',
    online: true,
    laatstGezien: 0,
  }))

  let zaad = opties.zaad ?? 42

  const boek = {
    /** uid → aantal slokken gedronken */
    gedronken: {},
    /** "van>naar" → aantal */
    uitgedeeld: {},
    logs: [],
    prive: {},
    klaar: false,
  }

  const ctx = {
    spelers,
    zwaarte: 'normaal',
    nu: 1700000000000,
    rng: () => {
      zaad = (zaad * 1103515245 + 12345) & 0x7fffffff
      return zaad / 0x7fffffff
    },

    drink(uid, aantal) {
      if (aantal <= 0) return
      boek.gedronken[uid] = (boek.gedronken[uid] ?? 0) + aantal
    },
    deelUit(van, naar, aantal) {
      if (aantal <= 0) return
      boek.uitgedeeld[`${van}>${naar}`] = (boek.uitgedeeld[`${van}>${naar}`] ?? 0) + aantal
      boek.gedronken[naar] = (boek.gedronken[naar] ?? 0) + aantal
    },
    deelUitPrecies(van, naar, aantal) {
      ctx.deelUit(van, naar, aantal)
    },
    iedereenDrinkt(aantal, _reden, behalve = []) {
      for (const p of spelers) {
        if (behalve.includes(p.uid)) continue
        ctx.drink(p.uid, aantal)
      }
    },

    /* Geen versheidsgeheugen in de test: gewoon de eerste n. */
    vers(_sleutel, lijst, aantal) {
      return lijst.slice(0, aantal)
    },

    zetPrive(uid, data) {
      boek.prive[uid] = data
    },
    wisPrive(uid) {
      if (uid) delete boek.prive[uid]
      else boek.prive = {}
    },

    log(tekst) {
      boek.logs.push(tekst)
    },
    klaar() {
      boek.klaar = true
    },

    speler: (uid) => spelers.find((p) => p.uid === uid),
    naam: (uid) => uid,

    /* Alleen de weergavekant gebruikt deze; handig voor View-loze tests. */
    slokAantal: (n) => n,
    slok: (n) => `${n} slokken`,
    slokKort: (n) => `${n} slok`,
  }

  return { ctx, boek, spelers, uids: namen }
}

/** Eén actie naar het spel sturen. */
function stuur(spel, state, uid, type, payload) {
  spel.reduce(state, { uid, type, payload, ts: 0 }, state.__ctx)
}

/**
 * Een spel opzetten en een stuurfunctie teruggeven.
 *
 * De context wordt op de stand geplakt zodat `stuur` hem niet elke keer mee
 * hoeft te krijgen; dat maakt de tests veel leesbaarder.
 */
function start(spel, aantalSpelers, opties) {
  const tafel = maakTafel(aantalSpelers, opties)
  const state = spel.init(tafel.ctx)
  state.__ctx = tafel.ctx
  return {
    ...tafel,
    state,
    stuur: (uid, type, payload) => stuur(spel, state, uid, type, payload),
  }
}

module.exports = { maakTafel, start }
