# Q04 — guidet komforttest og adaptivt træningsområde

Implementeret 9. december 2026. Releasevalidering fremgår af
[opgavelisten](roadmap.md). Q03 er lukket efter Dennis’ accept; Bluetooth-synk
og medhør er ikke ændret.

## Det nye testforløb

1. Syng en selvvalgt, behagelig starttone. Appen registrerer faktisk sunget pitch,
   også mellem klavertoner. Der er ingen reference, som skal rammes, og ingen score.
2. Bekræft **“Did that feel and sound comfortable?”**. Kun brugeren vurderer
   komfort; appen udleder den ikke af lydstyrke, intonation eller stabilitet.
3. Udforsk nedad i små skridt og derefter opad. Hver firesekunders måling viser
   den faktiske stemmebevægelse, retningen, registreret stemme og forløbets tid.
   En valgfri klaverguide ligger omtrent en halvtone længere i retningen.
4. Bekræft hver ny grænse, prøv igen eller afslut retningen. Afvisning beholder
   den seneste bekræftede grænse. Stop, baggrundsskift og exit frigiver mikrofonen;
   der gemmes først, når **Use training range** vælges på resultatskærmen.

Målingen accepterer glid og afvigelse fra klaverguiden. Den kræver mindst ét sekund
med aflæselig pitch og finder lokalt understøttede punkter i vinduer på cirka et
halvt sekund. Korte spidser, duplikerede frames, større oktavspring og uaflæselig
lyd skaber ingen ny grænse. En måling kan højst flytte den bekræftede grænse tre
halvtoner og skal flytte den mindst 0,15 halvtone i den ønskede retning. Dette er
kontrol af målegrundlag og skridtstørrelse, ikke et krav om ren intonation.

Appens understøttede område er fortsat C2–C6. Målinger uden for området giver en
forklaring om appens grænse, ikke en påstand om brugerens stemme.

## Komfortområde og træningsområde

- Det bekræftede komfortområde gemmes med den faktisk målte, ikke afrundede pitch.
- Ved mindst tre halvtoners komfortområde ligger træningen én halvtone inden
  for hver grænse, derefter afrundet indad til hele klavertoner.
- Smallere områder afrundes kun indad. De udvides aldrig for at opfylde et
  teknisk minimum. Hvis ingen hel tone ligger mellem grænserne, beholdes det
  gamle område, og brugeren kan måle igen.
- Daily, path, frie øvelser og gamle direkte links respekterer træningsområdet.
  For brede øvelser venter; de tre aktive specialspil kræver fortsat syv halvtoners plads.
  Kun påkrævede trin, der passer til området, tæller i kapitelporten. Der uddeles
  ingen medalje for udeladte trin. I meget smalle områder kan færre forskellige
  toneforløb være mulige. Ved enkelttoner kan gentagelser tælle, når alle
  tilgængelige toner er ramt. Se [medaljereglerne](playability-review.md).
- Optjente medaljer og tidligere oplåsninger bevares. For brede øvelser venter
  stadig. Ny medaljeevidens og aktuelle målinger holdes adskilt pr. træningsområde;
  forsøg fra forskellige områder kan ikke samles for at opfylde et medaljekrav.

## Små udvidelser og gentest

På hjemskærmen kan der vises et valgfrit kort mellem træningspas. Det afbryder
ikke det kontinuerlige flow og tilføjer ikke uvarslet højere/lavere måltoner.

- Efter mindst **7 dage og 3 træningsdage** siden sidste bekræftede test/udvidelse
  tilbydes et lille tjek af én grænse. Først nedad, derefter skiftevis op/ned.
- En accepteret måling viser et nyt resultat. Først **Use training range** gemmer
  den nye komfortgrænse og det tilsvarende indvendige træningsområde.
- Afvisning eller **Keep my current range** beholder alle grænser og udsætter
  næste forslag en uge. Exit uden valg ændrer intet.
- Efter **30 dage** siden en fuld test tilbydes en ny fuld test frem for en
  udvidelse. Et kort udvidelsestjek nulstiller ikke denne dato.
- **Remind me next week** udsætter begge slags forslag i **7 dage**.
- Manuelt valg i Settings bevarer tidligere målinger, men pauser udvidelsesforslag
  indtil en ny fuld komforttest. Gentestpåmindelsen kan stadig vises.

Grænser, testdato, seneste ændringsdato og ændringslog gemmes sammen i én atomisk
skrivning i den eksisterende lokale range-post. Historikformat og eksisterende
træningsforsøg bevares. Gamle range-indstillinger virker fortsat uden migration;
komfortprofilen oprettes ved første nye test. Ingen server, login eller push.

## Validering

Enheds- og browsertests dækker glid op/ned, falske toner, spidser/oktavfejl,
lavt signal, appens grænser, afbrydelse, afvist komfort, eksplicit anvendelse,
lagringsfejl, gamle indstillinger, smalle områder, afgrænsede måltoner, bevarede
medaljer, påmindelser og vedvarende udsættelse. Det fulde forløb er prøvet offline
med syntetisk mikrofon. Mobilskærme ved 390 × 844 er gennemgået visuelt, og
layoutbredder på 320, 390 og 1440 pixels kontrolleres automatisk.

Automatiske testinput er ikke en fysisk iPhone-test eller dokumentation af, hvor
behagelig en tone føles. Den vurdering er bevidst overladt til brugeren.
