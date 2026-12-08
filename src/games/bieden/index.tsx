import { berekenSlokken } from '../../engine/slokken'
import { useState } from 'react'
import type { Actie, GameModule, KijkContext, SpelContext } from '../../engine/types'
import { GroteKnop, Kaartje, SpelerBalk, tril } from '../../ui/Basis'
import { Verdeler } from '../../ui/Verdeler'

/* ─────────────────────────────────────────────────────────────
   BLIND BIEDEN

   Er ligt een pot slokken op tafel. Iedereen biedt tegelijk en in het geheim:
   hoeveel slokken wil je zelf drinken om de hele pot te mogen uitdelen? De
   hoogste bieder drinkt zijn bod en verdeelt de pot over de rest.

   WAAROM DIT WERKT. Je kunt niet rekenen, alleen gokken wat de rest doet. Bied
   je laag, dan deel je waarschijnlijk niets uit; bied je hoog, dan drink je
   meer dan nodig was. En dat je het mag uitdelen betekent niet dat het je iets
   oplevert -- je drinkt echt, zij misschien.

   BIJ GELIJKSPEL DRINKT NIEMAND VOOR NIETS. Zitten twee mensen op hetzelfde
   hoogste bod, dan drinken ze allebei hun bod en deelt niemand uit. De pot
   blijft liggen en groeit mee naar de volgende ronde. Zo wordt een gelijkspel
   straf voor de bieders en winst voor wie zijn mond hield.

   Bieden mag ook nul. Doet iedereen dat, dan is dat een gelijkspel waar niemand
   iets van drinkt en groeit de pot gewoon door. Dat is met opzet: een ronde
   waarin de hele tafel bluft hoort te kunnen.
   ───────────────────────────────────────────────────────────── */

const RONDES = 5
/** De pot in de eerste ronde. */
const POT_START = 4
/** Hoeveel de pot per ronde groeit, los van wat er blijft liggen. */
const POT_GROEI = 2

interface BiedState {
  ronde: number
  fase: 'bieden' | 'uitslag' | 'verdelen'
  /** wat er deze ronde te verdelen valt */
  pot: number
  /** wie er al geboden heeft; het bod zelf blijft geheim */
  geboden: string[]
  /** pas in de uitslag gevuld: wat iedereen bood */
  biedingen: Record<string, number>
  /** wie de pot mag verdelen; null bij gelijkspel */
  winnaar: string | null
  /** de uid's die samen op het hoogste bod zaten */
  gelijk: string[]
  /** hoeveel er deze ronde bij wie terechtkwam */
  verdeeld: Record<string, number>
  _geheim: { biedingen: Record<string, number> }
  klaar: boolean
}

/** De pot van een ronde, als er niets is blijven liggen. */
function potVoor(ronde: number): number {
  return POT_START + POT_GROEI * (ronde - 1)
}

function nieuweRonde(s: BiedState, blijftLiggen: number) {
  s.fase = 'bieden'
  s.pot = potVoor(s.ronde) + blijftLiggen
  s.geboden = []
  s.biedingen = {}
  s.winnaar = null
  s.gelijk = []
  s.verdeeld = {}
  s._geheim.biedingen = {}
}

/**
 * Alle biedingen omdraaien.
 *
 * Pas als iedereen geboden heeft. Zou het per bod gaan, dan zag wie laat is al
 * wat er geboden werd en hoefde hij alleen nog één hoger.
 */
function onthul(s: BiedState, ctx: SpelContext) {
  s.biedingen = { ...s._geheim.biedingen }

  let hoogste = -1
  for (const n of Object.values(s.biedingen)) hoogste = Math.max(hoogste, n)

  const top = Object.entries(s.biedingen)
    .filter(([, n]) => n === hoogste)
    .map(([uid]) => uid)

  if (top.length === 1) {
    s.winnaar = top[0]
    s.gelijk = []
    if (hoogste > 0) ctx.drink(s.winnaar, hoogste, `hoogste bod van ${hoogste}`)
    ctx.log(`${ctx.naam(s.winnaar)} bood ${hoogste} en mag de pot van ${s.pot} verdelen`)
    s.fase = 'verdelen'
    return
  }

  /*
   * Gelijkspel. Allemaal drinken, niemand deelt uit, en de pot blijft liggen.
   * Bij een bod van nul valt er niets te drinken en schuift alleen de pot door.
   */
  s.winnaar = null
  s.gelijk = top
  for (const uid of top) {
    if (hoogste > 0) ctx.drink(uid, hoogste, `gelijk op ${hoogste}`)
  }
  ctx.log(
    hoogste > 0
      ? `Gelijkspel op ${hoogste}: ${top.map((u) => ctx.naam(u)).join(' en ')} drinken, de pot blijft liggen`
      : `Niemand bood iets. De pot van ${s.pot} blijft liggen.`,
  )
  s.fase = 'uitslag'
}

