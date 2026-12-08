import { useState } from 'react'
import type { Actie, GameModule, KijkContext, SpelContext } from '../../engine/types'
import { GroteKnop, Kaartje, SpelerBalk, tril } from '../../ui/Basis'
import { RANGEN, type Rang } from './stellingen'

/* ─────────────────────────────────────────────────────────────
   RANGSCHIKKEN

   Een stelling als "wie gaat als eerste trouwen". Iedereen zet in het geheim de
   hele tafel op een rij, zichzelf erbij. Daarna komt de uitslag van de groep:
   per speler het gemiddelde van alle plekken die hij kreeg.

   WAAR HET OM GAAT, is niet wie bovenaan staat maar wie de groep het beste
   aanvoelt. Je afwijking is hoe ver jouw lijstje van de groepsuitslag af zit.
   Dichtst erbij deelt uit, het verst ervan drinkt.

   WAAROM NIET IEDEREEN ZIJN AFWIJKING DRINKT. Dat was mijn eerste idee, maar
   met vier spelers zit de som van de afwijkingen al snel boven de tien en dan
   drinkt de hele tafel elke ronde zich scheel. Eén drinker en één uitdeler per
   ronde houdt het scherp, en het maakt de uitslag iets om over te ruziën in
   plaats van iets om op te tellen.

   ZICHZELF MEE RANGSCHIKKEN HOORT ERBIJ. Waar je jezelf zet is de eerlijkste
   vraag van het spel, en als de groep je ergens anders zet is dat precies het
   gesprek dat je wil.
   ───────────────────────────────────────────────────────────── */

const RONDES = 5
/** Wat de beste voorspeller mag uitdelen. */
const BELONING = 4
/** Wat de slechtste voorspeller drinkt. */
const STRAF = 4

interface RangState {
  ronde: number
  fase: 'ordenen' | 'uitslag'
  rang: Rang
  /** wie zijn lijstje al ingeleverd heeft; het lijstje zelf blijft geheim */
  ingeleverd: string[]
  /** pas in de uitslag gevuld: uid → de plekken die hij van anderen kreeg */
  groepsrij: string[]
  /** uid → gemiddelde plek die hij kreeg, voor het uitslagscherm */
  gemiddeld: Record<string, number>
  /** uid → hoe ver zijn lijstje van de groep af zat */
  afwijking: Record<string, number>
  besten: string[]
  slechtsten: string[]
  _geheim: { lijsten: Record<string, string[]> }
  klaar: boolean
}

function nieuweRonde(s: RangState, ctx: SpelContext) {
  s.fase = 'ordenen'
  s.rang = ctx.vers('rangschikken-stellingen', RANGEN, 1, (r) => r.vraag)[0] ?? RANGEN[0]
  s.ingeleverd = []
  s.groepsrij = []
  s.gemiddeld = {}
  s.afwijking = {}
  s.besten = []
  s.slechtsten = []
  s._geheim.lijsten = {}
}

/**
 * De uitslag van de groep en ieders afwijking.
 *
 * De groepsuitslag is per speler het gemiddelde van alle plekken die hij kreeg.
 * Bij een gelijk gemiddelde beslist de tafelvolgorde, zodat de uitslag bij
 * iedereen hetzelfde is -- een uitslag die per telefoon anders zou zijn is
 * geen uitslag.
 */
