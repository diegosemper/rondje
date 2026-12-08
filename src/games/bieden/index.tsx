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

   BIJ GELIJKSPEL WORDT ER DOORGEBODEN. Zitten twee mensen op hetzelfde hoogste
   bod, dan komt dat in beeld en moeten zij allebei hoger. De rest is uit de
   race en kijkt toe; hun bod blijft geheim tot het eind. Dat gaat door tot er
   één bovenaan staat.

   Doorbieden kost niemand iets behalve de winnaar. Dat is met opzet: de straf
   van een gelijkspel is dat je uiteindelijk meer drinkt dan je van plan was,
   niet dat je drinkt voor een pot die je niet krijgt.

   ÉÉN UITWEG MOET ER ZIJN. Staan ze gelijk op de bovengrens, dan is er geen
   hoger bod mogelijk. Dan drinken ze allebei dat bod en gaat de pot weg. Dat is
   de enige manier waarop de pot niet uitgedeeld wordt, en het gebeurt alleen
   als de hele top all-in ging.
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
  /** wie er nu moet bieden; bij doorbieden alleen wie gelijk stond */
  bieders: string[]
  /** het laagste bod dat nu nog mag */
  minBod: number
  /** waarop er gelijk gestaan werd; 0 zolang dat niet gebeurd is */
  gelijkOp: number
  /** hoe vaak er deze ronde al doorgeboden is */
  doorgeboden: number
  /** wie er in deze biedronde al geboden heeft; het bod zelf blijft geheim */
  geboden: string[]
  /** pas in de uitslag gevuld: wat iedereen uiteindelijk bood */
  biedingen: Record<string, number>
  /** wie de pot mag verdelen; null als niemand hem kreeg */
  winnaar: string | null
  /** de uid's die vastliepen op de bovengrens */
  vastgelopen: string[]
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
  s.bieders = ctx.spelers.map((p) => p.uid)
  s.minBod = 0
  s.gelijkOp = 0
  s.doorgeboden = 0
  s.geboden = []
  s.biedingen = {}
  s.winnaar = null
  s.vastgelopen = []
  s.verdeeld = {}
  s._geheim.biedingen = {}
}

/**
 * Alles omdraaien, of nog een biedronde beginnen.
 *
 * Pas als iedereen die moest bieden geboden heeft. Zou het per bod gaan, dan
 * zag wie laat is al wat er geboden werd en hoefde hij alleen nog één hoger.
 */
function onthul(s: BiedState, ctx: SpelContext) {
  const volgorde = ctx.spelers.map((p) => p.uid)

  // Wie de lobby verlaten heeft, doet niet meer mee aan de uitslag.
  const inzet = Object.entries(s._geheim.biedingen).filter(([uid]) => volgorde.includes(uid))
  if (inzet.length === 0) {
    s.pot = s._geheim.pot
    s.winnaar = null
    s.fase = 'uitslag'
    return
  }

  let hoogste = -1
  for (const [, n] of inzet) hoogste = Math.max(hoogste, n)
  const top = inzet.filter(([, n]) => n === hoogste).map(([uid]) => uid)

  /* ── Eén bovenaan: die wint ── */
  if (top.length === 1) {
    s.biedingen = Object.fromEntries(inzet)
    s.pot = s._geheim.pot
    s.winnaar = top[0]
    if (hoogste > 0) ctx.drink(s.winnaar, hoogste, `hoogste bod van ${hoogste}`)
    ctx.log(
      `${ctx.naam(s.winnaar)} bood ${hoogste} — er zat ${s.pot} in de pot.` +
        (hoogste > s.pot ? ' Mis gegokt.' : ''),
    )
    s.fase = 'verdelen'
    return
  }

  /* ── Gelijk op de bovengrens: niemand kan hoger, de pot gaat weg ── */
  if (hoogste >= s.potMax) {
    s.biedingen = Object.fromEntries(inzet)
    s.pot = s._geheim.pot
    s.winnaar = null
    s.vastgelopen = top
    for (const uid of top) ctx.drink(uid, hoogste, `gelijk op het maximum van ${hoogste}`)
    ctx.log(
      `${top.map((u) => ctx.naam(u)).join(' en ')} zaten allebei op ${hoogste}, ` +
        `het maximum. Niemand kan hoger, dus de pot van ${s.pot} gaat weg.`,
    )
    s.fase = 'uitslag'
    return
  }

  /* ── Gelijkspel: alleen de top biedt opnieuw, en hoger ── */
  s.gelijkOp = hoogste
  s.doorgeboden++
  s.bieders = top
  s.minBod = hoogste + 1
  s.geboden = []
  for (const uid of top) {
    delete s._geheim.biedingen[uid]
    ctx.wisPrive(uid)
  }
  ctx.log(
    `${top.map((u) => ctx.naam(u)).join(' en ')} boden allebei ${hoogste}. ` +
      `Zij moeten hoger.`,
  )
}

