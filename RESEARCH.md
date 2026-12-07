# Klang — research til næste træningsversion

Dato: 7. december 2026. Udgangspunkt: appen ved commit `12d6cec`.

Opfølgning: Træningen har nu fået genererede forløb med kontrolleret variation samt et særskilt valg af de oprindelige faste forløb. Register, retning og intervalstørrelse varierer inden for øvelsens rammer; tempo og scoring er uændrede. Historikken skelner mellem en tendens på varierede opgaver og helt ens opgaver. De øvrige øvelsesforslag og en prøve uden livefeedback nedenfor er stadig produktforslag, ikke implementerede funktioner.

## Mål og afgrænsning

Design en lille, sammenhængende progression, der hjælper brugeren fra at finde en tone med støtte til at gengive korte melodier selvstændigt. Hver øvelse skal have et tydeligt formål, og historikken skal skelne mellem bedre præstation under hjælp og bedre færdigheder uden hjælp.

Leverancen er en prioriteret produkt- og måleplan med kilder, begrænsninger og kriterier for afprøvning. Dette dokument ændrer ikke appens funktioner eller scoring.

Bevar aktiv sang, klaver som standardreference, frit valg af øvelser, iPhone/PWA, lokal historik og offlinebrug. Ingen login, backend, AI-coach eller særskilte lyttequizzer. Progression er en anbefalet rækkefølge, ikke låste niveauer.

## Metode og evidensniveau

Dette er en målrettet research, ikke et systematisk litteraturreview. Der er læst transskriptioner af fem videoer fra fire uafhængige kanaler, forskningsartikler, et metodekapitel, to forskningsabstracts og skriftligt undervisnings-/myndighedsmateriale. Videoernes lydlige eksempler er ikke analyseret akustisk; præcise toneforløb udledes kun, når de er beskrevet i tekst. Popularitet bruges ikke som mål for pædagogisk kvalitet.

- **Forskningsfund:** Resultater fra konkrete undersøgelser; population, opgave og tidshorisont begrænser overførbarheden.
- **Undervisningspraksis:** Øvelser og råd fra undervisere. Giver brugbare idéer, men dokumenterer ikke i sig selv effekt.
- **Produktforslag:** Vores omsætning til Klang. Tærskler, varigheder og rækkefølge skal afprøves; de er ikke forskningsfastsatte optimummer.

## Hvad kilderne ændrer ved planen

### 1. Behold visuel feedback, og mål også uden den

Berglin, Pfordresher og Demorest undersøgte 20 minutters træning med 75 deltagere i den analyserede stikprøve. Gruppen med visuel feedback oven i auditiv støtte viste den tydeligste forbedring; på delopgaver var effekten især knyttet til firetonemelodier [R1]. Resultaterne varierede mellem deltagere, og studiet dokumenterer ikke vedvarende forbedring over måneder.

Blanco og kolleger undersøgte 47 begyndere med forskellige feedbackformer. Gruppen med visuel feedback forbedrede også sin præstation i en efterfølgende fase uden hjælpen. Denne fase kom efter en pause på fem minutter og genbrugte måltonerne i ny rækkefølge; det er ikke bevis for langtidsholdbar læring eller overførsel til helt nye melodier [R2].

Et nyere review peger på både potentiale og risiko for belastning/afhængighed af feedback. Det fremhæver selv heterogene undersøgelser, manglende kausale tests og usikkerhed om langtidsvirkning [R7].

**Beslutning:** Livevisningen skal fortsat være tilgængelig. Tilføj en lille, fast prøve med feedback efter forsøget. Det er en måde at kontrollere selvstændig præstation på — ikke en påstand om, at skjult feedback altid er en bedre træningsmetode.

### 2. At finde, holde og genstarte en tone er forskellige opgaver

Anyone Can Sing anbefaler at glide ind på tonen i begyndelsen [V1]. Camille fra 30 Day Singer gør næste trin konkret: find tonen med et glid, og gentag derefter tonen med en ny ansats uden glid [V3, ca. 3:32–4:39]. Berklee fremhæver mental forberedelse før tonen og særskilt øvelse i rene ansatser [V4].

