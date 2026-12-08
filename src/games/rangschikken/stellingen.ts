/*
 * De stellingen van Rangschikken.
 *
 * ELKE STELLING MOET EEN VOLGORDE OPLEVEREN, geen ja of nee. Dus niet "wie
 * heeft het vaakst gelogen" maar iets waarop je iedereen aan tafel op een rij
 * kunt zetten -- van meest naar minst. Daarom staan ze allemaal in de vorm
 * "van ... naar ...", zodat op het scherm meteen duidelijk is welke kant nummer
 * één is.
 */

export interface Rang {
  /** wat je rangschikt, kort */
  vraag: string
  /** wat nummer één betekent */
  eerste: string
}

export const RANGEN: Rang[] = [
  { vraag: 'Wie gaat als eerste trouwen?', eerste: 'als eerste' },
  { vraag: 'Wie wordt het snelst dronken?', eerste: 'het snelst' },
  { vraag: 'Wie heeft de meest verdachte zoekgeschiedenis?', eerste: 'het meest verdacht' },
  { vraag: 'Wie zou het langst overleven zonder telefoon?', eerste: 'het langst' },
  { vraag: 'Wie wordt het snelst verliefd?', eerste: 'het snelst' },
  { vraag: 'Wie kan het slechtst een geheim bewaren?', eerste: 'het slechtst' },
  { vraag: 'Wie zou als eerste rijk worden?', eerste: 'als eerste' },
  { vraag: 'Wie is het vaakst te laat?', eerste: 'het vaakst' },
  { vraag: 'Wie zou als eerste in de cel belanden?', eerste: 'als eerste' },
  { vraag: 'Wie liegt het beste?', eerste: 'het beste' },
  { vraag: 'Wie heeft de meeste ongelezen berichten?', eerste: 'het meest' },
  { vraag: 'Wie durft het minst nee te zeggen?', eerste: 'het minst' },
  { vraag: 'Wie zou als eerste huilen bij een film?', eerste: 'als eerste' },
  { vraag: 'Wie praat het meest over zichzelf?', eerste: 'het meest' },
  { vraag: 'Wie is het snelst beledigd?', eerste: 'het snelst' },
  { vraag: 'Wie zou het best overleven in de wildernis?', eerste: 'het best' },
  { vraag: 'Wie heeft de slechtste smaak in muziek?', eerste: 'de slechtste' },
  { vraag: 'Wie flirt het meest zonder het te merken?', eerste: 'het meest' },
  { vraag: 'Wie zou als eerste zijn eigen bedrijf verliezen?', eerste: 'als eerste' },
  { vraag: 'Wie heeft het vaakst spijt de volgende ochtend?', eerste: 'het vaakst' },
  { vraag: 'Wie is het meest verslaafd aan zijn telefoon?', eerste: 'het meest' },
  { vraag: 'Wie zou als eerste alles opbiechten na twee glazen?', eerste: 'als eerste' },
  { vraag: 'Wie kan het slechtst tegen zijn verlies?', eerste: 'het slechtst' },
  { vraag: 'Wie durft als eerste de dansvloer op?', eerste: 'als eerste' },
  { vraag: 'Wie geeft het meest geld aan onzin?', eerste: 'het meest' },
  { vraag: 'Wie zou het langst zwijgen na een ruzie?', eerste: 'het langst' },
  { vraag: 'Wie is het meest afhankelijk van zijn moeder?', eerste: 'het meest' },
  { vraag: 'Wie heeft de raarste gewoonte voor het slapen?', eerste: 'de raarste' },
  { vraag: 'Wie zou als eerste zijn relatie verpesten?', eerste: 'als eerste' },
  { vraag: 'Wie is het slechtst in plannen?', eerste: 'het slechtst' },
  { vraag: 'Wie zou als eerste zijn vriend verraden voor geld?', eerste: 'als eerste' },
  { vraag: 'Wie denkt het meest na over wat anderen vinden?', eerste: 'het meest' },
  { vraag: 'Wie lacht het hardst om zijn eigen grap?', eerste: 'het hardst' },
  { vraag: 'Wie heeft de meest beschamende foto op zijn telefoon?', eerste: 'de meest' },
  { vraag: 'Wie zou het snelst opgeven bij een ruzie?', eerste: 'het snelst' },
  { vraag: 'Wie is het gevaarlijkst met vier bier op?', eerste: 'het gevaarlijkst' },
  { vraag: 'Wie zou als eerste iemands dagboek lezen?', eerste: 'als eerste' },
  { vraag: 'Wie heeft het meest schuldgevoel over niets?', eerste: 'het meest' },
  { vraag: 'Wie zou als laatste wakker worden bij brand?', eerste: 'als laatste' },
  { vraag: 'Wie overdrijft zijn verhalen het meest?', eerste: 'het meest' },
  { vraag: 'Wie is het meest bijgelovig?', eerste: 'het meest' },
  { vraag: 'Wie zou als eerste zijn sleutels kwijtraken?', eerste: 'als eerste' },
  { vraag: 'Wie heeft de meeste moeite met opruimen?', eerste: 'het meest' },
  { vraag: 'Wie zou het eerst zijn telefoon stukmaken van woede?', eerste: 'als eerste' },
  { vraag: 'Wie heeft de minst handige timing?', eerste: 'de minst handige' },
  { vraag: 'Wie zou een week in bed kunnen blijven?', eerste: 'het makkelijkst' },
  { vraag: 'Wie vraagt het minst hoe het met je gaat?', eerste: 'het minst' },
  { vraag: 'Wie heeft het meest onverwachte verleden?', eerste: 'het meest' },
  { vraag: 'Wie zou als eerste een tattoo laten zetten die hij niet begrijpt?', eerste: 'als eerste' },
  { vraag: 'Wie kan het beste doen alsof hij iets snapt?', eerste: 'het beste' },
]