export const bieden: GameModule<BiedState> = {
  id: 'bieden',
  naam: 'Blind Bieden',
  uitleg: 'Bied geheim op een pot die je niet ziet. Hoogste bod drinkt zijn bod en deelt uit.',
  regels: [
    'Er staat een pot op tafel, maar je weet niet hoe groot.',
    'Bied tegelijk en geheim: hoeveel drink je zelf om die pot te mogen uitdelen?',
    'Hoogste bod wint, drinkt zijn bod en deelt de pot uit. Soms is dat een slechte deal.',
    'Zelfde hoogste bod? Dan moeten die twee hoger, tot er één bovenaan staat.',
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
      bieders: [],
      minBod: 0,
      gelijkOp: 0,
      doorgeboden: 0,
      geboden: [],
      biedingen: {},
      winnaar: null,
      vastgelopen: [],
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
      // Wie uit de race is mag niet meer meebieden.
      if (!s.bieders.includes(actie.uid)) return
      if (s.geboden.includes(actie.uid)) return

      /*
       * Dit komt van een telefoon, dus narekenen. Onder het minimum mag niet
       * (bij doorbieden moet je echt hoger), en boven de bovengrens ook niet:
       * daarboven drink je gegarandeerd meer dan er in de pot kan zitten en is
       * het geen keuze meer maar een fout.
       */
      const bod = Number(actie.payload?.bod)
      if (!Number.isInteger(bod) || bod < s.minBod || bod > s.potMax) return

      s._geheim.biedingen[actie.uid] = bod
      s.geboden.push(actie.uid)
      // Alleen jij ziet je eigen bod, zodat je het niet per ongeluk weggeeft.
      ctx.zetPrive(actie.uid, { bod })

      // Wie weg is houdt de ronde niet op.
      const teGaan = s.bieders.filter((u) => volgorde.includes(u))
      const binnen = s.geboden.filter((u) => volgorde.includes(u))
      if (binnen.length < teGaan.length) return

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
    /*
     * De sleutel zet het biedscherm per biedronde opnieuw op. Zonder dat blijft
     * de teller op je vorige bod staan: na een gelijkspel zie je dan een bod
     * dat niet meer mag, en in een nieuwe ronde begin je niet meer bij nul.
     */
    if (s.fase === 'bieden') {
      return <Bieden key={`${s.ronde}-${s.doorgeboden}`} s={s} ctx={ctx} />
    }
    if (s.fase === 'verdelen') return <Verdelen s={s} ctx={ctx} />
    return <Uitslag s={s} ctx={ctx} />
  },
}

function Kop({ s, ctx }: { s: BiedState; ctx: KijkContext }) {
  return (
    <div className="balk">
      <span className="kop-klein">
        Ronde {s.ronde}/{RONDES}
        {s.doorgeboden > 0 ? ` · ${s.doorgeboden}e keer` : ''}
      </span>
      <span className="kop-klein">
        {s.pot === null ? `pot ${POT_MIN}–${s.potMax}` : `pot ${ctx.slokKort(s.pot)}`}
      </span>
    </div>
  )
}

/** De melding dat er gelijk gestaan werd. Staat bij iedereen in beeld. */
function GelijkMelding({ s, ctx }: { s: BiedState; ctx: KijkContext }) {
  if (s.gelijkOp <= 0) return null
  const namen = s.bieders.map((u) => ctx.naam(u)).join(' en ')

  return (
    <Kaartje style={{ borderColor: 'var(--rood)' }}>
      <div className="balk">
        <strong>Zelfde bod!</strong>
        <span className="klein" style={{ color: 'var(--rood)' }}>
          allebei {s.gelijkOp}
        </span>
      </div>
      <div className="klein zacht" style={{ marginTop: 2 }}>
        {namen} boden hetzelfde. Zij moeten hoger — minstens {s.minBod}.
      </div>
    </Kaartje>
  )
}

