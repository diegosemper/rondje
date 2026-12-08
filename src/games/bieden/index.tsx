import { useState } from 'react'
import { tussen } from '../../engine/random'
import { berekenSlokken } from '../../engine/slokken'
import type { Actie, GameModule, KijkContext, SpelContext } from '../../engine/types'
import { GroteKnop, Kaartje, SpelerBalk, tril } from '../../ui/Basis'
import { Verdeler } from '../../ui/Verdeler'

/* ─────────────────────────────────────────────────────────────
   BLIND BIEDEN

   Er staat een pot slokken op tafel, maar niemand weet hoe groot. Je weet
   alleen tussen welke grenzen hij ligt. Iedereen biedt tegelijk en in het
   geheim: hoeveel slokken wil je zelf drinken om die pot te mogen uitdelen?
   Hoogste bod wint, drinkt zijn bod, en verdeelt de pot over de rest.

   WAAROM DE POT GEHEIM IS. Met een zichtbare pot is bieden rekenwerk: je zet
   net iets minder in dan er in zit en je komt er altijd goed uit. Nu bied je op
   iets wat je niet kent. Bied je 8 terwijl er 5 in zat, dan drink je er drie
   meer dan je uitdeelt -- en dat is precies het risico waar het spel om draait.

   DE POT GROEIT MEE, DE ONDERGRENS NIET. In de eerste ronde zit er 5 tot 10 in,
   en de bovengrens gaat elke ronde twee omhoog tot 20 in de laatste. De
   ondergrens blijft 5: ook in de laatste ronde kan er dus bijna niets in zitten.
   Dat is het hele punt van de latere rondes -- er valt meer te halen, maar de
   kans dat je ernaast grijpt gaat niet weg.

   BIJ GELIJKSPEL DRINKT IEDEREEN VOOR NIETS. Zitten twee mensen op hetzelfde
   hoogste bod, dan drinken ze allebei hun bod en gaat de pot weg zonder dat
   iemand hem uitdeelt. Hoe groot hij was komt wel in beeld, want dat is het
   leukste om te zien: twee mensen die acht drinken voor een pot van vijf die
   niemand kreeg.
   ───────────────────────────────────────────────────────────── */

const RONDES = 6
/** Hoe weinig er altijd in de pot kan zitten, in elke ronde. */
const POT_MIN = 5
/** De bovengrens in de eerste ronde. */
const POT_MAX_START = 10
/** Hoeveel die bovengrens elke ronde omhoog gaat. */
const POT_MAX_GROEI = 2

/** De bovengrens van de pot in deze ronde. In de laatste ronde is dat 20. */
export function potMaxVoor(ronde: number): number {
  return POT_MAX_START + POT_MAX_GROEI * (ronde - 1)
}

interface BiedState {
  ronde: number
  fase: 'bieden' | 'uitslag' | 'verdelen'
  /** de bovengrens van deze ronde; dit mag iedereen weten */
  potMax: number
  /** de pot, maar alleen zodra er onthuld is. Daarvoor null. */
  pot: number | null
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
  _geheim: { pot: number; biedingen: Record<string, number> }
  klaar: boolean
}

function nieuweRonde(s: BiedState, ctx: SpelContext) {
  s.fase = 'bieden'
  s.potMax = potMaxVoor(s.ronde)
  /*
   * De echte pot gaat in `_geheim`. Dat deel van de stand wordt eruit gehaald
   * voordat de stand naar de telefoons van de spelers gaat, dus hij is ook
   * echt niet op te zoeken -- niet door goed te kijken en niet door te vragen.
   */
  s._geheim.pot = tussen(ctx.rng, POT_MIN, s.potMax)
  s.pot = null
  s.geboden = []
  s.biedingen = {}
  s.winnaar = null
  s.gelijk = []
  s.verdeeld = {}
  s._geheim.biedingen = {}
}

