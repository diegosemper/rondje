import type { Actie, GameModule } from '../../engine/types'
import { GroteKnop, Kaartje, SpelerBalk } from '../../ui/Basis'

/* ─────────────────────────────────────────────────────────────
   STELLINGEN

   Een stelling, iedereen kiest tegelijk eens of oneens, en de minderheid
   drinkt. Bij gelijkspel drinkt niemand en mag iedereen doorruziën.

   Simpel gehouden met opzet: dit is het spel dat je ertussendoor speelt
   terwijl er nog iemand bier haalt.
   ───────────────────────────────────────────────────────────── */

const RONDES = 8
const STRAF = 3

/**
 * De stellingen.
 *
 * De minderheid drinkt, dus een stelling is alleen goed als de tafel er
 * ongeveer doormidden over gaat. "Ananas hoort op pizza" is daarvoor prima,
 * maar het levert geen enkel gesprek op — en dat is wel waar je het voor doet.
 *
 * Wat er nu staat splijt een groep van achttien écht: over daten, over wat je
 * partner mag weten, over wat nog kan en wat niet meer. Er zitten een paar
 * onschuldige tussen als adempauze, want acht rondes lang ruzie is ook niks.
 */
const STELLINGEN: string[] = [
  'Je telefoon openlaten voor je partner hoort gewoon.',
  'Na drie dagen niet antwoorden mag je het opgeven.',
  'Op de eerste date betalen is gewoon normaal.',
  'Dronken appjes zijn eerlijker dan nuchtere.',
  'Een ex blijven volgen is gezond.',
  'Je mag de leeftijd van je date rond maken.',
  'Snurken is een goede reden om apart te slapen.',
  'Iedereen heeft een tweede, geheim account.',
  'Vrienden boven familie, altijd.',
  'Een relatie van vier maanden is nog niks.',
  'Je mag je date vragen om een foto van zijn kamer.',
  'Samen douchen is overschat.',
  'De laatste slok uit het glas van iemand anders mag.',
  'Een tattoo van een naam is altijd een fout.',
  'Je mag je telefoon meenemen naar de wc.',
  'Op vakantie gelden andere regels.',
  'Iemand ghosten is soms het vriendelijkste.',
  'In een groepschat alles lezen en nooit reageren is asociaal.',
  'Je beste vriend mag je ex daten.',
  'Zoenen in de club telt niet.',
  'Een voicememo sturen is agressief.',
  'Je mag liegen over hoeveel je gedronken hebt.',
  'Liefdesverdriet duurt precies de helft van de relatie.',
  'Alleen naar de bioscoop gaan is zielig.',
  'Je mag elkaars berichten voorlezen aan vrienden.',
  'Een date in de McDonalds kan prima.',
  'Iedereen heeft wel eens iemands dagboek gelezen.',
  'Twee weken zonder bericht betekent dat het uit is.',
  'Je mag je vriend of vriendin kiezen op basis van hun vrienden.',
  'Een beetje jaloezie moet je gewoon voor jezelf houden.',
  'In bed je telefoon pakken is het einde van de romantiek.',
  'Je mag doen alsof je een serie al hebt gezien.',
  'Elkaar volgen op sociale media is verplicht als je samen bent.',
  'Een slechte kusser kun je niet veranderen.',
  'Je mag een cadeau doorgeven aan iemand anders.',
  'Met je schoenen aan op bed is onvergeeflijk.',
  'Iedereen stalkt de ex van zijn partner.',
  'Je mag een vriend niet uitnodigen omdat hij te veel drinkt.',
  'Een klik voelen is binnen vijf minuten duidelijk.',
  'Bij een scheiding hoort de hond bij wie thuis blijft.',
  'Je mag over je vrienden klagen bij andere vrienden.',
  'Samen een abonnement delen is het echte commitment.',
  'Je mag de rekening splitten tot op de cent.',
  'Een relatie zonder ruzie is verdacht.',
  'Flirten terwijl je bezet bent kan onschuldig zijn.',
  'Je mag iemand blokkeren zonder uitleg.',
  'Verjaardagen vergeten is erger dan te laat komen.',
  'Iedereen heeft een lijstje in zijn hoofd.',
  'Je mag niet daten met iemand uit je vriendengroep.',
  'Een foto van jullie samen als profielfoto is te veel.',
  'Je mag een appje terugnemen voordat het gelezen is.',
  'Alleen eten in een restaurant is dapper, niet zielig.',
  'Je mag je telefoon dempen voor je familie.',
  'Een nacht niet thuiskomen hoeft niemand uit te leggen.',
  'Je mag iemands kleding afkeuren als je samen weggaat.',
  'Op een feestje vertrekken zonder gedag te zeggen mag.',
  'Je mag je vriendengroep een cijfer geven.',
  'Elkaars wachtwoord weten hoort bij vertrouwen.',
  'Je mag een slechte kok nooit laten koken.',
  'Iedereen heeft een appje dat hij nooit heeft durven sturen.',
  'Je telefoon laten zien aan je partner hoort gewoon te kunnen',
  'Vreemdgaan is vreemdgaan, ook als er niets gebeurd is',
  'Zoenen op een feestje telt niet',
  'Je mag je ex blijven volgen op social media',
  'Een relatie zonder seks kan prima werken',
  'Je moet weten hoeveel mensen je partner heeft gehad',
  'Vrienden blijven met je ex kan niet',
  'Iemand ghosten is soms het vriendelijkst',
  'Een open relatie is gedoemd te mislukken',
  'Je mag een date afzeggen via een appje',
  'Wie het uitmaakt hoort te vertrekken uit het huis',
  'Je partner mag je wachtwoorden weten',
  'Seks op de eerste date is prima',
  'Je mag liegen over je verleden als het voorbij is',
  'Flirten met iemand anders is onschuldig',
  'Als je twijfelt moet je het uitmaken',
  'Je mag je vrienden alles vertellen over je relatie',
  'Iemand terugpakken na een breuk is verdiend',
  'Leeftijdsverschil van tien jaar is te veel',
  'Je moet je ouders vertellen wie je date',
  'Nudes versturen is vragen om problemen',
  'Eén keer dronken iets doen telt niet mee',
  'Je mag iemands dagboek lezen als je je zorgen maakt',
  'Jaloers zijn is een teken dat je om iemand geeft',
  'Samenwonen voor je trouwt hoort erbij',
  'Je moet altijd eerlijk zeggen wat je van iemands outfit vindt',
  'Een vriendschap kan nooit meer hetzelfde na een zoen',
  'Je mag je vrienden verbieden met je ex te daten',
  'Het is normaal om je date op te zoeken voordat je gaat',
  'Je moet je partner alles vertellen over je vrijgezellenfeest',
  'Iemand dumpen op zijn verjaardag kan echt niet',
  'Je mag iemand beoordelen op zijn muzieksmaak',
  'Zonder ruzie is een relatie niet echt',
  'Je moet je telefoon weg kunnen leggen aan tafel',
  'Dronken beloftes tellen',
  'Onder de douche plassen is normaal',
  'Je mag dubbelen in een dipsaus',
  'Kerst is overschat',
  'Bellen is beter dan appen',
  'Ananas hoort op pizza',
  'Je mag met sokken in bed',
  'Vakantie in Nederland is prima',
  'Verjaardagsfeestjes bij familie zijn saai',
  'Je moet je bed elke dag opmaken',
  'De film is altijd slechter dan het boek',
  'Series kijken op 1,5 keer snelheid mag',
  // ── tweede lading: nog steeds splijtend, nu over nieuwe dingen ──
  'Een foto van je ex bewaren mag',
  'Je mag je date beoordelen op zijn schoenen',
  'Zoenen met iemand anders in een open relatie is geen vreemdgaan',
  'Je moet je partner vertellen als je verliefd bent op een ander',
  'Een relatie van onder de drie maanden telt niet mee',
  'Je mag een vriend waarschuwen over zijn eigen partner',
  'Seks op de derde date is te laat',
  'Je mag je date googelen voordat je gaat',
  'Vrienden met je ex is prima als het lang geleden is',
  'Een nacht niet thuis komen slapen zonder bericht kan niet',
  'Je partner mag je telefoon pakken zonder te vragen',
  'Wie vreemdgaat op vakantie gaat ook vreemd thuis',
  'Je mag iemand afwijzen zonder uitleg',
  'Een relatie op afstand werkt nooit',
  'Je moet eerlijk zeggen hoeveel je gedronken had',
  'Nudes bewaren na een breuk is niet oké',
  'Je mag je partner verbieden naar een stripclub te gaan',
  'Twee weken ghosten en dan terugkomen kan niet',
  'Je mag doorgaan met flirten als je net single bent',
  'Wie het eerst zoent bepaalt wat het is',
  'Je mag je date meenemen naar een bruiloft als plus één',
  'Een vriendschap overleeft geen one-night stand',
  'Je moet je partner alles over je verleden vertellen',
  'Zoenen met je huisgenoot is altijd een slecht idee',
  'Je mag iemand dumpen via een spraakbericht',
  'Je partner mag je wachtwoord van je telefoon niet weten',
  'Samen een huisdier nemen is zwaarder dan samenwonen',
  'Je mag over je relatie klagen bij je vrienden',
  'Iemand die nooit jaloers is geeft niet genoeg om je',
  'Een date betalen hoort bij degene die uitnodigt',
  'Je mag je ex uitnodigen op je verjaardag',
  'Wie dronken zoent moet het de volgende dag opbiechten',
  'Een relatie zonder ruzie is niet eerlijk',
  'Je mag je partner stalken op social media',
  'Als je het uitmaakt moet je het face to face doen',
  'Je mag met je beste vriend over je seksleven praten',
  'Tien jaar leeftijdsverschil is geen probleem',
  'Wie het langst wacht met appen heeft de macht',
  'Je mag een relatie beginnen met een collega',
  'Op reis gaan met iemand zegt alles over de relatie',
  'Je mag iemand blokkeren zonder iets te zeggen',
  'Het is normaal om je partner te volgen via de locatie',
  'Een vriendengroep hoort te kiezen na een breuk',
  'Je mag je date vragen hoeveel mensen hij heeft gehad',
  'Zoenen op de dansvloer telt niet als flirten',
  'Je mag altijd nee zeggen, ook halverwege',
  'Wie het vaakst sorry zegt verliest de relatie',
  // ── lichtere, als adempauze ──
  'Zingen onder de douche hoort erbij',
  'Je mag eten uit de pan met je handen',
  'Een telefoon op tafel bij het eten kan niet',
  'Discussiëren over het thermostaatje is normaal',
  'Sokken dragen in bed is onvergeeflijk',
  'Je mag je kamer één keer per maand opruimen',
  'Koffie zonder melk is beter',
  'Carnaval is leuker dan oud en nieuw',
  'Je mag je haar zelf knippen',
  'Wie het laatste biertje pakt moet nieuwe halen',
  // ── derde lading ──
  'Je mag een vriend niet meer uitnodigen na één keer wangedrag',
  'Wie het feest organiseert mag bepalen wie er komt',
  'Je moet een cadeau teruggeven als het uitgaat',
  'Dronken iets bekennen telt als het zeggen',
  'Je mag een groepsfoto laten verwijderen waar je niet mooi op staat',
  'Appen tijdens een gesprek is onbeschoft',
  'Je mag iemands telefoon afpakken als hij te dronken is',
  'Wie betaalt bepaalt de muziek',
  'Een vriendschap van tien jaar overleeft alles',
  'Je mag een vriend confronteren met zijn drankgebruik',
  'Iemand uitlachen om zijn exen is gemeen',
  'Je mag over iemands seksleven praten als hij het zelf vertelde',
  'Een geheim doorvertellen aan één persoon is geen verraad',
  'Wie als laatste weggaat moet opruimen',
  'Je mag de huisgenoot van je date niet daten',
  'Op een huisfeest is elke kamer openbaar',
  'Je mag iemand wakker maken voor een goed verhaal',
  'Wie slaapt verliest zijn stem in de groep',
  'Je mag foto\'s maken van iemand die slaapt',
  'Een weddenschap is een weddenschap, ook de volgende dag',
  'Je mag weigeren te drinken zonder uitleg',
  'Wie een ronde weigert hoort er niet bij',
  'Je mag liegen in een drankspel',
  'Een spel stoppen omdat je verliest kan niet',
  'Je mag iemand pushen om mee te doen aan een uitdaging',
  'Wie het hardst lacht om zijn eigen grap is onzeker',
  'Je mag over je werk praten op een feest',
  'Een feest zonder muziek is geen feest',
  'Je mag zonder bericht ergens blijven slapen',
  'Thuiskomen voor middernacht is zonde van de avond',
  'Je mag een taxi delen met iemand die je net kent',
  'Wie de meeste shotjes doet heeft het minst te verbergen',
  'Je mag je eigen drank meenemen naar een feest',
  'Een kater is je eigen schuld en niemand anders zijn probleem',
  'Je mag iemand thuisbrengen die het niet gevraagd heeft',
  'Wie kotst moet naar huis',
  'Je mag een avond afbreken voor iemand anders',
  'Iemand alleen laten op een feest kan nooit',
  'Je mag je date alleen laten om met vrienden te praten',
  'Een goede vriend zegt je wanneer je te ver gaat',
  'Je mag iemand uit een groepsapp zetten zonder uitleg',
  'Wie zijn telefoon niet laat zien heeft iets te verbergen',
  'Je mag screenshots doorsturen',
  'Een gesprek dat is gewist heeft nooit bestaan',
  'Je mag iemand op zijn uiterlijk afwijzen',
  'Complimenten over iemands lijf zijn altijd welkom',
  'Je mag over iemands lengte grappen maken',
  'Wie geen alcohol drinkt mist niets',
  'Je mag iemand voorliegen om hem te beschermen',
  'Een relatie geheimhouden voor de groep kan niet',
  // ── lichter ──
  'Pizza eten met mes en vork is fout',
  'Ketchup hoort in de koelkast',
  'Je mag een boek weggooien',
  'Zomer is beter dan winter',
  'Je mag in bed eten',
  'Een telefoon in de slaapkamer hoort niet',
  'Koffie is beter dan thee',
  'Je mag dezelfde trui drie dagen aan',
  'Hardlopen is zinloos',
  'Elke dag douchen is overdreven',
]