function rekenUit(s: RangState, ctx: SpelContext) {
  const volgorde = ctx.spelers.map((p) => p.uid)
  const lijsten = Object.values(s._geheim.lijsten)

  const som: Record<string, number> = {}
  for (const uid of volgorde) som[uid] = 0
  for (const lijst of lijsten) {
    lijst.forEach((uid, i) => {
      som[uid] = (som[uid] ?? 0) + i + 1
    })
  }

  const gemiddeld: Record<string, number> = {}
  for (const uid of volgorde) gemiddeld[uid] = som[uid] / Math.max(1, lijsten.length)
  s.gemiddeld = gemiddeld

  s.groepsrij = [...volgorde].sort(
    (a, b) => gemiddeld[a] - gemiddeld[b] || volgorde.indexOf(a) - volgorde.indexOf(b),
  )

  const groepsplek: Record<string, number> = {}
  s.groepsrij.forEach((uid, i) => {
    groepsplek[uid] = i + 1
  })

  for (const [wie, lijst] of Object.entries(s._geheim.lijsten)) {
    let afstand = 0
    lijst.forEach((uid, i) => {
      afstand += Math.abs(i + 1 - groepsplek[uid])
    })
    s.afwijking[wie] = afstand
  }

  const waarden = Object.values(s.afwijking)
  if (waarden.length === 0) {
    s.fase = 'uitslag'
    return
  }

  const laagste = Math.min(...waarden)
  const hoogste = Math.max(...waarden)
  s.besten = Object.keys(s.afwijking).filter((u) => s.afwijking[u] === laagste)
  s.slechtsten = Object.keys(s.afwijking).filter((u) => s.afwijking[u] === hoogste)

  /*
   * Zit iedereen op dezelfde afwijking, dan is er niets te kiezen: dan heeft de
   * hele tafel het even goed aangevoeld en gebeurt er niets. Anders zou dezelfde
   * speler tegelijk uitdelen en drinken.
   */
  if (laagste === hoogste) {
    ctx.log('Iedereen zat er even ver naast. Geen slokken deze ronde.')
    s.fase = 'uitslag'
    return
  }

  for (const uid of s.slechtsten) {
    ctx.drink(uid, STRAF, 'zat er het verst naast')
  }

  /*
   * De beste voorspeller deelt uit, verdeeld over de slechtsten. Dat gaat
   * automatisch en niet via het verdeelscherm: er is al een duidelijke
   * ontvanger, en nog een scherm erbij maakt de ronde traag.
   *
   * De beloning wordt twee keer gedeeld: eerst over de besten, dan over de
   * slechtsten. Zonder die eerste deling zou elke beste de volle beloning
   * uitdelen, en kreeg het slachtoffer bij twee gelijke winnaars het dubbele.
   */
  const perBeste = Math.max(1, Math.floor(BELONING / s.besten.length))
  const perPech = Math.max(1, Math.floor(perBeste / s.slechtsten.length))
  for (const beste of s.besten) {
    for (const pech of s.slechtsten) {
      ctx.deelUit(beste, pech, perPech, 'voelde de groep het beste aan')
    }
  }

  ctx.log(
    `${s.besten.map((u) => ctx.naam(u)).join(' en ')} zat er het dichtst bij, ` +
      `${s.slechtsten.map((u) => ctx.naam(u)).join(' en ')} het verst.`,
  )
  s.fase = 'uitslag'
}

export const rangschikken: GameModule<RangState> = {
  id: 'rangschikken',
  naam: 'Rangschikken',
  uitleg: 'Zet de hele tafel geheim op volgorde. Wie de groep het slechtst aanvoelt, drinkt.',
  regels: [
    'Je krijgt een stelling en zet iedereen op een rij, jezelf erbij.',
    'Alles is geheim tot de laatste klaar is.',
    'De uitslag is het gemiddelde van alle lijstjes.',
    `Dichtst erbij deelt ${BELONING} uit, het verst ervan drinkt ${STRAF}.`,
  ],
  minSpelers: 3,
  maxSpelers: 8,
  duur: 'middel',
  tags: ['praten', 'geheim'],
  privescherm: true,

  init(ctx) {
    const s: RangState = {
      ronde: 1,
      fase: 'ordenen',
      rang: RANGEN[0],
      ingeleverd: [],
      groepsrij: [],
      gemiddeld: {},
      afwijking: {},
      besten: [],
      slechtsten: [],
      _geheim: { lijsten: {} },
      klaar: false,
    }
    nieuweRonde(s, ctx)
    return s
  },

  reduce(s, actie: Actie, ctx) {
    const volgorde = ctx.spelers.map((p) => p.uid)

    if (s.fase === 'ordenen' && actie.type === 'lever') {
      if (s.ingeleverd.includes(actie.uid)) return

      /*
       * Dit komt van een telefoon, dus narekenen: het moet precies de hele
       * tafel zijn, iedereen één keer. Een lijstje waarin iemand ontbreekt of
       * dubbel staat zou de gemiddelden verzieken.
       */
      const ruw = actie.payload?.lijst
      if (!Array.isArray(ruw) || ruw.length !== volgorde.length) return
      const lijst = ruw.map((x) => String(x))
      if (new Set(lijst).size !== lijst.length) return
      if (!lijst.every((uid) => volgorde.includes(uid))) return

      s._geheim.lijsten[actie.uid] = lijst
      s.ingeleverd.push(actie.uid)
      ctx.zetPrive(actie.uid, { lijst })

      if (s.ingeleverd.length < ctx.spelers.length) return
      rekenUit(s, ctx)
      return
    }

    if (s.fase === 'uitslag' && actie.type === 'verder') {
      if (s.ronde >= RONDES) {
        s.klaar = true
        ctx.wisPrive()
        ctx.klaar()
        return
      }
      s.ronde++
      ctx.wisPrive()
      nieuweRonde(s, ctx)
      return
    }
  },

  isKlaar: (s) => s.klaar,

  View({ state: s, ctx }) {
    return (
      <>
        <div className="balk">
          <span className="kop-klein">
            Ronde {s.ronde}/{RONDES}
          </span>
          <span className="kop-klein">
            {s.fase === 'ordenen' ? `${s.ingeleverd.length}/${ctx.spelers.length}` : 'uitslag'}
          </span>
        </div>

        {s.fase === 'ordenen' ? <Ordenen s={s} ctx={ctx} /> : <Uitslag s={s} ctx={ctx} />}
      </>
    )
  },
}