**Beslutning:** Erstat ikke disse forskelle med forskellige vægte på samme næsten ens skærm. Giv dem forskellige handlingsforløb: søg → hold, pause → gentag og lyt → forbered → ram.

### 3. Korte melodier bør komme relativt tidligt

R1 fandt særligt udbytte på firetonemelodier. SSAP anvender både enkelttoner og korte melodier med forskellige konturer [R3]. Derfor er der ikke belæg for at kræve perfekt enkelttonescoring, før brugeren må prøve små melodier.

**Beslutning:** Behold åbent øvelsesbibliotek. Tilbyd langsomme mønstre med tre til fem toner med støtte tidligt. Øg ikke interval, tempo, længde og fravær af støtte på én gang.

### 4. Flere varianter skal ændre noget bestemt

I et forsøg med 20 sangere varierede pitchpræcision med blandt andet tempo, artikulation, register og retning. Nedgående, hurtige og staccato-prægede forløb var særligt vanskelige i flere betingelser [R6]. Studiet viser forskelle i opgavers sværhedsgrad, ikke at en bestemt træningsrækkefølge er optimal.

**Beslutning:** Mærk mønstre efter retning, interval, kontur, artikulation, tempo og støtte. Et opadgående og et nedadgående interval skal kunne ses særskilt i historikken. Bland øvelser fra en defineret bank; lad ikke tilfældighed skabe uforudsigelig sværhedsgrad.

### 5. Register og klangfarve påvirker opgaven

Et studie fra 2025 sammenlignede træning over en oktav med træning over en kvint. Kun oktavgruppen viste signifikant forbedring, og kun på enkelttoner, ikke på firetonemelodier; alle faser lå i én session [R4, abstract]. Det er delvis støtte for at variere tonehøjden, ikke en begrundelse for at presse stemmens ydergrænser.

R2 og SSAP beskriver, at en stemmereference kan være lettere at efterligne end visse instrumentale/syntetiske referencer [R2, R3]. R2 brugte rene sinustoner; resultatet kan ikke uden videre overføres til Klangs klaversamples.

**Beslutning:** Varier tonehøjden inden for en behagelig, godkendt zone. Behold klaveret som standard efter brugerens ønske. En valgfri stemmereference er et senere eksperiment, som skal have sin egen sammenligningsbetingelse.

### 6. Forestilling, hukommelse og sang med ord er interessante næste trin

Pfordresher og Halpern fandt en sammenhæng mellem selvrapporteret livagtig auditiv forestilling og pitchimitation [R5, abstract]. Det er en korrelation og dokumenterer ikke, at en bestemt forestillingsøvelse forbedrer sang.

Singeos femdagesforløb indeholder at forestille sig udeladte toner, skifte mellem stavelser og synge uden akkompagnement [V5]. Det giver konkrete idéer til aktiv sang, som stadig ligger inden for Klangs formål.

**Beslutning:** Tilføj først en kort forberedelsespause, forsinket gengivelse og genindtræden efter en planlagt pause. Stavelsesvariation kan komme senere. Vi måler den sang, der faktisk kommer ud; vi kan ikke måle, hvad brugeren forestillede sig.

## Foreslået bibliotek

Skalaangivelser som `1–2–3–2–1` er relative skalatrin; de skal omsættes til eksplicitte MIDI-toner inden for det valgte register. Alle eksempler nedenfor er egne appforslag, ikke kopier af hele undervisningsforløb.

