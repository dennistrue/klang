# Pitch Story — task board

Updated 21 December 2026. **26 complete · 6 planned.**

[30 mobilskærme i PDF](review/pitch-story-start-og-spil.pdf) · [Spilgennemgang, første lektion og krav til medaljer](playability-review.md). Ældre beskrivelser af spil, der er arkiveret, dokumenterer den tidligere udgave.

Specifications: [learning-redesign.md](learning-redesign.md), [games-v1.md](games-v1.md) and [latest feedback](feedback-2026-12-09.md). Machine-readable status: [roadmap.json](roadmap.json). Codex maintains this list.

[Review PDF: 80 actual screens](review/pitch-story-screens-2026-12-08.pdf). [iOS options](ios-options.md).

## Planned

- [ ] **Q02** Afslut med Taste, Impeccable og visuel oprydning.
- [ ] **I08** Træn vokaler, stavelser og ord.
- [ ] **I09** Tilføj harmonisk backing på tværs af øvelser.
- [ ] **I10** Undersøg freestyle over backing.
- [ ] **I12** Gør Pitch Story levende ved opstart.
- [ ] **I13** Vis udvikling i færdigheder på tværs af spil.

### I13 — Færdighedsudvikling over tid

Produktønske, ikke implementeret: Brugeren skal kunne åbne en oversigt over sin
udvikling i en lille håndfuld færdigheder, som spillene træner. Udled hver
færdighedsscore fra relevante øvelser på tværs af forskellige spil, og vis hvordan
selve færdigheden udvikler sig over tid. Det er ikke en highscore eller en
statistikside med resultater pr. spil.

**Første oplæg, 9. december: fem færdigheder til drøftelse.** Forslaget bygger på
de eksisterende øvelser og alle syv nye spil. Det er ikke et endeligt valg af
færdigheder, en scoreformel, et skærmdesign eller en implementering.

| Foreslået færdighed | Hvad den betyder | Evidens fra eksisterende spil og øvelser |
| --- | --- | --- |
| **Tonetræfsikkerhed — ramme tonen** | Omsætte en hørt måltone til den rigtige tone med stemmen. At ramme fra første lyd og at finde tonen efter lidt søgen er to forskellige aspekter her. | **Match pitch**, **Start on pitch** og de sungne forsøg i **Pitch Detective**; de enkelte måltoner i **Missing Notes** giver også evidens. |
| **Tonestabilitet — holde tonen** | Holde en fundet tone jævnt uden uønsket vandring eller udsving. En stabil tone kan stadig være forkert, så stabilitet og træfsikkerhed beskriver forskellige ting. | **Hold steady**, **Hold Your Ground** og de holdte start-/sluttoner i **Glide & Land**. Selve det tilsigtede glid er ikke ustabilitet. |
| **Melodisk kontrol — bevæge sig mellem toner** | Styre retning og afstand mellem toner og bevare et toneforløbs form, også fra en ny starttone. Både præcise spring og kontrollerede glid indgår som forskellige opgaver. | **Intervals**, **Melodies**, **Transpose It**, **Missing Notes** og **Glide & Land**. Transpose It undersøger især, om intervallerne bevares fra et nyt udgangspunkt. |
| **Tonehukommelse — huske det hørte** | Fastholde en tone eller et kort forløb og gengive det, når referencen ikke længere lyder. | **Pitch Memory** giver den mest direkte evidens med pauser og distraktioner. **Melodies** og **By ear**-varianter giver supplerende evidens; **Missing Notes** undersøger genkaldelse med delvis støtte fra klaveret. Disse opgaver kræver også stemmekontrol og isolerer ikke hukommelsen alene. |
| **Harmonisk selvstændighed — synge sin egen tone** | Finde og holde sin stemme, mens andre toner lyder, uden blot at kopiere akkompagnementet. | **Hold Your Ground** undersøger, om man bliver på sin tone gennem skiftende backing. **Harmony Builder** undersøger, om man kan tilføje den manglende terts. Evidensen er foreløbig begrænset til disse konkrete opgaver, ikke fri improvisation eller alle harmonier. |

**Mulig sjette færdighed: selvhøring og korrektion.** At høre, om ens egen
optagelse ligger for højt, lavt eller tæt på målet, og derefter forbedre forsøget.
**Pitch Detective** giver direkte evidens gennem bedømmelse af første optagelse
og det efterfølgende forsøg. Det er foreløbig det eneste spil, der direkte
undersøger selvbedømmelsen. En forbedring med synlig pitchguide i andre spil er
ikke i sig selv evidens for selvhøring. Kandidaten står derfor særskilt, indtil
vi vælger, om den skal med fra starten.

