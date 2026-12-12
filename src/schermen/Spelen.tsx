import { useEffect, useMemo, useState } from 'react'
import type { Kamer, KijkContext } from '../engine/types'
import { geefSpel } from '../engine/registry'
import { berekenSlokken, slokKort, slokTekst } from '../engine/slokken'
import { stopSpel } from '../net/hostLoop'
import { stuurActie, zetGedronken, zetSkip } from '../net/kamer'
import { useNu } from '../net/useKamer'
import { GroteKnop, Kaartje } from '../ui/Basis'
import { DrinkPauze } from '../ui/DrinkScherm'
import { PowerupChip } from '../ui/Powerup'
import { meldFout } from '../ui/Fout'

export function Spelen({
  kamer,
  uid,
  prive,
}: {
  kamer: Kamer
  uid: string
  prive: any
}) {
  const nu = useNu(100)
  const code = kamer.meta.code
  const benHost = kamer.meta.hostUid === uid
  const zwaarte = kamer.instelling.zwaarte
  const mod = kamer.spel ? geefSpel(kamer.spel.gameId) : undefined

  const spelers = useMemo(
    () => kamer.volgorde.map((u) => kamer.spelers[u]).filter(Boolean),
    [kamer.volgorde, kamer.spelers],
  )

  const ctx: KijkContext = useMemo(
    () => ({
      ik: uid,
      benIkHost: benHost,
      kamerCode: code,
      spelers,
      zwaarte,
      prive,
      nu,
      stuur: (type, payload) => {
        stuurActie(code, uid, type, payload).catch(meldFout)
      },
      slok: (n) => slokTekst(berekenSlokken(n, zwaarte), zwaarte),
      slokKort: (n) => slokKort(berekenSlokken(n, zwaarte), zwaarte),
      slokAantal: (n) => berekenSlokken(n, zwaarte),
      naam: (u) => kamer.spelers[u]?.naam ?? '?',
      speler: (u) => kamer.spelers[u],
      ik_speler: () => kamer.spelers[uid],
    }),
    [uid, benHost, spelers, zwaarte, prive, nu, code, kamer.spelers],
  )

  // Sommige spellen willen eerst iets laten zien voordat het slokkenscherm
  // eroverheen valt, en dat kan per fase verschillen. Zonder zo'n spel is de
  // vertraging 0 en verandert er niets: `toonGate` is dan meteen waar, zonder
  // tussenliggend beeld.
  //
  // De stand verandert niet zolang het slokkenscherm openstaat — het spel ligt
  // dan stil — dus dit getal blijft staan zodra de pauze eenmaal begonnen is.
  const wacht = mod?.drinkVertraging?.(kamer.spel?.state) ?? 0
  // Op `sinds` en niet op de id: komen er slokken bij tijdens een lopende
  // pauze, dan krijgt de pauze een nieuwe id maar houdt hij zijn `sinds`. Op de
  // id sloeg de vertraging dan opnieuw toe, verdween het slokkenscherm even en
  // kwam het terug — precies het wegflitsen.
  const gateId = kamer.drinkgate ? String(kamer.drinkgate.sinds) : null
  const [gateKlaar, zetGateKlaar] = useState<string | null>(null)

  useEffect(() => {
    if (!gateId || wacht <= 0) return
    const id = setTimeout(() => zetGateKlaar(gateId), wacht)
    return () => clearTimeout(id)
  }, [gateId, wacht])

  const toonGate = gateId !== null && (wacht <= 0 || gateKlaar === gateId)

  // Sneeuw uit bij spellen waar je precies moet kijken of mikken. De laag
  // zelf hangt in App en blijft gewoon doorvallen; we zetten hem hier alleen
  // even uit met een klasse op de body. Bij het verlaten van het spelscherm
  // gaat de klasse er weer af, ook als je halverwege wegklikt.
  const magSneeuwen = mod?.sneeuw !== false
  useEffect(() => {
    if (magSneeuwen) return
    document.body.classList.add('geen-sneeuw')
    return () => document.body.classList.remove('geen-sneeuw')
  }, [magSneeuwen])

  const skipStemmen = Object.keys(kamer.skip).filter((u) => kamer.spelers[u]).length
  const ikGeskipt = !!kamer.skip[uid]
  const nodig = Math.floor(spelers.length / 2) + 1

  if (!mod || !kamer.spel) {
    return (
      <div className="scherm">
        <Kaartje>Spel niet gevonden.</Kaartje>
        {benHost && (
          <GroteKnop kleur="goud" bijTik={() => stopSpel(kamer).catch(meldFout)}>
            Kies iets anders
          </GroteKnop>
        )}
      </div>
    )
  }

  // Er wordt gedronken: het spel ligt stil. Bewust vóór het spelscherm, zodat
  // aftelklokken in het spel niet doorlopen terwijl iedereen zit te drinken.
  if (kamer.drinkgate && toonGate) {
    return (
      <DrinkPauze
        gate={kamer.drinkgate}
        ik={uid}
        spelers={spelers}
        zwaarte={zwaarte}
        benIkHost={benHost}
        bijGedronken={() => zetGedronken(code, uid).catch(meldFout)}
        bijDoorgaan={() => {
          // Iemand is even weg. De host kan de boel weer aanzwengelen door
          // namens de achterblijvers te bevestigen.
          for (const u of Object.keys(kamer.drinkgate!.wachtOp)) {
            zetGedronken(code, u).catch(meldFout)
          }
        }}
      />
    )
  }

  return (
    <div className="scherm">
      <div className="balk">
        <span className="kop-klein">{mod.naam}</span>
        <PowerupChip kamer={kamer} uid={uid} />
        <button
          className={`knop klein ${ikGeskipt ? 'goud' : 'leeg'}`}
          onClick={() => zetSkip(code, uid, !ikGeskipt).catch(meldFout)}
        >
          {benHost
            ? 'Skip ⏭'
            : ikGeskipt
              ? `Skip ${skipStemmen}/${nodig}`
              : `Skip ⏭ ${skipStemmen > 0 ? `${skipStemmen}/${nodig}` : ''}`}
        </button>
      </div>

      {kamer.spel.klaar ? (
        <>
          <div className="midden">
            <div style={{ fontSize: 64 }}>🏁</div>
            <h1>{mod.naam} is klaar</h1>
            <div className="zacht">
              {spelers
                .map((s) => ({ s, n: kamer.score[s.uid]?.gedronken ?? 0 }))
                .sort((a, b) => b.n - a.n)
                .slice(0, 3)
                .map(({ s, n }) => `${s.emoji} ${s.naam} ${n}`)
                .join('  ·  ')}
            </div>
          </div>
          <div className="onderaan">
            {benHost ? (
              <GroteKnop kleur="goud" enorm bijTik={() => stopSpel(kamer).catch(meldFout)}>
                Volgende spel
              </GroteKnop>
            ) : (
              <Kaartje style={{ textAlign: 'center' }}>
                <span className="zacht">De host kiest het volgende spel…</span>
              </Kaartje>
            )}
          </div>
        </>
      ) : (
        <mod.View state={kamer.spel.state} ctx={ctx} />
      )}

      {kamer.log.length > 0 && !kamer.spel.klaar && (
        <div className="logboek">
          {kamer.log.slice(-6).map((r) => (
            <div key={r.id}>{r.tekst}</div>
          ))}
        </div>
      )}
    </div>
  )
}
