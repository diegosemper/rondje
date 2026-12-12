import { useMemo } from 'react'

/* ─────────────────────────────────────────────────────────────
   De sneeuw die vóór het scherm valt.

   Dit is één laag die over de hele app heen ligt, boven de kaartjes en de
   knoppen. Dat is het verschil met de vlokken die eerst in de achtergrond
   zaten: die verdwenen achter het eerste het beste paneel en dan zie je er
   niets meer van.

   Hij vangt geen tikken op (pointer-events staat uit in de opmaak), dus je
   kunt er gewoon doorheen drukken.

   Niet elk spel kan hier tegen. In Pijlen, Flappy of Geheugenreeks moet je
   precies kijken en mikken, en dan is bewegend wit in beeld geen sfeer maar
   een handicap. Zulke spellen zetten hem uit met `sneeuw: false`; het
   spelscherm hangt dan de klasse `geen-sneeuw` aan de body en deze laag gaat
   uit. Zie `GameModule.sneeuw` in engine/types.ts.
   ───────────────────────────────────────────────────────────── */

/** Weinig en klein. Het moet sneeuwen, niet stormen op je spelscherm. */
const VLOKKEN = 18

export function Sneeuw() {
  const vlokken = useMemo(
    () =>
      Array.from({ length: VLOKKEN }, (_, i) => ({
        id: i,
        links: Math.random() * 100,
        maat: 3 + Math.random() * 7,
        duur: 13 + Math.random() * 15,
        // Negatief, zodat de eerste vlokken al onderweg zijn op het moment
        // dat je scherm verschijnt. Anders begint het scherm leeg en sneeuwt
        // het pas een halve minuut later echt.
        wacht: -Math.random() * 28,
        // Hoe ver hij opzij waait. Niet allemaal dezelfde kant op.
        drift: Math.round(-30 + Math.random() * 60),
      })),
    [],
  )

  return (
    <div className="sneeuw" aria-hidden="true">
      {vlokken.map((v) => (
        <span
          key={v.id}
          className="vlok"
          style={
            {
              left: `${v.links}%`,
              width: v.maat,
              height: v.maat,
              animationDuration: `${v.duur}s`,
              animationDelay: `${v.wacht}s`,
              '--drift': `${v.drift}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  )
}