Klaverstøtte, synlig pitchguide, sværhedsgrad og stemmeleje er betingelser for
evidensen, ikke ekstra færdigheder. Et støttet forsøg dokumenterer ikke automatisk
samme selvstændighed som et forsøg uden støtte. Ét spil kan bidrage til flere
færdigheder; spillets samlede score er ikke en færdighedsscore.

Næste skridt i I13 er at vælge færdighederne ud fra dette oplæg, herunder om
toneansats skal stå separat. Måleparametre, beregningsregler og placering i appen
er fortsat åbne og uden for dette oplæg.

Gennemgået: [aktuelle path-øvelser](../src/core/curriculum.ts),
[grundøvelser](../src/core/exercises.ts), [spil og deres observationer](../src/core/games.ts)
og [spillenes regler](games-v1.md).

**Opfølgning: faktisk evidens, 9. december.** [Analysen af spil, målinger og
historik](skill-evidence-review.md) kobler alle formater til primær/sekundær
færdighed. Missing Notes placeres primært under genkaldelse med musikalsk støtte,
fordi brugeren kun synger hullerne. Træfsikkerhed og stabilitet har direkte
målinger; melodisk kontrol måles delvist. Hukommelse og harmonisk selvstændighed
har opgavespecifik evidens, og selvbedømmelse undersøges kun direkte i Detective.

Fælles totalscorer på tværs af niveauer, hjælp og spil er ikke underbygget.
Analysen dokumenterer også ufuldstændige opgaveidentiteter i historikken,
manglende historiske pitchkurver og første-forsøgsdetaljer, samt at Detectives
`correctionGain` kan vise −2 for identiske optagelser på grund af scorelofter.
De konkrete rettelser til Detective og gemte betingelser er frigivet i I13A.
[I13A: målegrundlag](measurement-foundation.md) beskriver versionering, nye
målinger og hvilke historiske begrænsninger der fortsat gælder. Selve
færdighedsvisningen og scoreformlerne er stadig åbne.

## Completed

- [x] **I14** [Pyramids](pyramids.md) med de to oprindelige forløb, faste og skiftende intervaller, tilpasning til stemmeregisteret, støtte, score pr. tone og lokal historik.

- [x] **I07** [Songs](songs.md) har to indbyggede sange, privat adgang til _Forrest Gump_ og _No Surprises_ direkte i appen, valg af linjer og afsnit, gentagelser, klaverakkompagnement med valgfri melodi, pitchvisning, score og lokal udvikling pr. linje og samlet afsnit.

- [x] **F07** Gennemgå progression, spil og fejl. Første bronze kan nu opnås med ét sekund på tonen i ét forsøg. Stien har 30 trin i seks kapitler. Transpose It er arkiveret med bevaret historik. Opvarmning, nedtælling, hjælp ved fejl og grafen On target følger den nye første lektion. Daily practice viser gentagelser og fremgang i hver runde. Historik og eksport har fået større trykfelter.
- [x] **I11** Tonebanen viser glimt ved træf, en kort markering mellem toner og et målfelt for begyndere. By ear skjuler stemme og træfsignaler. Animationerne respekterer reduceret bevægelse.

- [x] **F06** Klaver eller sinustone kan vælges før øvelser med støtte og i Settings.
  Pitch Detective, Glide & Land og Pitch Memory er fjernet fra stien og Daily Practice.
  Denne udgave havde 33 trin i seks kapitler. Tidligere resultater kan stadig åbnes.

- [x] **I13A** Målegrundlag og historiksammenligning: ens beregning af Detective-
  forbedring, versionerede opgavebetingelser, målinger pr. tone og begge forsøg,
  adskilte historikgrupper samt bevaret historik og medaljer.
  [Omfang og måleregler](measurement-foundation.md).

- [x] **Q04** Guidet komforttest med levende stemmevisning, bekræftelse af komfort,
  indvendigt træningsområde, små valgfrie udvidelser og gentestpåmindelser.
  Se [implementering og konkrete regler](range-comfort-plan.md).

- [x] **Q03** Lydreview lukket for nu efter brugerens afprøvning: Bluetooth-synk
  fungerer godt; Bluetooth-medhør fungerer dårligt, men beholdes urørt efter
  Dennis' ønske. Det er en accepteret begrænsning, ikke en påstand om bestået
  fuld test af alle lydruter eller udstyr.