interface StellingState {
  ronde: number
  stellingen: string[]
  _geheim: { keuzes: Record<string, boolean> }
  gedaan: string[]
  uitslag: { eens: string[]; oneens: string[]; gelijk: boolean } | null
  klaar: boolean
}

export const stellingen: GameModule<StellingState> = {
  id: 'stellingen',
  naam: 'Stellingen',
  uitleg: 'Eens of oneens, allemaal tegelijk. De minderheid drinkt.',
  regels: [
    'Er komt een stelling in beeld.',
    'Kies eens of oneens — iedereen tegelijk.',
    'De kleinste groep drinkt.',
    'Gelijkspel? Niemand drinkt, iedereen ruziet door.',
  ],
  minSpelers: 3,
  maxSpelers: 8,
  duur: 'kort',
  tags: ['praten', 'geheim'],
  privescherm: true,

  init(ctx) {
    return {
      ronde: 1,
      stellingen: ctx.vers('stellingen', STELLINGEN, RONDES),
      _geheim: { keuzes: {} },
      gedaan: [],
      uitslag: null,
      klaar: false,
    }
  },

  reduce(s, actie: Actie, ctx) {
    const iedereen = ctx.spelers.map((p) => p.uid)

    if (!s.uitslag && actie.type === 'stem') {
      if (s._geheim.keuzes[actie.uid] !== undefined) return
      s._geheim.keuzes[actie.uid] = !!actie.payload?.eens
      if (!s.gedaan.includes(actie.uid)) s.gedaan.push(actie.uid)
      if (!iedereen.every((u) => s._geheim.keuzes[u] !== undefined)) return

      const eens = iedereen.filter((u) => s._geheim.keuzes[u])
      const oneens = iedereen.filter((u) => !s._geheim.keuzes[u])
      const gelijk = eens.length === oneens.length
      s.uitslag = { eens, oneens, gelijk }

      if (!gelijk) {
        const kleinste = eens.length < oneens.length ? eens : oneens
        for (const uid of kleinste) ctx.drink(uid, STRAF, 'zat in de minderheid')
      } else {
        ctx.log('Precies gelijk — niemand drinkt')
      }
      return
    }

    if (s.uitslag && actie.type === 'verder') {
      if (s.ronde >= RONDES) {
        s.klaar = true
        ctx.wisPrive()
        ctx.klaar()
        return
      }
      s.ronde++
      s._geheim.keuzes = {}
      s.gedaan = []
      s.uitslag = null
      return
    }
  },

  isKlaar: (s) => s.klaar,

  View({ state: s, ctx }) {
    const stelling = s.stellingen[(s.ronde - 1) % s.stellingen.length]
    const ikGedaan = s.gedaan.includes(ctx.ik)

    return (
      <>
        <div className="balk">
          <span className="kop-klein">
            Stelling {s.ronde}/{RONDES}
          </span>
          <span className="kop-klein">
            {s.gedaan.length}/{ctx.spelers.length}
          </span>
        </div>

        <Kaartje style={{ textAlign: 'center' }}>
          <h1 style={{ fontSize: 26 }}>{stelling}</h1>
        </Kaartje>

        {s.uitslag ? (
          <>
            <div className="midden" style={{ gap: 10, alignItems: 'stretch' }}>
              {(['eens', 'oneens'] as const).map((kant) => {
                const uids = kant === 'eens' ? s.uitslag!.eens : s.uitslag!.oneens
                const ander = kant === 'eens' ? s.uitslag!.oneens : s.uitslag!.eens
                const drinkt = !s.uitslag!.gelijk && uids.length < ander.length
                return (
                  <div
                    key={kant}
                    className="kaartje"
                    style={{
                      borderColor: drinkt ? 'var(--rood)' : 'var(--groen)',
                      background: drinkt ? 'var(--rood-donker)' : undefined,
                    }}
                  >
                    <div className="balk">
                      <strong>{kant === 'eens' ? 'EENS' : 'ONEENS'}</strong>
                      <span>
                        {uids.length}
                        {drinkt && ' 🍺'}
                      </span>
                    </div>
                    <div className="klein zacht" style={{ marginTop: 3 }}>
                      {uids.length === 0 ? 'niemand' : uids.map(ctx.naam).join(', ')}
                    </div>
                  </div>
                )
              })}
              {s.uitslag.gelijk && (
                <div className="klein" style={{ textAlign: 'center', color: 'var(--goud)' }}>
                  Precies gelijk — niemand drinkt
                </div>
              )}
            </div>
            <div className="onderaan">
              {ctx.benIkHost ? (
                <GroteKnop kleur="goud" enorm bijTik={() => ctx.stuur('verder')}>
                  {s.ronde >= RONDES ? 'Klaar' : 'Volgende stelling'}
                </GroteKnop>
              ) : (
                <Kaartje style={{ textAlign: 'center' }}>
                  <span className="zacht">Wachten op de host…</span>
                </Kaartje>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="midden" style={{ gap: 10 }}>
              <div style={{ fontSize: 46 }}>{ikGedaan ? '🤫' : '🤔'}</div>
              <SpelerBalk spelers={ctx.spelers} actief={s.gedaan} />
            </div>
            <div className="onderaan">
              {ikGedaan ? (
                <Kaartje style={{ textAlign: 'center' }}>
                  <span className="zacht">Je stem staat vast</span>
                </Kaartje>
              ) : (
                <div className="rij">
                  <GroteKnop kleur="groen" enorm bijTik={() => ctx.stuur('stem', { eens: true })}>
                    Eens
                  </GroteKnop>
                  <GroteKnop kleur="rood" enorm bijTik={() => ctx.stuur('stem', { eens: false })}>
                    Oneens
                  </GroteKnop>
                </div>
              )}
            </div>
          </>
        )}
      </>
    )
  },
}
