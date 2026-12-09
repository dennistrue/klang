# Q04 — guidet komforttest og adaptivt træningsområde

Indarbejdet 9. december 2026 efter Dennis' feedback. **Produktplan, endnu ikke
implementeret.** Den nuværende rangefinder er accepteret som udgangspunkt.
Lydreview Q03 lukkes separat for nu; Bluetooth-medhør skal ikke ændres.

## Formål og testforløb

Find det område, hvor brugeren kan synge med lyd, der føles og lyder behagelig.
Testen må gerne udfordre lidt i små skridt. Den undersøger komfortabel rækkevidde,
ikke evnen til at ramme en reference præcist.

1. Begynd omkring en selvvalgt, behagelig tone, og registrer stemmen.
2. Vis en enkel retning og en levende markør for faktisk sunget tone. Guid
   gradvist nedad og derefter opad; mål under bevægelsen og ved mulige grænser.
   En reference kan hjælpe med retningen, men er ikke et facit, der skal rammes.
3. Ved en ny mulig grænse spørges fx **“Did that feel and sound comfortable?”**
   Brugeren kan bekræfte, prøve igen eller sige, at grænsen er nået. Kun når det
   er behageligt, foreslås forsigtigt et lille skridt længere. Intet krav om at
   fortsætte for at bestå testen.
4. Ved ubehag, stop eller afvist måling beholdes den seneste bekræftede grænse.
   Afslut med et overskueligt resultat og mulighed for at gentage eller anvende
   det. Mikrofon- eller målefejl må ikke fremstå som en begrænsning i stemmen.

Visuel hjælp skal vise **lyd registreret, op/ned, foreløbig grænse og næste
handling**. Ingen intonationsscore, straf for falske toner eller krav om en
bestemt kurve. Komfort bekræftes af brugeren; den kan ikke bevises af lydstyrke,
pitchstabilitet eller en høj øvelsesscore.

## Fra måling til træning

- Gem det bekræftede komfortområde og et særskilt træningsområde med en lille
  indvendig margin ved begge grænser. Øvelsernes måltoner vælges fra det smallere
  område; målte yderpunkter bliver ikke straks standard i alle øvelser.
- Undersøg løbende, om brugeren komfortabelt kan synge lidt længere mod en
  grænse. Gør dette som små, genkendelige udforskningsforsøg med efterfølgende
  komforttjek, ikke som uvarslede sværere måltoner i almindelig træning.
- Udvid kun efter bekræftelse. Træningsområdet kan nærme sig den kendte grænse;
  en ny ydre grænse kræver en ny bekræftet komfortmåling. Både nedre og øvre
  grænse kan undersøges. Manglende pitchpræcision alene er ikke afvisningsgrund.
- Bevar en indvendig margin, når nye grænser accepteres. Afvisning eller skip
  giver ingen straf og ændrer ikke det gemte område.
- Gem testdato og ændringer af grænser/træningsområde. Historik bevares, og et
  ændret toneområde skal fortsat kunne adskilles i sammenligninger over tid.
- Tilbyd fra tid til anden en diskret påmindelse om ny rangetest ved brug af
  appen. Den kan udsættes; der er ikke behov for pushnotifikationer eller login.

## Konkrete hensyn i den eksisterende kode

`measureRangeTone` i [range.ts](../src/core/range.ts) kræver i dag mindst ét sekund
med relativt stabil pitch i en firesekunders optagelse og afviser større
pitchbevægelse med “rather than sliding up or down”. Dette passer ikke til det
nye forløb og skal gentænkes. En kort detektionsspids eller oktavfejl må samtidig
ikke skabe en falsk grænse. Det skal være muligt at få en pålidelig lokal
grænsemåling, selv om resten af optagelsen indeholder bevægelse.

Der skal stadig kunne udledes en troværdig sunget frekvens for at sætte en
tonegrænse: ren baggrundsstøj eller et uaflæseligt signal giver ingen ny måling.
Det er adskilt fra at synge den rigtige tone. En sunget tone mellem to
klavertoner er gyldig evidens; den faktisk sungne frekvens er udgangspunktet.

Den nuværende app kræver mindst syv halvtoners område flere steder. En indvendig
margin kan gøre et ellers accepteret område smallere end dette. Implementeringen
skal håndtere det ved at tilpasse eller udelade for brede øvelser, ikke ved at
udvide brugerens bekræftede grænser for at opfylde et teknisk minimum.

## Afklares ved implementeringen

Den konkrete indvendige margin, små skridts størrelse, krav til gentagen
grænsebekræftelse, hyppigheden af udforskningsforsøg og tidspunktet for gentest er
endnu ikke valgt. De skal være enkle, forsigtige og lette at justere. Afklar også
placeringen af de korte komforttjek i det kontinuerlige træningsflow.

Kontrollér især bevægelse op/ned, accepteret afvigelse fra referencen,
oktavfejl/korte spidser, lavt signal, afbrydelse/gentagelse, afvist komfort,
indvendig margin ved smalt område, alle generatorers grænser og påmindelsers
udsættelse. Dette arbejde er fortsat Q04; ingen af funktionerne er frigivet med
denne planopdatering.