- [x] **I06** Syv nye spilformater med hver sin progression.
- [x] **R01** Undersøg nuværende flow, Duolingo og Melodics.
- [x] **R02** Vis de faktiske game screens og kontrollér identiteten.
- [x] **R03** Beskriv kerneøvelser, variation og hjælpemidler.
- [x] **R04** Foreslå medaljer, kapitler og automatisk træning.
- [x] **I01** Byg den fælles model for øvelser og fremdrift.
- [x] **I02** Implementér bronze, sølv, guld og kapiteloplåsning.
- [x] **I03** Tilpas automatisk træning til 5, 10, 15 eller 20 minutter.
- [x] **I04** Gør stien til hjem og fjern de overflødige menuer.
- [x] **I05** Gør klaver og visuel guide til faste øvelsesegenskaber.
- [x] **Q01** Test scoring, planvalg, historik, offline og lyd.
- [x] **F01** Ret resultatlistens strakte ikoner.
- [x] **F02** Fjern egenvurdering efter et helt pas.
- [x] **F03** Kort pauserne mellem øvelsestyper ned.
- [x] **F04** Gør Audio Monitoring let at finde.
- [x] **F05** Gør start og toneskift tydelige i Detective, Memory og Glide.
- [x] **D01** Lav PDF med appens skærme til visuelt review.
- [x] **R05** Vurdér mulighederne i en iOS-app.

## Validation

F07 og I11 er udgivet fra `8d9fb85`. Alle 330 enhedstests og 69 browserscenarier bestod i [GitHub Actions](https://github.com/dennistrue/klang/actions/runs/49585283200).
I en separat testinstallation på GitHub Pages gav en syntetisk stemme fem forsøg i den tidligere version. Efter **Update app** var de gemte resultater byte for byte uændrede, og det bedste forsøg åbnede kapitel 2. Både historik og næste lektion virkede offline.
Den nye version blev kontrolleret i både Chromium og WebKit fra den offentlige adresse. Begge gennemførte opvarmning, ét træf og fire forbiere, bronze, genafspilning og historik uden netforbindelse. De automatiske prøver bruger simuleret sang og mobilskærme. Der er ikke afprøvet fysisk iPhone- eller Bluetooth-udstyr i denne udgivelse.

F06 er frigivet fra `18e9543`. 282 enhedstests og 55 browserscenarier bestod.
Den offentlige version er kontrolleret for de 33 trin og gemt valg af sinustone
samt tonehøjde og stop under offline afspilning. [Releasekørsel](https://github.com/dennistrue/klang/actions/runs/48767572530).

I13A er frigivet fra `2b5ab55`: **281 enhedstests og 56 browserscenarier passerer**
i [releasekørsel 48516784365](https://github.com/dennistrue/klang/actions/runs/48516784365). Offentlig kontrol med syntetisk mikrofon
bekræfter begge Detective-målesæt, korrekt forbedringstal, fuldt opgavesnapshot,
bevaret gammel historik og genåbning offline. Ingen runtimefejl. Mobilhistorik
visuelt gennemgået. Færdighedsvisningen i I13 er fortsat åben.


Q04 er frigivet fra `4d21fb2`: **271 enhedstests og 55 browserscenarier passerer**
i [releasekørsel 48392586503](https://github.com/dennistrue/klang/actions/runs/48392586503). Mobilskærme er gennemgået. Den offentlige app
er kontrolleret med syntetisk mikrofon: valgfri udvidelse, levende stemmevisning,
komfortbekræftelse før anvendelse, indvendigt træningsområde, bevaret historik,
adgang til fuld test og genåbning offline. Ingen runtimefejl.


F05 is released from `6daef86`: actual mobile screens reviewed; the timing guide
follows the existing audio clock and reveals no hidden pitch feedback. The public
build's countdown, GO, pause and offline reload were verified.

The previous F05 release’s 259 unit tests and 51 browser scenarios covered detection, scoring, generated game challenges, shared path credit, migration, interruptions, offline resume, update safety, hidden feedback, timing cues, summary icon geometry and monitoring discoverability. All checks passed in [release run 48240241996](https://github.com/dennistrue/klang/actions/runs/48240241996). Synthetic microphone input does not establish physical iPhone or Bluetooth performance. Q03 is closed for now at Dennis' request based on his feedback; poor Bluetooth monitoring is accepted without changes.

Taste and Impeccable are unavailable in the current skill catalog. Manual mobile review has been performed; their final audits have not been claimed.