| Prioritet              | Øvelsesfamilie           | Brugerens opgave                                                                  | Varianter                                             | Primær måling                                                           |
| ---------------------- | ------------------------ | --------------------------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------- |
| P0, eksisterer         | Udforsk stemmen          | Syng frit mod en vedvarende klavertone og se, hvordan stemmen bevæger sig         | Fem behagelige toner; frit tempo                      | Ingen bedømmelse nødvendig                                              |
| P1                     | Find → hold              | Find tonen med støtte; efter tydelig markering holder du den i et fast målevindue | Forskellige tonehøjder; søg frit, senere mere direkte | Tid til stabilt match, derefter præcision og variation                  |
| P1                     | Ram igen                 | Find først tonen; syng derefter samme tone fire gange med planlagte pauser        | Først klaver ved hver ansats, senere kun ved første   | Pitch ved hver ansats og forskelle mellem ansatser                      |
| P1                     | Klaveret slipper         | Syng med klaveret; fortsæt, når det bliver stille                                 | Én tone; derefter korte forløb                        | Pitch før/efter støtte og drift efter udtoning                          |
| P1                     | Gå ud og hjem            | Syng `1–2–1`, `1–3–1` eller `1–5–1`                                               | Op/ned; små/store spring; langsomt tempo              | Intervalfejl og fejl ved tilbagevenden til udgangstonen                 |
| P1, udbyg eksisterende | Syng en lille frase      | Gengiv en kort kontur med eller efter klaveret                                    | Trinvist op/ned, bue, zigzag, gentaget tone           | Fejl pr. tone, intervalpræcision og drift gennem frasen                 |
| P2                     | Husk tonen               | Lyt, vent en fast pause, syng                                                     | Fx 1, 2 og 4 sekunders pause som separate varianter   | Præcision ved ansats efter den givne forsinkelse                        |
| P2                     | Syng — tænk — syng       | Syng et mønster, hold en planlagt pause, kom ind på en bestemt tone igen          | `1–(2)–3–2–1` og genstart på samme tone               | Præcision ved genindtræden; pausen er ikke en fejl                      |
| P2                     | Samme frase, ny stavelse | Syng samme melodi på fx “mm”, “oo” og “ma”                                        | Samme toneforløb, én ændring ad gangen                | Pitchkontrol under forskellige artikulationer; ingen diagnose af teknik |
| P2                     | Samme form, ny starttone | Gentag en kendt kontur fra en ny, afspillet grundtone                             | Transpositioner inden for komfortzonen                | Intervalpræcision samt korrekt starttone                                |

**Første leverance:** Find → hold, Ram igen, Klaveret slipper og en kort fast prøve. Genbrug de eksisterende interval- og melodiforløb, men tilføj retning, tilbagevenden til starttonen og mere specifik feedback. Det giver tydeligere forskelle uden en stor ny menu.

Forslag til navigation: **Syng med**, **Ram og hold**, **Intervaller og melodier**, **Min udvikling**. Den faste prøve kan ligge under udvikling. Alle øvelser forbliver frit tilgængelige.

## Feedback under og efter sang

1. Behold den fælles tonebane fra reference til sang. Faser skal fremgå i banen: “Find”, “Hold”, “Klaveret stopper” og “Din tur”.
2. Vis én handlingsrelevant besked ad gangen: lidt højere, lidt lavere, hold her. Præcise cents kan ligge i detaljerne.
3. Nybegynderens søgefase må gerne indeholde glid. En markering af match skal være rolig og kræve en kort stabil periode, så én tilfældig frame ikke udløser succes.
4. Giv feedback om en observeret hændelse: “Du holdt tonen, efter klaveret stoppede” eller “Andet spring blev for lille”. Det kan beregnes med faste regler og kræver ikke en AI-coach.
5. Tilbyd lokal genafspilning som nu. Vis reference og optagelse på samme tidsakse; lad brugeren gentage den relevante lille frase.
6. Skjult pitchkurve er en valgfri prøvebetingelse, ikke noget der automatisk aktiveres efter en høj score.

Der er ikke grundlag for automatisk at skrive “du presser for meget”, “du mangler støtte” eller “du spænder i kæben”, alene fordi tonen er høj eller lav. Sådanne forklaringer optræder i undervisningsmaterialet, men mikrofonens pitchkurve fastslår ikke årsagen.