function Bieden({ s, ctx }: { s: BiedState; ctx: KijkContext }) {
  // Begint op het minimum; de sleutel in View zet dit per biedronde opnieuw.
  const [bod, zetBod] = useState(s.minBod)

  const ikDoeMee = s.bieders.includes(ctx.ik)
  const ikKlaar = s.geboden.includes(ctx.ik)
  const mijnBod: number | undefined = ctx.prive?.bod

  /* ── Je bent uit de race: alleen kijken ── */
  if (!ikDoeMee) {
    return (
      <>
        <Kop s={s} ctx={ctx} />
        <div className="midden" style={{ gap: 10 }}>
          <GelijkMelding s={s} ctx={ctx} />
          <div style={{ fontSize: 50 }}>🍿</div>
          <h2 style={{ textAlign: 'center', margin: 0 }}>Jij bent uit de race</h2>
          <div className="klein zacht" style={{ textAlign: 'center', maxWidth: 320 }}>
            Jouw bod blijft geheim tot het eind. Zij bieden tegen elkaar op.
          </div>
          <SpelerBalk spelers={ctx.spelers} actief={s.geboden} />
        </div>
      </>
    )
  }

  if (ikKlaar) {
    return (
      <>
        <Kop s={s} ctx={ctx} />
        <div className="midden" style={{ gap: 10 }}>
          <GelijkMelding s={s} ctx={ctx} />
          <div style={{ fontSize: 50 }}>🤫</div>
          <h2 style={{ textAlign: 'center' }}>
            Je bood {mijnBod !== undefined ? ctx.slok(mijnBod) : '—'}
          </h2>
          <div className="klein zacht" style={{ textAlign: 'center', maxWidth: 320 }}>
            Niemand ziet iets tot de laatste geboden heeft. Dan pas gaat ook de pot open.
          </div>
          <SpelerBalk spelers={ctx.spelers} actief={s.geboden} />
        </div>
      </>
    )
  }

  const vast = bod >= s.potMax && s.minBod >= s.potMax

  return (
    <>
      <Kop s={s} ctx={ctx} />

      <div className="midden" style={{ gap: 6 }}>
        <GelijkMelding s={s} ctx={ctx} />

        {s.gelijkOp <= 0 && (
          <Kaartje style={{ textAlign: 'center', borderColor: 'var(--goud)' }}>
            <div className="kop-klein">In de pot zit</div>
            <div style={{ fontSize: 30, fontWeight: 800, color: 'var(--goud)' }}>
              {POT_MIN} – {s.potMax}
            </div>
            <div className="klein zacht">en je weet niet hoeveel</div>
          </Kaartje>
        )}

        <div className="kop-klein" style={{ marginTop: 6 }}>
          Jouw bod
        </div>
        <div className="reusachtig" style={{ fontSize: 'clamp(40px,14vw,72px)' }}>
          {bod}
        </div>
        <div className="klein zacht" style={{ textAlign: 'center', maxWidth: 320 }}>
          {vast
            ? `Je zit op het maximum van ${s.potMax}. Komt de ander hier ook, dan drinken` +
              ' jullie allebei en gaat de pot weg.'
            : 'Zoveel drink je zelf als je het hoogste bod hebt. Daarna deel je de pot uit —' +
              ' hoe groot die ook blijkt.'}
        </div>
        <SpelerBalk spelers={ctx.spelers} actief={s.geboden} />
      </div>

      <div className="onderaan">
        <div className="rij">
          <GroteKnop
            kleur="leeg"
            enorm
            uit={bod <= s.minBod}
            bijTik={() => {
              tril(8)
              zetBod(Math.max(s.minBod, bod - 1))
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
  const vast = s.vastgelopen.length > 0
  const vastBod = vast ? (s.biedingen[s.vastgelopen[0]] ?? 0) : 0

  const rij = ctx.spelers
    .map((p) => ({
      p,
      bod: s.biedingen[p.uid] ?? 0,
      kreeg: s.verdeeld[p.uid] ?? 0,
      won: s.winnaar === p.uid,
      liepVast: s.vastgelopen.includes(p.uid),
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
            : vast
              ? `Allebei op ${vastBod} — de pot gaat weg`
              : 'Niemand won de pot'}
        </h2>
        {!s.winnaar && (
          <div className="klein zacht" style={{ textAlign: 'center', maxWidth: 320 }}>
            {vast
              ? 'Op het maximum kan niemand hoger bieden. Gedronken voor niets.'
              : 'Volgende ronde een nieuwe pot.'}
          </div>
        )}
        {s.doorgeboden > 0 && (
          <div className="klein zacht" style={{ textAlign: 'center' }}>
            {s.doorgeboden}x doorgeboden
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
        {rij.map(({ p, bod, kreeg, won, liepVast }) => (
          <div
            key={p.uid}
            className="kaartje balk"
            style={{
              borderColor: won
                ? bod > pot
                  ? 'var(--goud)'
                  : 'var(--groen)'
                : liepVast || kreeg > 0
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
                : liepVast
                  ? 'liep vast'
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