/**
 * Alles omdraaien: de biedingen én de pot.
 *
 * Pas als iedereen geboden heeft. Zou het per bod gaan, dan zag wie laat is al
 * wat er geboden werd en hoefde hij alleen nog één hoger.
 */
function onthul(s: BiedState, ctx: SpelContext) {
  s.biedingen = { ...s._geheim.biedingen }
  s.pot = s._geheim.pot

  let hoogste = -1
  for (const n of Object.values(s.biedingen)) hoogste = Math.max(hoogste, n)

  const top = Object.entries(s.biedingen)
    .filter(([, n]) => n === hoogste)
    .map(([uid]) => uid)

  if (top.length === 1) {
    s.winnaar = top[0]
    s.gelijk = []
    if (hoogste > 0) ctx.drink(s.winnaar, hoogste, `hoogste bod van ${hoogste}`)
    ctx.log(
      `${ctx.naam(s.winnaar)} bood ${hoogste} — er zat ${s.pot} in de pot.` +
        (hoogste > s.pot ? ' Mis gegokt.' : ''),
    )
    s.fase = 'verdelen'
    return
  }

  /*
   * Gelijkspel. Allemaal drinken, en de pot gaat weg zonder uitgedeeld te
   * worden. Bij een bod van nul valt er niets te drinken en verdwijnt alleen
   * de pot.
   */
  s.winnaar = null
  s.gelijk = top
  for (const uid of top) {
    if (hoogste > 0) ctx.drink(uid, hoogste, `gelijk op ${hoogste}`)
  }
  ctx.log(
    hoogste > 0
      ? `Gelijkspel op ${hoogste}: ${top.map((u) => ctx.naam(u)).join(' en ')} drinken, ` +
          `en de pot van ${s.pot} gaat weg.`
      : `Niemand bood iets. De pot van ${s.pot} gaat weg.`,
  )
  s.fase = 'uitslag'
}

