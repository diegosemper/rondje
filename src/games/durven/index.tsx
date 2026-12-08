import { berekenSlokken } from '../../engine/slokken'
import type { Actie, GameModule, KijkContext, SpelContext } from '../../engine/types'
import { GroteKnop, Kaartje, SpelerBalk } from '../../ui/Basis'
import { Verdeler } from '../../ui/Verdeler'
import { OPDRACHTEN } from './opdrachten'

/* ─────────────────────────────────────────────────────────────
   DURVEN OF DRINKEN

   Eén speler per ronde krijgt een opdracht. Doen of drinken.

   WAAROM DE GROEP ERNA STEMT. Zonder stemming is "doen" altijd de goedkoopste
   keuze: je mompelt iets, zegt dat je het gedaan hebt, en klaar. Dus beslist de
   tafel of het genoeg was. Vindt de meerderheid van niet, dan drink je dubbel
   -- meer dan wanneer je meteen voor drinken had gekozen. Dat maakt "doen" een
   gok in plaats van een uitweg.

   Haal je de stemming wél, dan mag je uitdelen. Dat moet er wat tegenover
   staan, anders is meteen drinken bijna altijd de slimste zet.

   DE SPELER ZELF STEMT NIET MEE. Dat hoeft niet uitgelegd te worden, maar wel
   geregeld: met twee spelers is er dan één stem, en dan is de meerderheid
   diegene. Met twee is dit spel dus een duel waarin de ander beslist.
   ───────────────────────────────────────────────────────────── */

const RONDES = 8
/** Wat meteen drinken je kost. */
const STRAF = 4
/** Wat een afgekeurde poging je kost. */
const STRAF_DUBBEL = STRAF * 2
/** Wat je mag uitdelen als de tafel het goedkeurt. */
const BELONING = 3

interface DurfState {
  ronde: number
  fase: 'kiezen' | 'stemmen' | 'verdelen' | 'uitslag'
  /** wie er deze ronde aan de beurt is */
  aanZet: string
  opdracht: string
  /** uid → true als hij het genoeg vond */
  stemmen: Record<string, boolean>
  /** de uitkomst van deze ronde, voor het uitslagscherm */
  uitkomst: 'gedronken' | 'goedgekeurd' | 'afgekeurd' | null
  klaar: boolean
}

/** Wie er deze ronde mag stemmen: iedereen behalve de speler zelf. */
function stemgerechtigd(s: DurfState, ctx: SpelContext | KijkContext): string[] {
  return ctx.spelers.filter((p) => p.uid !== s.aanZet).map((p) => p.uid)
}

function nieuweRonde(s: DurfState, ctx: SpelContext) {
  const volgorde = ctx.spelers.map((p) => p.uid)
  s.fase = 'kiezen'
  s.aanZet = volgorde[(s.ronde - 1) % volgorde.length]
  s.opdracht = ctx.vers('durven-opdrachten', OPDRACHTEN, 1)[0] ?? OPDRACHTEN[0]
  s.stemmen = {}
  s.uitkomst = null
}