function Ordenen({ s, ctx }: { s: RangState; ctx: KijkContext }) {
  const [lijst, zetLijst] = useState<string[]>([])
  const ikKlaar = s.ingeleverd.includes(ctx.ik)
  const over = ctx.spelers.filter((p) => !lijst.includes(p.uid))
  const vol = lijst.length === ctx.spelers.length

  if (ikKlaar) {
    const mijn: string[] = ctx.prive?.lijst ?? []
    return (
      <div className="midden" style={{ gap: 10 }}>
        <div style={{ fontSize: 50 }}>🤫</div>
        <h2 style={{ textAlign: 'center', margin: 0 }}>Jouw lijstje staat vast</h2>
        <div className="klein zacht" style={{ textAlign: 'center' }}>
          {mijn.map((uid, i) => `${i + 1}. ${ctx.naam(uid)}`).join('  ·  ')}
        </div>
        <SpelerBalk spelers={ctx.spelers} actief={s.ingeleverd} />
      </div>
    )
  }

  return (
    <>
      <Kaartje style={{ borderColor: 'var(--goud)' }}>
        <div style={{ fontSize: 19, lineHeight: 1.3 }}>{s.rang.vraag}</div>
        <div className="klein zacht" style={{ marginTop: 4 }}>
          Nummer 1 is {s.rang.eerste}. Tik in die volgorde, jezelf erbij.
        </div>
      </Kaartje>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
        {lijst.map((uid, i) => (
          <div key={uid} className="kaartje balk" style={{ borderColor: 'var(--goud)' }}>
            <span>
              <strong style={{ marginRight: 8 }}>{i + 1}.</strong>
              {ctx.speler(uid)?.emoji} {ctx.naam(uid)}
            </span>
            {i === lijst.length - 1 && (
              <button
                className="knop klein leeg"
                onClick={() => {
                  tril(8)
                  zetLijst(lijst.slice(0, -1))
                }}
              >
                terug
              </button>
            )}
          </div>
        ))}

        {over.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {over.map((p) => (
              <GroteKnop
                key={p.uid}
                kleur="leeg"
                bijTik={() => {
                  tril(8)
                  zetLijst([...lijst, p.uid])
                }}
              >
                {p.emoji} {p.naam}
              </GroteKnop>
            ))}
          </div>
        )}
      </div>

      <div className="onderaan">
        <GroteKnop
          kleur="goud"
          enorm
          uit={!vol}
          bijTik={() => ctx.stuur('lever', { lijst })}
        >
          {vol ? 'Inleveren' : `Nog ${ctx.spelers.length - lijst.length} te gaan`}
        </GroteKnop>
      </div>
    </>
  )
}

function Uitslag({ s, ctx }: { s: RangState; ctx: KijkContext }) {
  return (
    <>
      <Kaartje>
        <div className="klein zacht">{s.rang.vraag}</div>
      </Kaartje>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
        {s.groepsrij.map((uid, i) => (
          <div key={uid} className="kaartje balk">
            <span>
              <strong style={{ marginRight: 8 }}>{i + 1}.</strong>
              {ctx.speler(uid)?.emoji} {ctx.naam(uid)}
            </span>
            <span className="klein zacht">
              gem. {(s.gemiddeld[uid] ?? 0).toFixed(1)}
            </span>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {ctx.spelers
          .map((p) => ({ p, af: s.afwijking[p.uid] ?? 0 }))
          .sort((a, b) => a.af - b.af)
          .map(({ p, af }) => {
            const beste = s.besten.includes(p.uid)
            const slechtste = s.slechtsten.includes(p.uid)
            const telt = s.besten.length !== ctx.spelers.length
            return (
              <div
                key={p.uid}
                className="balk klein"
                style={{
                  color: !telt
                    ? undefined
                    : beste
                      ? 'var(--groen)'
                      : slechtste
                        ? 'var(--rood)'
                        : undefined,
                }}
              >
                <span>
                  {p.emoji} {p.naam}
                </span>
                <span>
                  {af} ernaast
                  {telt && beste ? ' · deelt uit' : ''}
                  {telt && slechtste ? ' · drinkt' : ''}
                </span>
              </div>
            )
          })}
      </div>

      <div className="onderaan">
        {ctx.benIkHost ? (
          <GroteKnop kleur="goud" enorm bijTik={() => ctx.stuur('verder')}>
            {s.ronde >= RONDES ? 'Klaar' : 'Volgende ronde'}
          </GroteKnop>
        ) : (
          <Kaartje style={{ textAlign: 'center' }}>
            <span className="zacht">Wachten op de host…</span>
          </Kaartje>
        )}
      </div>
    </>
  )
}