export const bieden: GameModule<BiedState> = {
  id: 'bieden',
  naam: 'Blind Bieden',
  uitleg: 'Bied geheim hoeveel je zelf drinkt om de hele pot te mogen uitdelen.',
  regels: [
    'Er ligt een pot slokken op tafel, en die groeit elke ronde.',
    'Bied tegelijk en geheim: hoeveel drink je zelf om de pot te mogen uitdelen?',
    'Hoogste bod wint, drinkt zijn bod, en verdeelt de pot over de rest.',
    'Gelijkspel? Allebei drinken, niemand deelt uit, en de pot blijft liggen.',
  ],
  minSpelers: 2,
  maxSpelers: 8,
  duur: 'kort',
  tags: ['bluf', 'geluk'],
  privescherm: true,

  init(ctx) {
    const s: BiedState = {
      ronde: 1,
      fase: 'bieden',
      pot: POT_START,
      geboden: [],
      biedingen: {},
      winnaar: null,
      gelijk: [],
      verdeeld: {},
      _geheim: { biedingen: {} },
      klaar: false,
    }
    nieuweRonde(s, 0)
    ctx.log(`De pot staat op ${s.pot}.`)
    return s
  },

  reduce(s, actie: Actie, ctx) {
    const volgorde = ctx.spelers.map((p) => p.uid)

    if (s.fase === 'bieden' && actie.type === 'bied') {
      if (s.geboden.includes(actie.uid)) return

      /*
       * Wat er binnenkomt komt van een telefoon, dus hier wordt het nagerekend.
       * Hoger bieden dan de pot mag niet: dan drink je gegarandeerd meer dan je
       * uitdeelt en is het geen keuze meer maar een fout.
       */
      const bod = Number(actie.payload?.bod)
      if (!Number.isInteger(bod) || bod < 0 || bod > s.pot) return

      s._geheim.biedingen[actie.uid] = bod
      s.geboden.push(actie.uid)
      // Alleen jij ziet je eigen bod, zodat je het niet per ongeluk weggeeft.
      ctx.zetPrive(actie.uid, { bod })

      if (s.geboden.length < ctx.spelers.length) return
      onthul(s, ctx)
      return
    }

    if (s.fase === 'verdelen' && actie.type === 'verdeel') {
      if (actie.uid !== s.winnaar) return

      const ruw = actie.payload?.verdeling
      if (!ruw || typeof ruw !== 'object') return

      /*
       * Dit komt van een telefoon, dus narekenen: alleen bestaande spelers,
       * niet aan zichzelf, en de som moet precies de pot zijn. Anders deelt
       * iemand met een aangepaste app meer uit dan er lag.
       */
      const verwacht = berekenSlokken(s.pot, ctx.zwaarte)
      const schoon: Record<string, number> = {}
      let som = 0
      for (const [naar, aantal] of Object.entries(ruw)) {
        const n = Number(aantal)
        if (!volgorde.includes(naar) || naar === actie.uid) return
        if (!Number.isFinite(n) || n < 0) return
        const afgerond = Math.round(n)
        if (afgerond === 0) continue
        schoon[naar] = afgerond
        som += afgerond
      }
      if (som !== verwacht) return

      for (const [naar, aantal] of Object.entries(schoon)) {
        ctx.deelUitPrecies(actie.uid, naar, aantal, 'uit de pot')
      }
      s.verdeeld = schoon
      s.fase = 'uitslag'
      return
    }

    if (s.fase === 'uitslag' && actie.type === 'verder') {
      // Bij gelijkspel blijft de pot liggen; anders is hij uitgedeeld.
      const blijftLiggen = s.winnaar ? 0 : s.pot

      if (s.ronde >= RONDES) {
        s.klaar = true
        ctx.wisPrive()
        ctx.klaar()
        return
      }
      s.ronde++
      ctx.wisPrive()
      nieuweRonde(s, blijftLiggen)
      return
    }
  },

  isKlaar: (s) => s.klaar,

  View({ state: s, ctx }) {
    if (s.fase === 'bieden') return <Bieden s={s} ctx={ctx} />
    if (s.fase === 'verdelen') return <Verdelen s={s} ctx={ctx} />
    return <Uitslag s={s} ctx={ctx} />
  },
}

function Kop({ s, ctx }: { s: BiedState; ctx: KijkContext }) {
  return (
    <div className="balk">
      <span className="kop-klein">
        Ronde {s.ronde}/{RONDES}
      </span>
      <span className="kop-klein">pot {ctx.slokKort(s.pot)}</span>
    </div>
  )
}