export const durven: GameModule<DurfState> = {
  id: 'durven',
  naam: 'Durven of Drinken',
  uitleg: 'Een pittige opdracht: doen of drinken. De tafel beslist of het genoeg was.',
  regels: [
    'Elke ronde krijgt één speler een opdracht.',
    `Doen, of meteen ${STRAF} slokken drinken.`,
    'Doe je het, dan stemt de rest of het genoeg was.',
    `Goedgekeurd: jij deelt ${BELONING} uit. Afgekeurd: ${STRAF_DUBBEL} voor jou.`,
  ],
  minSpelers: 2,
  maxSpelers: 8,
  duur: 'middel',
  tags: ['praten', 'chaos'],
  privescherm: false,

  init(ctx) {
    const s: DurfState = {
      ronde: 1,
      fase: 'kiezen',
      aanZet: '',
      opdracht: '',
      stemmen: {},
      uitkomst: null,
      klaar: false,
    }
    nieuweRonde(s, ctx)
    return s
  },

  reduce(s, actie: Actie, ctx) {
    const volgorde = ctx.spelers.map((p) => p.uid)

    if (s.fase === 'kiezen' && actie.type === 'drink') {
      if (actie.uid !== s.aanZet) return
      ctx.drink(s.aanZet, STRAF, 'durfde niet')
      ctx.log(`${ctx.naam(s.aanZet)} koos drinken.`)
      s.uitkomst = 'gedronken'
      s.fase = 'uitslag'
      return
    }

    if (s.fase === 'kiezen' && actie.type === 'gedaan') {
      if (actie.uid !== s.aanZet) return
      s.fase = 'stemmen'
      return
    }

    if (s.fase === 'stemmen' && actie.type === 'stem') {
      if (actie.uid === s.aanZet) return
      if (!volgorde.includes(actie.uid)) return
      if (actie.uid in s.stemmen) return

      s.stemmen[actie.uid] = !!actie.payload?.genoeg

      const kiezers = stemgerechtigd(s, ctx)
      if (Object.keys(s.stemmen).length < kiezers.length) return

      const voor = Object.values(s.stemmen).filter(Boolean).length
      const tegen = Object.values(s.stemmen).length - voor

      /*
       * Gelijkspel is in het voordeel van de speler. Hij heeft iets gedaan; dan
       * hoort twijfel van de tafel hem niet dubbel te laten drinken.
       */
      if (voor >= tegen) {
        s.uitkomst = 'goedgekeurd'
        ctx.log(`De tafel keurt het goed — ${voor} voor, ${tegen} tegen.`)
        s.fase = 'verdelen'
        return
      }

      s.uitkomst = 'afgekeurd'
      ctx.drink(s.aanZet, STRAF_DUBBEL, 'poging afgekeurd')
      ctx.log(`Afgekeurd — ${voor} voor, ${tegen} tegen.`)
      s.fase = 'uitslag'
      return
    }

    if (s.fase === 'verdelen' && actie.type === 'verdeel') {
      if (actie.uid !== s.aanZet) return

      const ruw = actie.payload?.verdeling
      if (!ruw || typeof ruw !== 'object') return

      // Narekenen: dit komt van een telefoon, niet van de host.
      const verwacht = berekenSlokken(BELONING, ctx.zwaarte)
      let som = 0
      const schoon: Record<string, number> = {}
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
        ctx.deelUitPrecies(actie.uid, naar, aantal, 'durfde het')
      }
      s.fase = 'uitslag'
      return
    }

    if (s.fase === 'uitslag' && actie.type === 'verder') {
      if (s.ronde >= RONDES) {
        s.klaar = true
        ctx.klaar()
        return
      }
      s.ronde++
      nieuweRonde(s, ctx)
      return
    }
  },

  isKlaar: (s) => s.klaar,

  View({ state: s, ctx }) {
    const ikBenAanZet = s.aanZet === ctx.ik

    return (
      <>
        <div className="balk">
          <span className="kop-klein">
            Ronde {s.ronde}/{RONDES}
          </span>
          <span className="kop-klein">{ctx.naam(s.aanZet)} is aan zet</span>
        </div>

        {s.fase === 'kiezen' && <Kiezen s={s} ctx={ctx} ikBenAanZet={ikBenAanZet} />}
        {s.fase === 'stemmen' && <Stemmen s={s} ctx={ctx} ikBenAanZet={ikBenAanZet} />}
        {s.fase === 'verdelen' && <Verdelen s={s} ctx={ctx} ikBenAanZet={ikBenAanZet} />}
        {s.fase === 'uitslag' && <Uitslag s={s} ctx={ctx} />}
      </>
    )
  },
}

function Opdracht({ s }: { s: DurfState }) {
  return (
    <Kaartje style={{ borderColor: 'var(--goud)' }}>
      <div className="kop-klein" style={{ marginBottom: 4 }}>
        De opdracht
      </div>
      <div style={{ fontSize: 19, lineHeight: 1.3 }}>{s.opdracht}</div>
    </Kaartje>
  )
}