## Måling og scoring

### Bevar 0–100, men gør underliggende fejl forståelige

Én score kan stadig være den enkle indgang. Den skal ledsages af de få målinger, som faktisk beskriver den valgte opgave:

- **Tonecentrum:** Robust central pitchafvigelse i et på forhånd defineret målevindue. Median er en kandidat, inspireret af SSAP [R3]. Den må ikke stå alene, fordi den kan skjule store udsving.
- **Tid tæt på målet:** Andel af den planlagte aktive sangtid inden for et fast centbånd. Tidsrum uden måling må ikke behandles som korrekt sang.
- **Variation:** Udsving omkring tonecentrum. Det er ikke en vurdering af, om vibrato er kunstnerisk godt eller dårligt.
- **Ansats:** Pitchfejl i et fast vindue efter stemmestart. Hold dette adskilt fra reaktionstid og timing.
- **Intervalfejl:** Afvigelsen mellem det sungne spring og det ønskede spring. En melodi kan have korrekte intervaller, men ligge samlet for højt; begge dele skal vises.
- **Drift/tilbagevenden:** Ændring fra begyndelsen til slutningen eller fejl, når en starttone kommer igen. Beregn dette på sammenlignelige måltoner eller på målrelative fejl, ikke ved at trække første og sidste rå frekvens fra hinanden.

SSAP bruger blandt andet ±50 cents til klassifikation [R3]. Det er en operationel grænse i en test, ikke en universel definition af smuk eller professionel sang. Mulige appgrænser på ±50 og ±25 cents skal være navngivne, faste betingelser — ikke usynligt skiftende krav.

### Konkrete forhold i den nuværende kode

`src/core/scoring.ts` v2 bruger gennemsnitlig absolut centfejl, RMS-variation og de første 250 ms efter detekteret stemmestart. Scoren ganges med dækning over hele forsøgstiden. Der er ingen automatisk oktavfoldning.

- “Find en tone” har kun 0,6 sekunders indsvingsrum; “Hold tonen” og den guidede version har 0,4 sekunder. En langsom, bevidst søgning kan derfor trække score og stabilitet ned. En syntetisk prøve i den foregående analyse gav 59/100 i den guidede holdeøvelse, når stemmen gled fra −200 cents til målet over 1,2 sekunder og derefter var helt stabil. Det er forventet efter de nuværende regler, ikke en påvist detectorfejl.
- Nye øvelser med pauser kan ikke blot lægges ind i den nuværende formel: dækningen tæller alle bins. Planlagte pauser skal have en eksplicit maske, så de ikke bliver bedømt som manglende sang.
- En selvstyret søgefase og et fast holde-vindue skal være særskilte faser. Gem også søgetid, timeout og manglende match. Vælg ikke bagefter det bedste lille udsnit og kald det hele præstationen.
- Adskil signal, som ikke kunne måles, fra målt forkert pitch. Samtidig må en svag eller manglende optagelse ikke give høj score ved kun at beholde få gode frames. Vis datadækning og tillad “utilstrækkelig måling” efter en fast regel.
- SSAP beskriver både fordelene og fejlrisikoen ved oktavkorrektion [R3]. Indfør derfor ikke automatisk flytning til nærmeste måloktav. Det kan skjule rigtige sangfejl.
- Analysevinduet og Bluetooth-forsinkelse begrænser præcisionen af ansatstidspunkter. Behold kalibrering og signaltest; tidsjustering fjerner ikke den fysiske forsinkelse ved Bluetooth-medhør.

En ændret formel kræver ny scoringsversion. Opbevar gamle forsøg uændret, og undgå at sammenligne nye point direkte med v2-point.

## Historik: skeln mellem øvelse, fastholdelse og overførsel

Behold den eksisterende historik pr. øvelse og toneforløb. Tilføj en fast, kort prøve, som kan gentages på forskellige dage:

