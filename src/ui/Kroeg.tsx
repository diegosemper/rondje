import { useMemo } from 'react'

/* ─────────────────────────────────────────────────────────────
   De kerstachtergrond van het beginscherm.

   Dennengroen, een warme gloed van boven, donkere randen en een slinger
   lampjes langs de bovenrand die om de beurt oplichten. Allemaal met
   verlopen en vormpjes gemaakt, zonder plaatjes: dat laadt meteen en past
   zich aan elk scherm aan.

   De sneeuw zit hier niet meer in. Die is een eigen laag geworden die over
   de hele app heen valt, ook boven de panelen — zie ui/Sneeuw.tsx. In de
   achtergrond verdween hij achter het eerste het beste paneel.

   Staat alleen op het start-, lobby- en opstartscherm. De spelschermen
   blijven rustig — daar moet je een kaart kunnen aflezen.

   De naam is blijven staan van de kroegversie die hier eerst stond; het is
   nog steeds dezelfde kamer, alleen versierd.
   ───────────────────────────────────────────────────────────── */

const LAMPJES = 13

/** Rood, goud, groen en een enkele witte. Zoals een echte slinger. */
const LAMPKLEUREN = ['#ff5a4e', '#ffd166', '#4fd98a', '#fff3d4']

export function Kroeg() {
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
    </div>
  )
}