function Bieden({ s, ctx }: { s: BiedState; ctx: KijkContext }) {
  const [bod, zetBod] = useState(0)
  const ikKlaar = s.geboden.includes(ctx.ik)
  const mijnBod: number | undefined = ctx.prive?.bod

  return (
    <>
      <Kop s={s} ctx={ctx} />

      {ikKlaar ? (
        <div className="midden" style={{ gap: 10 }}>
          <div style={{ fontSize: 50 }}>🤫</div>
          <h2 style={{ textAlign: 'center' }}>
            Je bood {mijnBod !== undefined ? ctx.slok(mijnBod) : '—'}
          </h2>
          <div className="klein zacht" style={{ textAlign: 'center', maxWidth: 320 }}>
            Niemand ziet iets tot de laatste geboden heeft.
          </div>
          <SpelerBalk spelers={ctx.spelers} actief={s.geboden} />
        </div>
      ) : (
        <>
          <div className="midden" style={{ gap: 6 }}>
            <div className="kop-klein">Jouw bod</div>
            <div
              className="reusachtig"
              style={{ fontSize: 'clamp(40px,14vw,72px)', color: 'var(--goud)' }}
            >
              {bod}
            </div>
            <div className="klein zacht" style={{ textAlign: 'center', maxWidth: 320 }}>
              Zoveel drink je zelf als je wint. Daarna verdeel je de pot van{' '}
              {ctx.slok(s.pot)} over de rest.
            </div>
            <SpelerBalk spelers={ctx.spelers} actief={s.geboden} />
          </div>

          <div className="onderaan">
            <div className="rij">
              <GroteKnop
                kleur="leeg"
                enorm
                uit={bod <= 0}
                bijTik={() => {
                  tril(8)
                  zetBod(Math.max(0, bod - 1))
                }}
              >
                −
              </GroteKnop>
              <GroteKnop
                kleur="leeg"
                enorm
                uit={bod >= s.pot}
                bijTik={() => {
                  tril(8)
                  zetBod(Math.min(s.pot, bod + 1))
                }}
              >
                +
              </GroteKnop>
            </div>
            <GroteKnop kleur="goud" enorm bijTik={() => ctx.stuur('bied', { bod })}>
              {bod === 0 ? 'Niets bieden' : `Bied ${bod}`}
            </GroteKnop>
          </div>
        </>
      )}
    </>
  )
}

function Verdelen({ s, ctx }: { s: BiedState; ctx: KijkContext }) {
  const ikWon = s.winnaar === ctx.ik

  return (
    <>
      <Kop s={s} ctx={ctx} />

      {ikWon ? (
        <div className="onderaan">
          <Verdeler
            key={`${s.ronde}-${ctx.ik}`}
            totaal={ctx.slokAantal(s.pot)}
            ctx={ctx}
            titel={`Je won de pot — verdeel ${ctx.slok(s.pot)}`}
            bijKlaar={(verdeling) => ctx.stuur('verdeel', { verdeling })}
          />
        </div>
      ) : (
        <div className="midden" style={{ gap: 10 }}>
          <div style={{ fontSize: 50 }}>👀</div>
          <h2 style={{ textAlign: 'center' }}>
            {s.winnaar ? ctx.naam(s.winnaar) : 'Niemand'} won de pot
          </h2>
          <div className="klein zacht" style={{ textAlign: 'center' }}>
            Hij verdeelt {ctx.slok(s.pot)} over de rest. Even afwachten.
          </div>
        </div>
      )}
    </>
  )
}

function Uitslag({ s, ctx }: { s: BiedState; ctx: KijkContext }) {
  const rij = ctx.spelers
    .map((p) => ({
      p,
      bod: s.biedingen[p.uid] ?? 0,
      kreeg: s.verdeeld[p.uid] ?? 0,
      won: s.winnaar === p.uid,
      zatGelijk: s.gelijk.includes(p.uid),
    }))
    .sort((a, b) => b.bod - a.bod)

  return (
    <>
      <Kop s={s} ctx={ctx} />

      <div className="midden" style={{ gap: 4, flex: 0 }}>
        <h2 style={{ textAlign: 'center', margin: 0 }}>
          {s.winnaar
            ? `${ctx.naam(s.winnaar)} won de pot`
            : s.gelijk.length > 0 && (s.biedingen[s.gelijk[0]] ?? 0) > 0
              ? 'Gelijkspel — de pot blijft liggen'
              : 'Niemand bood iets'}
        </h2>
        {!s.winnaar && (
          <div className="klein zacht" style={{ textAlign: 'center' }}>
            De pot gaat mee naar de volgende ronde en groeit nog door.
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
        {rij.map(({ p, bod, kreeg, won, zatGelijk }) => (
          <div
            key={p.uid}
            className="kaartje balk"
            style={{
              borderColor: won
                ? 'var(--groen)'
                : zatGelijk
                  ? 'var(--rood)'
                  : kreeg > 0
                    ? 'var(--rood)'
                    : undefined,
            }}
          >
            <span>
              {p.emoji} <strong>{p.naam}</strong>
              <span className="klein zacht"> · bood {bod}</span>
            </span>
            <span className="klein">
              {won ? 'won de pot' : kreeg > 0 ? `drinkt ${ctx.slokKort(kreeg)}` : '—'}
            </span>
          </div>
        ))}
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
