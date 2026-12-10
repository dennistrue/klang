# I13 — fra spil til færdigheder

Analyse 9. december 2026 af kode ved `ecd52bd`. Ingen appændringer, ny scoreformel
eller design. Dette præciserer [færdighedsoplægget i I13](roadmap.md#i13--færdighedsudvikling-over-tid).

**Konklusion:** Spilformaterne kan kobles logisk til de fem foreslåede færdigheder
og selvhøring. Målegrundlaget er stærkest for tonetræfsikkerhed og tonestabilitet.
Melodisk kontrol måles kun delvist; hukommelse og harmonisk selvstændighed
undersøges gennem opgavebetingelser, ikke som isolerede evner. Selvhøring måles
direkte, men kun i Pitch Detective. Ingen af de seks har i dag en valideret,
fælles score på tværs af spil, niveauer og hjælp.

## Kort fra spil til færdighed

Primær/sekundær beskriver **hvad opgaven træner**, ikke at spillets totalscore
allerede måler den pågældende færdighed isoleret. En direkte måling beskriver
den konkrete optagelse under de givne betingelser.

| Faktisk øvelse/spil | Primær → sekundær færdighed | Hvad måles og gemmes nu? | Hvad kan historikken sige? |
| --- | --- | --- | --- |
| **Match pitch** | Tonetræfsikkerhed → stabilitet | Pitchafvigelse efter 0,6 s til at finde tonen; stabilitet, toneansats og detektionsdækning. | Udvikling i at finde en tone under samme hjælp og toneområde. Måler ikke, hvor hurtigt man finder den. |
| **Start on pitch** | Tonetræfsikkerhed, især toneansats | Pitchafvigelse i de første 250 ms fra første detekterede stemmelyd i hver måltone, samt de almindelige målinger. | Toneansats under ens betingelser. Der gemmes ikke en særskilt startforsinkelse; en sen, ren start er ikke det samme som præcis timing. |
| **Hold steady** | Tonestabilitet → tonetræfsikkerhed | Udsving omkring hver tones gennemsnit, pitchafvigelse og dækning; niveauerne holder 3/5/7 s. | Stabilitet ved samme holdetid og hjælp. Udsving er ikke opdelt i drift, vibrato eller andre bevægelser. |
| **Intervals / Melodies** | Melodisk kontrol → tonetræfsikkerhed; tonehukommelse ved passende hjælp | Samlede målinger mod de enkelte måltoner. Den klassiske øvelseshistorik har ingen målte pitchværdier pr. tone. | Om hele opgaven udføres bedre ved samme niveau; ikke særskilt om relative intervaller eller melodiform er forbedret. Synlig toneguide og klaverstøtte svækker evidensen for selvstændig genkaldelse. |
| **Pitch Detective** | Selvhøring og korrektion → tonetræfsikkerhed | Bedømmelser, bedømmelsens korrekthed, evt. valgt svageste tone, første totalscore, korrektionens pitchmålinger og `correctionGain`. | Bedømmelsestrend inden for samme opgavetype/niveau. Niveau 1 bedømmer én tone, niveau 2 hver af to toner, niveau 3 den svageste af tre: forskellige opgaver. Korrektionens totalscore er påvirket af spilregler; se nedenfor. |
| **Missing Notes** | Tonehukommelse med musikalsk støtte → tonetræfsikkerhed; melodisk kontrol er delvis | Kun de 1–2 sungne huller bedømmes. Samlede pitchmålinger plus gennemsnitlig afvigelse med fortegn og dækning pr. sunget tone. | Genkaldelse/intonation i huller med tilsvarende placering, antal og klaverkontekst. Ikke præstation på hele frasen eller selvstændig sang af alle dens intervaller. |
| **Transpose It** | Melodisk kontrol → tonehukommelse og tonetræfsikkerhed | Pitch mod de transponerede måltoner; fortegnet afvigelse og dækning pr. tone. | Om det transponerede svar rammes ved samme niveau. Ingen særskilt måling af relative intervalfejl: korrekt melodiform med forkert starttone tæller som forkert pitch. |
| **Glide & Land** | Melodisk kontrol → tonetræfsikkerhed og stabilitet | Pitchmålinger for start/landing; desuden dækning af glidet og en grov bevægelsesmåling baseret på retning, tilbagelagt afstand og store spring. | Kontrol i netop denne glideopgave. `movementSmoothness` er ikke en generel, detaljeret måling af jævnhed. Start/landing er sammenlagt i de almindelige stabilitetsmålinger. |
| **Hold Your Ground** | Harmonisk selvstændighed → tonestabilitet og tonetræfsikkerhed | Almindelig pitch/stabilitet mod den holdte måltone under en anden tone, bevægelige toner eller skiftende backing. | Præstation under den bestemte backing. Ingen særskilt måling af, hvor meget backingen forstyrrer sammenlignet med samme opgave uden backing. |
| **Harmony Builder** | Harmonisk selvstændighed → tonetræfsikkerhed; melodisk kontrol på niveau 3 | Pitch mod den manglende durterts over grundtone/kvint; pr.-tone-afvigelse og dækning. | At synge denne bestemte harmonistemme. Niveau 1 giver måltonen og liveguide, niveau 2 ingen måltone/liveguide, niveau 3 første måltone og to akkorder. Det er ikke en bred måling af skala- eller harmoniforståelse. |
| **Pitch Memory** | Tonehukommelse → tonetræfsikkerhed | Pitch på en enkelt tilbagekaldt tone efter 2/4/6 s; niveau 3 har distraherende toner. | Tilbagekaldelse ved samme forsinkelse og distraktion. Stemmekontrol påvirker også svaret; ingen særskilt hukommelsesmåling eller tilsvarende umiddelbart kontrolforsøg gemmes. |

**Præcisering af det første oplæg:** Missing Notes er først og fremmest
genkaldelse i en delvist afspillet frase. De fleste toner synges ikke af brugeren,
så spillet er kun en supplerende kilde til melodisk kontrol. Klaverstøttede
klassiske øvelser træner de samme grundfærdigheder med hjælp; at følge den samme
tone er ikke det samme som harmonisk selvstændighed. **By ear** fjerner
pitchvisningen, men indeholder ikke længere en selvbedømmelse og dokumenterer
derfor ikke selvhøring direkte. Songs og freestyle er endnu ikke datakilder.

## Hvad er faktisk bevaret i historikken?

- Alle aktuelle gennemførte forsøg gemmer dato, øvelse, versionsoplysninger,
  samlet score, pitchafvigelse (`accuracyCents`), udsving (`stabilityCents`),
  toneansats (`onsetCents`) og detektionsdækning (`coverage`). Dækning fortæller,
  hvor meget pitch der blev detekteret; den skelner ikke mellem tavshed og fejl i
  mikrofon/detektion. De almindelige målinger bruger forskellige perioder til at
  finde tonen og forskellige vægte mellem øvelser.
- Nye path/daily-forsøg gemmer desuden valgt toneområde, generatorversion,
  node/niveau, lektionsprotokol, hjælpetype, session/opgave-id, indgang, medhør
  til/fra og aktiv synkkalibrering. Daily og Path bruger samme gemmevej.
- De syv spil gemmer `GameResult`: spil/version/signatur, afvigelse med fortegn
  og dækning pr. måltone samt de nævnte glide- eller Detective-felter. Positiv og
  negativ pitchfejl kan udligne hinanden i et fortegnet gennemsnit. Absolut fejl
  pr. tone beregnes under scoring, men gemmes ikke som et selvstændigt felt.
  Med måltoner og de gemte tonegennemsnit kan man i nogle af de nye spil udlede
  grove intervalafvigelser; det erstatter ikke en måling af overgangen eller
  den manglende pitchkurve. De klassiske øvelser mangler disse tonegennemsnit.
- Pitchkurver og lydoptagelser gemmes ikke i forsøgshistorikken. Afspilning findes
  i den aktuelle sessions hukommelse. Der er ikke et fuldt struktureret snapshot
  af reference, backing, alle tidsvinduer og distraktioner pr. historisk forsøg;
  dele kan udledes af nøgler, spilsignatur og versionsbestemte regler. Cachede
  daily-planer er til genoptagelse og overskrives; de er ikke et historisk arkiv.
- Detective gemmer ikke første forsøgs pitchmålinger pr. tone eller dets fulde
  målesæt, kun første totalscore og bedømmelsesresultater. Antal genafspilninger,
  afbrudte forsøg og lytning før bedømmelsen registreres ikke som forsøgsdata.
  Faktisk mikrofon-/hovedtelefonrute og medhørsniveau gemmes heller ikke her.

## Hvad kan sammenlignes retvisende over tid?

**Betingede trends er mulige; én fælles færdighedsscore er endnu ikke underbygget.**
Sammenlign samme lektionsprotokol, niveau, hjælp, toneområde, måleversion og
lydopsætning, og tag hensyn til de faktisk sungne toner/opgaver. Varieret materiale
giver en beskrivende trend, ikke en test med identiske betingelser. Daily vælger
opgaver adaptivt: et ændret mix af spil/niveauer kan flytte gennemsnittet uden at
brugerens evne har ændret sig.

Konkrete faldgruber:

1. **Hjælp er ikke ens.** Klaver, der spiller svaret, er noget andet end backing
   med andre toner. `aids.piano = throughout` bruges til begge dele. `visual =
   after` rummer både helt skjult feedback og Glide niveau 2 med et synligt
   landingsmål. Format, niveau og protokol er derfor nødvendige ud over de brede
   hjælpefelter. Transpose It har skjult livepitch på alle tre niveauer.
2. **Niveau ændrer ofte flere ting samtidig.** Holdetid, intervalstørrelse,
   tempo, antal toner, hukommelsespause, distraktion og referencehjælp varierer.
   Et fald ved overgangen til et sværere niveau dokumenterer ikke tilbagegang.
   Harmony niveau 2 og 3 er også kvalitativt forskellige opgaver, ikke blot én
   stigende sværhedsskala.
3. **Totalscorer er sammensatte.** Hold vægter stabilitet højt, Start vægter
   ansats, og spillene har særskilte scorelofter. Missing Notes bedømmer kun
   hullerne; Glide bedømmer start/landing og bevægelsen særskilt. Samme antal
   point betyder derfor ikke samme færdighedspræstation.
4. **Historiknøgler er ikke komplette opgaveidentiteter.** `Attempt.key` medtager
   måltoner og varigheder, men ikke hele spilsignaturen eller måltonernes
   placering. En læsende probe fandt samme nøgle til forskellige distraktioner
   i Memory, forskellige originalfraser/transpositioner i Transpose It og
   forskellige frasekontekster/huller i Missing Notes. `game.signature` er gemt,
   men bruges ikke til denne gruppering i History. Et valg mærket som identiske
   toner garanterer dermed ikke identiske spilopgaver.
5. **Beskyttelsen varierer mellem funktioner.** `variedHistoryKey` adskiller
   bl.a. node, version, område, medhør og synk, men bruger ikke hele
   lektionsprotokollen/hjælpesættet eller spilsignaturen. `comparableAttempt`
   kontrollerer protokol/hjælp/niveau for path-medaljer, men adskiller ikke
   medhør og synkkalibrering. Medaljekredit er derfor ikke i sig selv en regel
   for en kontrolleret færdighedstrend.
6. **Detectives forbedringstal er ikke rent.** `firstScore` er en almindelig
   pitchscore. Andet forsøgs score kan være begrænset af spillets krav pr. tone,
   før `correctionGain` beregnes. Derefter kan forkert selvbedømmelse begrænse
   slutscoren yderligere. En læsende probe med identiske tretoners optagelser
   og korrekt selvbedømmelse gav første score **81**, slutscore **79** og
   forbedring **−2**. Tallet skal afklares, før det bruges som evidens for evnen
  til at korrigere sig selv. Der afspilles også en ny reference før andet forsøg;
  en forbedring kan derfor ikke tilskrives selvbedømmelsen alene.

## Konsekvens for I13

Behold de fem færdigheder som et logisk produktoplæg og selvhøring som en mulig
sjette. Markér styrken af grundlaget: **direkte pitch-/stabilitetsobservationer**,
**delvis måling af melodisk kontrol**, **opgavespecifik evidens for hukommelse og
harmonisk selvstændighed**, og **direkte selvbedømmelse fra ét spil**.

Før en fælles score kan vælges, mangler en afklaring af relative interval- og
forløbsmål, fuldstændige opgavebetingelser i historikken, første/andet forsøg i
Detective samt grupperingen af sammenlignelige forsøg. Gamle forsøg kan ikke
genberegnes frit, når kurverne og dele af betingelserne ikke er bevaret. Dette er
analysepunkter i I13, ikke besluttede formler eller implementerede rettelser.

## Kilder og kontrol

Gennemgået: [grundscoring](../src/core/scoring.ts),
[øvelsesparametre](../src/core/exercises.ts), [spilgenerator og scoring](../src/core/games.ts),
[curriculum og medaljesammenligning](../src/core/curriculum.ts),
[lagringsformat](../src/core/storage.ts), [gemmevej i session](../src/components/SessionPlayer.tsx),
[historikgrupper](../src/core/practice.ts), [historikvisning](../src/components/History.tsx),
[faktisk spilfeedback](../src/components/GameStage.tsx) og [plancache](../src/core/plans.ts).

De to konkrete fund om nøgler og Detective blev kontrolleret ved at kalde de
eksisterende generator-/scoringsfunktioner med syntetiske input; ingen
brugerhistorik blev læst eller ændret. Ingen fysisk lydtest eller release indgår.

## Follow-up — 10 December 2026

The analysis above is retained as a description of the earlier release.
[I13A](measurement-foundation.md) implements equal-rule Detective correction,
versioned challenge/schedule snapshots, per-note and both-take measurements,
and complete grouping of recorded comparison conditions. New and legacy data
are separated, while earned medals and old records remain. Release validation
is tracked in roadmap.json. Physical route/replay exposure and raw historical
traces remain unavailable; a combined skill score is still outside this work.