- Et designudgangspunkt er otte forsøg: to enkelttoner, to ansatser, to intervaller og to korte melodier. Den endelige varighed og balance skal testes; det er ikke en valideret otteleddet test.
- Referencen afspilles først. Der er hverken samtidig klaverstøtte eller livepitchkurve under det bedømte svar. Feedback kommer bagefter.
- Behold de samme måltoner, tempi, instruktioner, antal forsøg og målevinduer i en historikserie. Log resultatet fra hele prøven; vælg ikke kun dagens bedste gentagelse.
- En ny prøve på en senere dag kan indikere fastholdelse. Et nyt, matchet toneforløb kan undersøge overførsel. Disse to formål skal have forskellige labels og historikserier.
- “Ny prøve” må ikke bare være en vilkårlig randomisering af sværhedsgrad. Nye sæt matches på længde, intervaller, retning og tempo, og sammenlignes forsigtigt, indtil sværhedsgraden er afprøvet.
- Støtteform, feedbackform, referencelyd, toneforløb, tempo, tolerancer, scoringversion, medhør og synkprofil skal indgå i sammenligningsgrundlaget. Det meste af dette kan repræsenteres ved stabile variant-/protokol-ID'er.
- Bevar rå målinger i historikken, også når en sammensat score vises. Vis antal gennemførte forsøg. En enkelt rekord er svag dokumentation for fremgang.

Sammenlign ikke “bedst med hjælp” med “første forsøg uden hjælp”. Kalder vi prøven en Klang-prøve, undgår vi at antyde, at den er den validerede SSAP.

## Simpel arkitektur og afprøvning

Genbrug React, Web Audio, Pitchy, AudioWorklet, klaversamples og lokal lagring. Bibliotekets varianter kan beskrives som data med fase, måltoner, aktiv sangtid og støtte. Ingen onlinefunktion er nødvendig for de foreslåede øvelser.

Før implementeringens nye scorer frigives, skal følgende verificeres:

| Situation                                     | Forventning                                                                                   |
| --------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Langsomt glid efterfulgt af korrekt hold      | Søgetiden registreres; holdepræcision måles kun i den deklarerede holdefase                   |
| Stabil forkert tone                           | God stabilitet må ikke alene give høj samlet score                                            |
| Planlagte pauser og gentagne ansatser         | Pauser reducerer ikke dækning; hver ansats bedømmes separat                                   |
| Korrekte intervaller i forkert toneleje       | Intervalmålingen kan være god, men fejlen i starttone vises stadig                            |
| Gradvis drift og tilbagevenden til starttonen | Målingerne viser det, selv hvis den gennemsnitlige fejl ligner et andet forsøg                |
| Vibrato, glid og vokalskift                   | Centrum, variation og signalbortfald behandles særskilt uden at opfinde en teknisk diagnose   |
| Støj, tavshed, oktavfejl og få gyldige frames | Ingen kunstig høj score, ingen fastlåsning til reference, ingen skjult udfyldning af huller   |
| Nyt støtte-/feedbackniveau                    | Historikken blandes ikke med en anden betingelse                                              |
| Bluetooth og iPhone                           | Fuld signalvej afprøves på fysisk udstyr; browsermocks beviser ikke lydrutens faktiske timing |
| Offline og opdatering                         | Nye øvelser virker efter cacheopdatering; gammel historik bevares                             |

Softwaretests kan vise, at algoritmen gør det tilsigtede. Om progressionen giver bedre sang, skal afprøves med faktiske stemmer og gentagne målinger over flere dage. Vores konkrete støtteudfasning og nye score er produktforslag, ikke forskningsvaliderede interventioner.

## Idéer til senere — og fravalg nu