export const bieden: GameModule<BiedState> = {
  id: 'bieden',
  naam: 'Blind Bieden',
  uitleg: 'Bied geheim op een pot die je niet ziet. Hoogste bod drinkt zijn bod en deelt uit.',
  regels: [
    'Er staat een pot op tafel, maar je weet niet hoe groot.',
    'Bied tegelijk en geheim: hoeveel drink je zelf om die pot te mogen uitdelen?',
    'Hoogste bod wint, drinkt zijn bod en deelt de pot uit. Soms is dat een slechte deal.',
    'Gelijkspel? Allebei drinken, en de pot gaat weg.',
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
      potMax: POT_MAX_START,
      pot: null,
      geboden: [],
      biedingen: {},
      winnaar: null,
      gelijk: [],
      verdeeld: {},
      _geheim: { pot: POT_MIN, biedingen: {} },
      klaar: false,
    }
    nieuweRonde(s, ctx)
    return s
  },

  reduce(s, actie: Actie, ctx) {
    const volgorde = ctx.spelers.map((p) => p.uid)

    if (s.fase === 'bieden' && actie.type === 'bied') {
      if (s.geboden.includes(actie.uid)) return

      /*
       * Dit komt van een telefoon, dus narekenen. Boven de bovengrens bieden
       * mag niet: dan drink je gegarandeerd meer dan er in de pot kan zitten en
       * is het geen keuze meer maar een fout.
       */
      const bod = Number(actie.payload?.bod)
      if (!Number.isInteger(bod) || bod < 0 || bod > s.potMax) return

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
      if (s.pot === null) return

      const ruw = actie.payload?.verdeling
      if (!ruw || typeof ruw !== 'object') return

      /*
       * Narekenen: alleen bestaande spelers, niet aan zichzelf, en de som moet
       * precies de pot zijn. Anders deelt iemand met een aangepaste app meer
       * uit dan er in zat.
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
      <span className="kop-klein">
        {s.pot === null ? `pot ${POT_MIN}–${s.potMax}` : `pot ${ctx.slokKort(s.pot)}`}
      </span>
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
            Niemand ziet iets tot de laatste geboden heeft. Dan pas gaat ook de pot open.
          </div>
          <SpelerBalk spelers={ctx.spelers} actief={s.geboden} />
        </div>
      ) : (
        <>
          <div className="midden" style={{ gap: 6 }}>
            <Kaartje style={{ textAlign: 'center', borderColor: 'var(--goud)' }}>
              <div className="kop-klein">In de pot zit</div>
              <div style={{ fontSize: 30, fontWeight: 800, color: 'var(--goud)' }}>
                {POT_MIN} – {s.potMax}
              </div>
              <div className="klein zacht">en je weet niet hoeveel</div>
            </Kaartje>

            <div className="kop-klein" style={{ marginTop: 6 }}>
              Jouw bod
            </div>
            <div className="reusachtig" style={{ fontSize: 'clamp(40px,14vw,72px)' }}>
              {bod}
            </div>
            <div className="klein zacht" style={{ textAlign: 'center', maxWidth: 320 }}>
              Zoveel drink je zelf als je het hoogste bod hebt. Daarna deel je de pot uit —
              hoe groot die ook blijkt.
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
                uit={bod >= s.potMax}
                bijTik={() => {
                  tril(8)
                  zetBod(Math.min(s.potMax, bod + 1))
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
  const pot = s.pot ?? 0
  const bod = s.winnaar ? (s.biedingen[s.winnaar] ?? 0) : 0

  return (
    <>
      <Kop s={s} ctx={ctx} />

      {ikWon ? (
        <div className="onderaan">
          <div className="klein zacht" style={{ textAlign: 'center', marginBottom: 6 }}>
            {bod > pot
              ? `Je bood ${bod} voor een pot van ${pot}. Dat was een slechte deal.`
              : `Je bood ${bod} voor een pot van ${pot}.`}
          </div>
          <Verdeler
            key={`${s.ronde}-${ctx.ik}`}
            totaal={ctx.slokAantal(pot)}
            ctx={ctx}
            titel={`De pot was ${ctx.slok(pot)} — verdeel hem`}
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
            Er zat {ctx.slok(pot)} in, en hij bood {bod}. Even afwachten.
          </div>
        </div>
      )}
    </>
  )
}

function Uitslag({ s, ctx }: { s: BiedState; ctx: KijkContext }) {
  const pot = s.pot ?? 0
  const hoogste = s.gelijk.length > 0 ? (s.biedingen[s.gelijk[0]] ?? 0) : 0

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
        <div className="kop-klein">Er zat in de pot</div>
        <div
          className="reusachtig"
          style={{ fontSize: 'clamp(34px,12vw,60px)', color: 'var(--goud)' }}
        >
          {pot}
        </div>
        <h2 style={{ textAlign: 'center', margin: 0 }}>
          {s.winnaar
            ? `${ctx.naam(s.winnaar)} won hem voor ${s.biedingen[s.winnaar] ?? 0}`
            : hoogste > 0
              ? 'Gelijkspel — de pot gaat weg'
              : 'Niemand bood iets'}
        </h2>
        {!s.winnaar && (
          <div className="klein zacht" style={{ textAlign: 'center' }}>
            {hoogste > 0
              ? 'Gedronken voor niets. Volgende ronde een nieuwe pot.'
              : 'Volgende ronde een nieuwe pot.'}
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
                ? bod > pot
                  ? 'var(--goud)'
                  : 'var(--groen)'
                : zatGelijk || kreeg > 0
                  ? 'var(--rood)'
                  : undefined,
            }}
          >
            <span>
              {p.emoji} <strong>{p.naam}</strong>
              <span className="klein zacht"> · bood {bod}</span>
            </span>
            <span className="klein">
              {won
                ? bod > pot
                  ? 'te veel geboden'
                  : 'goede deal'
                : kreeg > 0
                  ? `drinkt ${ctx.slokKort(kreeg)}`
                  : '—'}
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