function Kiezen({
  s,
  ctx,
  ikBenAanZet,
}: {
  s: DurfState
  ctx: KijkContext
  ikBenAanZet: boolean
}) {
  return (
    <>
      <div className="midden" style={{ gap: 12 }}>
        <Opdracht s={s} />
        {!ikBenAanZet && (
          <div className="klein zacht" style={{ textAlign: 'center' }}>
            {ctx.naam(s.aanZet)} beslist. Daarna mag jij stemmen of het genoeg was.
          </div>
        )}
      </div>

      <div className="onderaan">
        {ikBenAanZet ? (
          <div className="rij">
            <GroteKnop kleur="leeg" enorm bijTik={() => ctx.stuur('drink')}>
              Drinken ({ctx.slokKort(STRAF)})
            </GroteKnop>
            <GroteKnop kleur="goud" enorm bijTik={() => ctx.stuur('gedaan')}>
              Gedaan!
            </GroteKnop>
          </div>
        ) : (
          <Kaartje style={{ textAlign: 'center' }}>
            <span className="zacht">Wachten op {ctx.naam(s.aanZet)}…</span>
          </Kaartje>
        )}
      </div>
    </>
  )
}

function Stemmen({
  s,
  ctx,
  ikBenAanZet,
}: {
  s: DurfState
  ctx: KijkContext
  ikBenAanZet: boolean
}) {
  const alGestemd = ctx.ik in s.stemmen
  const kiezers = stemgerechtigd(s, ctx)

  return (
    <>
      <div className="midden" style={{ gap: 12 }}>
        <Opdracht s={s} />
        <h2 style={{ textAlign: 'center', margin: 0 }}>Was dat genoeg?</h2>
        <SpelerBalk spelers={ctx.spelers} actief={Object.keys(s.stemmen)} />
        <div className="klein zacht">
          {Object.keys(s.stemmen).length}/{kiezers.length} gestemd
        </div>
      </div>

      <div className="onderaan">
        {ikBenAanZet ? (
          <Kaartje style={{ textAlign: 'center' }}>
            <span className="zacht">De tafel beslist. Jij stemt niet mee.</span>
          </Kaartje>
        ) : alGestemd ? (
          <Kaartje style={{ textAlign: 'center' }}>
            <span className="zacht">Je stem staat vast — wachten op de rest</span>
          </Kaartje>
        ) : (
          <div className="rij">
            <GroteKnop
              kleur="rood"
              enorm
              bijTik={() => ctx.stuur('stem', { genoeg: false })}
            >
              Te zwak
            </GroteKnop>
            <GroteKnop
              kleur="groen"
              enorm
              bijTik={() => ctx.stuur('stem', { genoeg: true })}
            >
              Genoeg
            </GroteKnop>
          </div>
        )}
      </div>
    </>
  )
}

function Verdelen({
  s,
  ctx,
  ikBenAanZet,
}: {
  s: DurfState
  ctx: KijkContext
  ikBenAanZet: boolean
}) {
  return (
    <>
      {ikBenAanZet ? (
        <div className="onderaan">
          <Verdeler
            key={`${s.ronde}-${ctx.ik}`}
            totaal={ctx.slokAantal(BELONING)}
            ctx={ctx}
            titel={`Goedgekeurd — verdeel ${ctx.slok(BELONING)}`}
            bijKlaar={(verdeling) => ctx.stuur('verdeel', { verdeling })}
          />
        </div>
      ) : (
        <div className="midden" style={{ gap: 10 }}>
          <div style={{ fontSize: 50 }}>✅</div>
          <h2 style={{ textAlign: 'center' }}>Goedgekeurd</h2>
          <div className="klein zacht" style={{ textAlign: 'center' }}>
            {ctx.naam(s.aanZet)} verdeelt {ctx.slok(BELONING)}.
          </div>
        </div>
      )}
    </>
  )
}

function Uitslag({ s, ctx }: { s: DurfState; ctx: KijkContext }) {
  const tekst =
    s.uitkomst === 'gedronken'
      ? `${ctx.naam(s.aanZet)} durfde niet en dronk ${ctx.slok(STRAF)}.`
      : s.uitkomst === 'afgekeurd'
        ? `De tafel vond het te zwak. ${ctx.slok(STRAF_DUBBEL)} voor ${ctx.naam(s.aanZet)}.`
        : `${ctx.naam(s.aanZet)} kwam ermee weg en deelde uit.`

  const teken = s.uitkomst === 'goedgekeurd' ? '😎' : s.uitkomst === 'afgekeurd' ? '💀' : '🍺'

  return (
    <>
      <div className="midden" style={{ gap: 12 }}>
        <div style={{ fontSize: 56 }}>{teken}</div>
        <h2 style={{ textAlign: 'center', margin: 0 }}>{tekst}</h2>
        <Opdracht s={s} />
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