- Valgfri stemmereference: relevant hypotese ud fra klangfarvestudier, men mere samplearbejde og nye sammenligningsbetingelser. Klaver er fortsat standard.
- Stavelser og korte originale tekstfraser: relevant overgang til sang, men kræver bedre håndtering af konsonanter og planlagte pauser.
- Drone/harmoni: musikalsk interessant, men ændrer opgaven og gør mikrofonlækage/polyfoni vanskeligere. Ikke første prioritet.
- Frit valgte hele sange: væsentligt sværere segmentering og måling. SSAP-kapitlet finder mindre sikker automatisk vurdering af hele sange end korte imitationsopgaver [R3].
- Ingen løfter om “perfekt pitch på fem dage”, automatiske diagnoser af tonedøvhed eller råd om at presse stemmen. Kildernes salgsformuleringer og bastante fysiologiske forklaringer skal ikke kopieres ind i appen.
- Registertesten skal fortsat handle om en behagelig arbejdszone. NIDCD anbefaler at undgå sang med hæs/træt stemme og at undgå at presse stemmens ydergrænser [W2]. Det kræver en kort, konkret vejledning, ikke en medicinsk test i appen.

## Kilder og læsedækning

### Forskning

**R1 — Berglin, Pfordresher & Demorest (2022).** _The effect of visual and auditory feedback on adult poor-pitch remediation._ Psychology of Music, 50(4), 1077–1090. DOI: 10.1177/03057356211026730. Læst forfattermanuskript med metode, resultater og begrænsninger. 75 analyserede deltagere, kort intervention og umiddelbar eftertest; ikke et langtidsstudie. [Manuskript](https://ubwp.buffalo.edu/apal-pfordresher/wp-content/uploads/sites/79/2022/01/Berglin_Pfordresher_Demorest_PoM_inpress.pdf) · [Universitetets abstract](https://researchconnect.suny.edu/en/publications/the-effect-of-visual-and-auditory-feedback-on-adult-poor-pitch-re/)

**R2 — Blanco, Tassani & Ramirez (2021).** _Effects of Visual and Auditory Feedback in Violin and Singing Voice Pitch Matching Tasks._ Frontiers in Psychology, 12, 684693. Læst fuldtekst, især metode og diskussion. 47 begyndere samt 15 eksperter; syntetiske referencer, samme-session-overførsel, deltagere med mulige amusi-tegn frasorteret. [Fuldtekst](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2021.684693/full)

**R3 — Pfordresher & Demorest (2020).** _Construction and validation of the Seattle Singing Accuracy Protocol (SSAP): An automated online measure of singing accuracy._ Metodekapitel i Routledge Companion to Interdisciplinary Studies in Singing. Læst forfattermanuskriptets opgaver, scoring og valideringsafsnit; dokumentets manuskriptskabelon har en tidligere dato end publikationen. Korte imitationer måles bedre end hele sange; støj og oktavkorrektion kan give bias. [Manuskript](https://ubwp.buffalo.edu/apal-pfordresher/wp-content/uploads/sites/79/2022/01/PfordresherDemorest_2020_AIRS_chapter.pdf)

**R4 — Pfordresher & Greenspon (2025).** _Effects of pitch range on singing accuracy training._ Musicae Scientiae, 29(2), 240–255. DOI: 10.1177/10298649241289542. Kun abstract læst via universitetet. En oktav mod en kvint; delvis støtte, kun enkelttoner og én session. [Abstract](https://researchconnect.suny.edu/en/publications/effects-of-pitch-range-on-singing-accuracy-training/)

**R5 — Pfordresher & Halpern (2013).** _Auditory imagery and the poor-pitch singer._ Psychonomic Bulletin & Review. DOI: 10.3758/s13423-013-0401-8; PMID 23413013. Abstract læst via Europe PMC. Korrelation mellem forestilling og imitation, ikke en interventionstest. [PubMed](https://pubmed.ncbi.nlm.nih.gov/23413013/)

**R6 — Bottalico, Graetzer & Hunter.** _Effect of Training and Level of External Auditory Feedback on the Singing Voice: Pitch Inaccuracy._ Journal of Voice, 31(1), 122.e9–122.e16; online 2016, nummer 2017. DOI: 10.1016/j.jvoice.2016.01.012. Læst abstract og metode-/diskussionsmateriale i fuldtekst. 20 sangere; opgaveforskelle og gruppesammenligning. Hørebeskyttelse i forsøget er ikke det samme som Bluetooth-medhør. [Fuldtekst](https://pmc.ncbi.nlm.nih.gov/articles/PMC5010534/)

**R7 — Zhang (2026).** _Acoustic spectral feedback in vocal learning: a systematic review of psychological mechanisms and skill outcomes._ Frontiers in Psychology, 17, 1920074. Læst abstract, begrænsninger og forskningsagenda i fuldtekst. Narrativ syntese af 36 studier; stor heterogenitet og fortolkning foretaget af én forfatter. Bruges som perspektiv og usikkerhedskort, ikke som dokumentation for en bestemt appopskrift. [Fuldtekst](https://pmc.ncbi.nlm.nih.gov/articles/PMC13537971/)

### Videoer — transskriptioner læst via vidIQ

**V1 — Anyone Can Sing.** _How to Tell If You’re Singing In Tune (Beginner Pitch Training)_ (2025). Ca. 2:16 om enkel feedback; 3:30 om glid; 3:47 om hold og justering; 4:40 om udtryk/vibrato. Første del af en planlagt serie; del 2 annonceres ca. 5:12, men blev ikke fundet/verificeret i den foregående søgning. [Video](https://www.youtube.com/watch?v=KTcH5WCdpRA)

**V2 — Anyone Can Sing.** _How to Start Singing (Even If You’re a Total Beginner)_ (2025). Ca. 7:53–9:22 om pitchmatching; 9:38–10:43 om vokaler. En tidligere introduktion, ikke verificeret del 2. [Video](https://www.youtube.com/watch?v=VVVGG6hstgY)

**V3 — 30 Day Singer / Camille.** _How To Match Pitch for Beginning Singers — How To Sing: Part 1_ (2023). Ca. 3:32 om hovedtelefoner og glid, 4:05 om ny ansats, 4:22 om forberedelse, 4:54 om behageligt register. [Video](https://www.youtube.com/watch?v=-PExRMSit_I)

**V4 — Berklee Online / Jeannie Gagné.** _Voice Techniques: How to Match Pitch_ (2017). Ca. 0:21 om forberedelse, 2:19 om rene ansatser, 2:38 om intervaller. Fysiologiske årsagsforklaringer bruges ikke som automatiske diagnoser. [Video](https://www.youtube.com/watch?v=00vt7RAvG70)

**V5 — Singeo / Lisa Witt.** _Fix Your Pitch In 5 Days_ (2026). Ca. 5:21 om forestilling, 7:42–9:38 om udeladte toner, 13:06–17:04 om stavelser/tekst, 17:09 om sang uden akkompagnement. Titlens tidsløfte behandles som markedsføring. [Video](https://www.youtube.com/watch?v=wXAaPfGfZE0)

### Skriftligt materiale

**W1 — Singeo / Lisa Witt.** _Improve your pitch in only 10 minutes_, opdateret 24. marts 2023. Artiklen beskriver staccato, hum og skift mellem stavelser; læst i fuldtekst. Undervisningspraksis med kommercielle effektløfter, ikke effektstudie. [Artikel](https://www.singeo.com/chorus/fix-your-pitch-in-10-minutes/)

**W2 — NIDCD.** _Taking Care of Your Voice_, side senest opdateret 11. juni 2025. Læst råd om hensigtsmæssig stemmebrug. Myndighedsvejledning om stemmesundhed; ikke en effektundersøgelse af pitchøvelser. [Vejledning](https://www.nidcd.nih.gov/health/taking-care-your-voice)

Forfatterlaboratoriets [publikationsoversigt](https://ubwp.buffalo.edu/apal-pfordresher/publications/vocal-imitation-of-pitch/) blev brugt til at finde manuskripter og kontrollere bibliografiske oplysninger. Publikationslister og søgeresultater alene blev ikke behandlet som læste studier.
