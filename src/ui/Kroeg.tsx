import { useMemo } from 'react'

/* ─────────────────────────────────────────────────────────────
   De kerstachtergrond van het beginscherm.

   Dennengroen, een slinger lampjes langs de bovenrand die om de beurt
   oplichten, en sneeuw die traag naar beneden dwarrelt. Allemaal met
   verlopen en vormpjes gemaakt, zonder plaatjes: dat laadt meteen en past
   zich aan elk scherm aan.

   Staat alleen op het start-, lobby- en opstartscherm. De spelschermen
   blijven rustig — daar moet je een kaart kunnen aflezen.

   De naam is blijven staan van de kroegversie die hier eerst stond; het is
   nog steeds dezelfde kamer, alleen versierd.
   ───────────────────────────────────────────────────────────── */

const VLOKKEN = 26
const LAMPJES = 13

/** Rood, goud, groen en een enkele witte. Zoals een echte slinger. */
const LAMPKLEUREN = ['#ff5a4e', '#ffd166', '#4fd98a', '#fff3d4']

export function Kroeg() {
  const vlokken = useMemo(
    () =>
      Array.from({ length: VLOKKEN }, (_, i) => ({
        id: i,
        links: Math.random() * 100,
        maat: 4 + Math.random() * 9,
        duur: 14 + Math.random() * 16,
        wacht: -Math.random() * 26,
      })),
    [],
  )

  const lampjes = useMemo(
    () =>
      Array.from({ length: LAMPJES }, (_, i) => ({
        id: i,
        kleur: LAMPKLEUREN[i % LAMPKLEUREN.length],
        // Niet allemaal tegelijk aan: dat is een knipperende kerstboom, geen
        // slinger. Een halve seconde verschil per lampje loopt mooi door.
        wacht: -(i * 0.47),
        // Het snoer hangt door, dus de lampjes in het midden zitten lager.
        zak: Math.round(Math.sin((i / (LAMPJES - 1)) * Math.PI) * 7),
      })),
    [],
  )

  return (
    <div className="kroeg" aria-hidden="true">
      <div className="slinger">
        {lampjes.map((l) => (
          <span
            key={l.id}
            className="lampje"
            style={
              {
                '--lamp': l.kleur,
                marginTop: l.zak,
                animationDelay: `${l.wacht}s`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {vlokken.map((v) => (
        <span
          key={v.id}
          className="vlek"
          style={{
            left: `${v.links}%`,
            width: v.maat,
            height: v.maat,
            animationDuration: `${v.duur}s`,
            animationDelay: `${v.wacht}s`,
          }}
        />
      ))}
    </div>
  )
}
