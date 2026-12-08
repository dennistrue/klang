# Pitch Story

A playful singing practice PWA with an English interface, an original note-explorer identity and Imagegen artwork throughout its learning path. The app keeps the same GitHub Pages address and local history. See the [design system](DESIGN.md) and [artwork provenance](docs/pitch-story-artwork.md).

Current product work: [exercise and learning-flow specification](docs/learning-redesign.md) and the [maintained task board](docs/roadmap.md). The first unified-path milestone implements shared medals, chapter batches and automatic practice. The board distinguishes shipped features from later game-format, song and audio-review work.

En PWA med engelsk brugerflade til intonationstræning i sang. Automatisk træning på 5, 10, 15 eller 20 minutter og en fælles læringssti med 42 trin fordelt på seks kapitler og tilbagevendende færdigheder på stigende niveauer, fri træning, registertest, valgfrit medhør, Bluetooth-kalibrering og lokal historik. Ét tryk starter et sammenhængende lyt/syng-pas. Ingen konto, backend eller analysetjenester. Optagelser kan genafspilles lokalt efter passet og gemmes kun midlertidigt i hukommelsen.

## Kør lokalt

Node 22+ og npm:

```sh
npm ci
npm run dev
npm test
npm run build
npm run test:e2e
```

Udviklingsserver: port 3000. Mikrofonen kræver HTTPS eller localhost. På iPhone: åbn den publicerede HTTPS-adresse i Safari → Del → Føj til hjemmeskærm. Giv mikrofonadgang, første gang du synger. Første besøg kræver netværk; efter caching fungerer selve appen offline. Historik er browser-/origin-specifik, og hjemmeskærmsappen kan have separat lager fra Safari. Eksportér historik som JSON før browsersletning eller skift af enhed. V1 har ikke import eller synkronisering.

## Opdatering af hjemmeskærmsappen

`AppUpdate` registrerer service workeren uden browserens scriptcache og tjekker igen ved genåbning, når forbindelsen vender tilbage, og hvert femte minut (højst én kontrol i minuttet). En ny version downloades i baggrunden og viser **Update app** på de rolige menusider. Opdateringen aktiveres først ved tryk; der genindlæses ikke automatisk under sang, registertest, lydkalibrering eller mikrofontest. Andre åbne vinduer bliver heller ikke genindlæst midt i et pas. Historikken i localStorage ændres ikke.

Versioner fra før denne rettelse havde ingen opdateringsknap. Ved første opgradering skal brugeren lukke hjemmeskærmsappen helt og eventuelle Pitch Story-faner, og derefter genåbne online. Appen og browserdata skal ikke slettes. `tests/update.spec.ts` afprøver to rigtige Workbox-versioner, en ventende opdatering under et mikrofonpas, flere vinduer, bevaret historik og offline-genåbning efter opdatering.

## Visuel retning

Se [DESIGN.md](DESIGN.md). Pitch Story bruger en illustreret læringssti, varme lyse flader, mørk blommefarve under sang og abrikosfarvede handlinger. Imagegen-illustrationer giver færdighederne hver sin identitet. Stien er appens hjem uden bundmenu. Start practice sammensætter et pas fra åbne trin; No headphones udelukker klaverstøttede øvelser. Bronze på kapitlets obligatoriske trin åbner næste kapitel. Historik åbnes fra det enkelte trin. Spillet bruger hele skærmen og samme tonebane under reference og sang. Demoen og det synlige valg mellem faste/nye forløb er fjernet. Den aktuelle identitet ligger i `src/story.css`, oven på de eksisterende layoutstile.

## Arkitektur

React + TypeScript + Vite. Web Audio afspiller optagede klavertoner som reference og analyserer mikrofonen. Kun eksplicit aktiveret medhør forbinder mikrofonen til lydudgangen; målingen har sin egen ubehandlede signalvej. Pitchy 4 bruger McLeod Pitch Method (MPM). `vite-plugin-pwa` genererer manifest og service worker. Skrifttyper, ikoner og kode caches lokalt.

- `src/core/exercises.ts`: faste øvelser, tonefunktioner og deterministisk transponering.
- `src/core/rounds.ts`: fem faste varianter pr. øvelsestype; Fisher–Yates blander rækkefølgen.
- `src/core/practice.ts`: nye forløb med balanceret variation, registreret træningsform og adskilte udviklingsserier.
- `src/core/range.ts`: robust måling af lav og høj stemmetone.
- `src/core/pitch.ts`: pitchdetektor og signalfiltrering.
- `src/core/audio.ts`: reference, tilladelse, nedtælling, analyse, genafspilning, afbrydelse og oprydning.
- `src/core/capture.ts`, `capture.worklet.ts`: kontinuerlig samplebaseret opsamling uden mikrofonmonitorering.
- `src/core/recording.ts`: lokal mono PCM WAV med præcis forsøgsvarighed. Kun i hukommelsen, ryddes ved gentagelse, næste forløb og unmount.
- `src/core/audioSettings.ts`: lydstyrke, peak-normalisering og Safari-audiosession til afspilning/mikrofon.
- `src/components/PitchLane.tsx`: fælles, bevægelig tonebane med fast anslagslinje.
- `src/core/piano.ts`: samplebaseret klaver med 17 lokale optagelser (ca. 1,25 MB), cachede/dekodede lydbuffere, pitchtransponering og blød noteafslutning.
- `src/core/sustain.ts`: fasejusteret crossfade-loop af en klaveroptagelse til en vedvarende referencetone.
- `src/components/FollowTone.tsx`: fri intro med kontinuerlig reference og pitchfeedback, uden historik eller optagelse.
- `src/hooks/useMicrophone.ts`, `src/components/MicrophoneInfo.tsx`: navn fra den faktisk åbnede mikrofontrack og fælles placeringsvejledning.
- `src/hooks/useMonitoring.tsx`, `src/components/MonitoringControls.tsx`: sessionsbaseret medhør med hovedtelefonbekræftelse og lydstyrke.
- `src/core/scoring.ts`: ren, versioneret scoring uden UI-afhængigheder.
- `src/core/storage.ts`: versioneret localStorage, validering og JSON-eksport.
- `src/core/games.ts`, `GameStage.tsx`, `games.css`: syv spil med hver sin mekanik, tre niveauer, Imagegen-illustrationer og egne målinger. Se [spilspecifikationen](docs/games-v1.md).
- `src/core/curriculum.ts`: 42 stitrin, faste hjælpemidler, medaljer og kapiteloplåsning udledt af historikken.
- `src/core/plans.ts`: lokal 40/40/20-plan for nyt/forbedring/repetition, varighedsvalg, No headphones og stabil genoptagelse.
- `src/core/session.ts`, `SessionPlayer.tsx`: sammenhængende reference/sang-tidslinje, pause og samlet resultat.
- `src/components/Today.tsx`, `Trail.tsx`: automatisk træning og den fælles snoede læringssti.
- `src/core/levels.ts`, `LevelSession.tsx`, `Lesson.tsx`: kompatibilitet med tidligere gemte niveauer og direkte øvelseslinks. De nye menuer bruger `#pas/...`.
- `src/components/History.tsx`: kurver og tabel for hvert toneforløb.
- `src/App.tsx`: appens navigation med hash-ruter til øvelser, udvikling og indstillinger.
- `src/components/Library.tsx`, `Lesson.tsx`, `Settings.tsx`: øvelsesmenu, dedikerede træningsskærme og indstillinger.
- `src/hooks/usePractice.ts`: styring af lydforløb, afbrydelse og lagring af gennemførte forsøg.

Alle toner ligger inden for brugerens register. Registeret skal spænde over mindst syv halvtoner; MIDI 36–84 understøttes som grænser. **Nye forløb** er standard for alle elleve øvelser med score. Hver runde trækker fem unikke forløb uden tilbagelægning: enkelttoner fra fem bånd i registeret, små intervaller på 1–3 halvtoner, større intervaller på 4–7, og tre-/femtonemelodier med både stigende, faldende og vendende bevægelser. Melodier dannes som bevægelser i en dur-/molskalas fem første toner, højst en kvint i omfang og højst fire halvtoner pr. spring. Mønstrene transponeres gennem registeret. Rækkefølgen blandes. De seneste 20 gennemførte forløb i øvelsestypen samt den netop afsluttede runde undgås, når der findes alternativer i den aktuelle kategori. Et smalt register kan nødvendiggøre gentagelser. Generatoren bruger endelige kandidatlister og kan ikke sidde fast i en genforsøgsløkke. Tempo og varighed bevares for øvelsestypen.

Faste øvelsesbanker findes kun til gamle direkte links. Nye pas randomiseres altid og gemmer register, generatorversion, færdighedstrin, niveau og protokol. Historikken adskiller niveauer, medhør og lydkalibrering. Scoringsformlen er uændret version 2; gamle resultater bevares uden at få opfundet kredit på den nye sti.

## Dagens træning og læringssti

Daily Practice er en automatisk playliste fra den samme sti. Kortet på forsiden åbner valg af 5/10/15/20 minutter og **No headphones**. Planen fordeler omtrent 40 % på nyt indhold i det seneste åbne kapitel, 40 % på bronze/sølv der kan forbedres og 20 % på vedligeholdelse. Tomme puljer omfordeles. Svaghed beregnes fra op til ti nyere sammenlignelige forsøg; mindst tre med 60 % tonedækning kræves. Hvert pas randomiseres og gemmes med stabile opgave-ID'er, så færdige forsøg ikke genoptages eller krediteres dobbelt efter reload. Version 4 bevarer allerede påbegyndte ældre planer. Tidsangivelser er omtrentlige, især når brugeren vurderer og genafspiller i Pitch Detective.

Stien har 42 trin i seks kapitler: de oprindelige 21 samt tre niveauer af hver af syv nye spil. Hvert kapitel åbnes, når alle dets obligatoriske trin har bronze. Klaverstøtte, Hold Your Ground, Harmony Builder og By ear er valgfrie; No headphones udelukker samtidig klaverstøtte og de to akkompagnerede spil. Hovedtelefonvalg styrer ikke mikrofonruten og aktiverer ikke medhør.

Bronze kræver 3 forskellige vellykkede forløb blandt de seneste 5, sølv 4 og guld 5. Pointgrænserne er 80/90/95; tonedækningen mindst 90/95/95 %. Niveauet stiller også krav til centafvigelse og relevant stabilitet/ansats. Spil kan tilføje en færdighedsregel: fx skal et glid være gennemgående sunget, og Detective kræver korrekt vurdering samt præcis korrektion. Optjente medaljer er permanente. Curriculum v3 bevarer v2-medaljer og adgang til tidligere åbne gamle trin; gamle data opfinder ikke kredit i nye spil. Resultater fra forskellige registre og hjælpeprotokoller holdes adskilt.

**Syv spil:** Pitch Detective (lyt, bedøm, korrigér), Missing Notes (udfyld huller), Transpose It (flyt en frase), Glide & Land (glid og land), Hold Your Ground (hold tonen mod akkompagnement), Harmony Builder (syng den manglende durterts), Pitch Memory (husk tonen gennem pause/forstyrrelse). Hvert niveau laver fem varierede udfordringer. Alle sangmål ligger i registeret; instrumental baggrund kan ligge udenfor. Gamle Piano Roll-øvelser beholder deres interface og scoring. De nye spils målinger gemmes versionsmærket sammen med de fælles præcisions-/stabilitetsmål.

## Sammenhængende pas

`AudioEngine.session` åbner mikrofonen én gang pr. sammenhængende del og forbereder alle klaverbuffere, før Web Audio planlægger tidslinjen. Hver opgave har reference, forberedelse, sang og hvile; forberedelsen er normalt 1,5 sekund, men memory/transposition har deres egne faste intervaller; mellem blokke er pausen længere. `CaptureQueue` opsamler kun sangvinduerne på lydens sample-clock. UI-blokeringer kan forsinke visningen, men fjerner ikke lydpakker. Hvert afsluttet forsøg gemmes straks, og den sidste pakke skal være modtaget før afslutningsskærmen.

Pause, baggrundsskift og ændret lydudstyr frigiver mikrofonen og stopper planlagte toner. Færdige forsøg bevares; et ufærdigt forsøg starter med en ny reference ved genoptagelse. Ingen delvise forsøg scores. Dagsplanen kan fortsættes efter genåbning. Optagelser fra det aktuelle pas kan afspilles efter afslutningen, men overlever ikke, at siden forlades.

Mikrofonruten er aktiv under både reference og sang i et sammenhængende pas. Derfor bruges kalibreringens **captureOutputMs** til begge, mens **inputMs** flytter optagevinduet separat. Ren genafspilning bruger fortsat **playbackMs**. Der foretages ingen automatisk Bluetooth-detektion, og fysisk forsinkelse i live-medhør kan ikke fjernes af tidskorrektion.

## Træn dit eget øre

Den aktuelle sti har tre faste By ear-trin (tidligere Self Check) (enkelttoner, intervaller og melodier). Egenvurderingen efter et helt pas er fjernet. Pitch Detective vurderer hver optagelse før korrektionen; første optagelse vises ikke som pitchkurve eller score før valget. Memory og transposition har skjult pitchvisning. Hjælp er en fast egenskab ved trinnet og følger med den gemte protokol.

Nedenstående beskriver de fortsat understøttede ældre direkte øvelseslinks og pas:

Før et sammenhængende pas kan **Træn dit eget øre → Uden pitchvisning** vælges. Blokkene viser kun varighed og toneskift på én vandret bane: ingen tonenavne, højde, stemmekurve, pitchmarkør eller farvesignal om præcision, heller ikke under referencen. Lyd, opsamling og scoring er uændrede. Valget gælder både med og uden klaver og låses, når det første forsøg er gemt. Et genoptaget pas læser tilstanden fra dets første gemte forsøg. Disse målinger får `visualFeedback: "after"` og separate sammenligningsnøgler med `:no-visual`; eksisterende historik er uændret. De samme objektive krav giver stadig fremdrift på stien.

**Vurdér før resultat** kan vælges selvstændigt og slås til ved valg af skjult pitch. Efter hele passet, uden afbrydelser mellem tonerne, vurderer brugeren sin præcision før scoren afsløres. Vurderingen sammenholdes med gennemsnittet af forsøgenes absolutte centafvigelse: højst 25 cents = meget tæt, højst 75 = nogenlunde tæt, ellers langt fra tonerne. Der gives ingen sådan bedømmelse, hvis et forsøg har under 90 % tonedækning eller mangler præcisionsdata. Grænserne er forklarlige produktvalg, ikke en valideret høretest. Man kan vælge at være i tvivl. Egenvurderingen er midlertidig, ændrer aldrig sangscoren og gemmes ikke; de objektive målinger gemmes som normalt. Brugeren kan lytte til sine optagelser efter afsløring.

## Trin 0 og medhør

**Syng med tonen** findes under **Fri opvarmning** i øvelsesbiblioteket, adskilt fra de fire bedømte klaverøvelser. Brugeren vælger mellem fem toner inden for sit register og synger, mens en klavertone fortsætter. Et cirka 0,8 sekunders udsnit af den rigtige klaveroptagelse loopes med fasejusteret crossfade, så der ikke kommer gentagne anslag eller pauser. En stemmeviser viser afvigelsen fra måltonen; man bestemmer selv tempo og varighed. Ingen score, optagelse eller historik gemmes i introen. Hovedtelefoner skal bekræftes, så referencen ikke går direkte fra højttaler til mikrofon og bliver målt som brugerens stemme.

**Medhør** vælges i Indstillinger eller i introøvelsen. Det virker i intro, bedømte forsøg og registertest. Standard er slukket; hovedtelefoner skal bekræftes, før det kan aktiveres. Niveauet starter på 20 % med maksimum 60 % og en kompressor på udgangen. Mikrofonens rå signal går separat til pitchmåling og forsøgsoptagelse, uden klavertone eller medhørsbehandling. Medhør og hovedtelefonbekræftelse nulstilles ved genindlæsning, baggrundsskift og registreret skift af lydudstyr. En igangværende mikrofonmåling stoppes ved skift af lydudstyr.

## Mikrofon på iPhone

Pitch Story beder om systemets standardmikrofon uden et bestemt `deviceId`. Navnet fra den faktisk åbnede `MediaStreamTrack.label` vises under intro, træning, registertest og mikrofonkalibrering. Det ryddes straks, når optagelsen stopper. Et tomt navn vises som “Systemets standardmikrofon”; et generisk navn må ikke tolkes som sikker identifikation af en fysisk mikrofon. Ingen ekstra mikrofonadgang indhentes for at vise hjælpen. **Test mikrofon** i Indstillinger åbner først input efter et tryk, viser den faktiske tracklabel og et lydniveaumeter og stopper automatisk efter ti sekunder. Den giver besked ved meget svagt signal eller peaks over 0,98. Meteret viser lyd, ikke sikker identifikation af en sangstemme eller en fysisk mikrofon. Ingen WAV eller historik gemmes, og der afspilles intet medhør. Stop, navigation, baggrundsskift, lydudstyrsskift og en forsinket tilladelse efter annullering frigiver mikrofonen.

Uden headset vælges normalt iPhonens mikrofoner; Bluetooth kan få iOS til at bruge headsettets mikrofon. Safari giver normalt ikke individuel kontrol over de indbyggede mikrofoner. Til telefonmikrofon: stil eller hold telefonen ca. 20–30 cm fra munden, lidt til siden, med bunden fri. Til headsetmikrofon: bær headsettet normalt. Brug samme placering og lydudstyr ved sammenligning af resultater. Vejledningen findes under Indstillinger → Din mikrofon og før sang/registertest.

## Øvelser med klaverstøtte

Fire bedømte typer er tilføjet: **Hold tonen med klaveret**, **To toner med klaveret**, **Tre toner med klaveret** og **Melodi med klaveret**. De har hver fem randomiserede forløb pr. pas og egne øvelses-ID'er og historikker. Varigheden pr. tone er henholdsvis 5, 2,5, 2 og 1,5 sekunder. De genbruger grundøvelsernes scoring og mønstre. Efter reference og optakt afspilles klaveret samtidig med sangen. De samme fasejusterede klaverloops som i introen holder støttetonen hørbar gennem hele notens varighed med 80 ms ind- og udtoning. Hovedtelefoner skal bekræftes, så højttalerlyd ikke forveksles med sang. Mikrofonen analyseres separat; klaveret mikses aldrig ind i forsøgsoptagelsen. Uden klaverstøtte afspilles referencen fortsat kun før sangen.

## Bluetooth- og lydkalibrering

Indstillinger → **Synk lyd og pitch** (`#synk`) har tre trin:

1. **Lytning:** afspil gentagne testlyde, og justér det visuelle blink manuelt, til lyd og lys passer sammen. Denne værdi bruges til reference og genafspilning.
2. **Under sang:** gentag justeringen med mikrofonen åben, fordi Bluetooth/iOS kan ændre lydprofil og forsinkelse. Medhør er slukket under kalibrering.
3. **Mikrofon:** hold en ørekop tæt ved den aktive mikrofon. Fem korte sweeps måler den samlede vej fra afspilning til opsamlet lyd. Den manuelle værdi fra trin 2 trækkes fra for at estimere mikrofonens forsinkelse. Den aktive mikrofon og et niveaumeter vises i trin 2; mikrofonen kan sidde i telefonen, ledningen eller headsettet. Lyden skal kunne afspilles uden automatisk pause, mens ørekoppen er ved mikrofonen.

Det er en kombination af **manuel AV-justering og automatisk akustisk måling**, ikke automatisk genkendelse af Bluetooth-modellen eller garanteret perfekt synk. Headsets, der filtrerer testlyden væk, kan forhindre målingen. Man kan da gemme lydsynk alene; mikrofontimingen er tydeligt markeret som ikke målt. Kalibreringen gælder den aktuelle lydopsætning. Ved registreret `devicechange` stoppes lyd/måling og den gemte kalibrering deaktiveres; tallene bevares, så brugeren kan genaktivere dem med samme udstyr. Browseren kan ikke pålideligt opdage alle fysiske ruteskift, så kalibreringen bør kontrolleres efter udstyrsskift. Medhørets fysiske forsinkelse kan ikke fjernes; kabel eller direkte hardwaremedhør er stadig bedre til dette.

`src/core/calibration.ts` bruger 35 ms sweeps fra 650 til 2300 Hz ved fem kendte positioner. Normaliseret korrelation ved højst 12 kHz søger forsinkelse op til 1.200 ms. Mindst fire detektioner med korrelation ≥0,45 og inden for ±25 ms af medianen kræves. Svag lyd, manglende pulser og varierende forsinkelse afvises. Negativ beregnet mikrofonforsinkelse ud over 10 ms tolerancen afvises også.

`src/core/sync.ts` gemmer én lokal kalibrering med særskilt forsinkelse for lytning, afspilning under sang og mikrofon (0–1.000 ms). Afspilningens visuelle tid er lydkontekstens tid minus outputforsinkelsen. Ved sang med klaver er start for mikrofonopsamling = planlagt klaverstart + outputforsinkelse under sang + mikrofonforsinkelse. Uden klaver er det = visuel start + mikrofonforsinkelse. Samme fulde forsøgsvarighed optages, så sidste tone ikke klippes. Rå frames og WAV får den korrigerede tidsreference, som scoringen bruger. Livepitch placeres ved det tidspunkt, lyden tilhører; den flyttes ikke kunstigt frem til nutiden. Feedback må stadig vente på mikrofon og analysevindue.

Hver gemt kalibrering får et ID. Sammenligningsnøglen får `:sync-ID`, og forsøget gemmer kalibreringens værdier, så korrigerede og ukorrigerede forsøg ikke blandes. Uden aktiv kalibrering bevares gamle nøgler og scoringversion 2. Den faktiske effekt skal også afprøves på brugerens iPhone og headset.

## Registertest

Indstillinger → Find dit stemmeregister. Brugeren synger først sin laveste behagelige tone og derefter sin højeste, hver i fire sekunder efter tre sekunders nedtælling. Appen bruger samme mikrofon- og pitchpipeline som træningen. Ingen reference afspilles under målingen, og målingerne gemmes ikke som træningsforsøg.

De første 400 ms ignoreres. Mindst 20 forskellige 50 ms bins med gyldig stemme kræves (ét sekund). Forskellen mellem 10.- og 90.-percentil skal være højst 70 cents; ellers skal tonen måles igen. Medianen afrundes til nærmeste halvtone. Resultatet er et forslag baseret på to stabile toner, ikke en automatisk afdækning af hele stemmens fysiologiske rækkevidde. Brugeren kan lytte til grænserne med klaver og godkende dem eller måle igen. Et register under syv halvtoner afvises uden at udvide det kunstigt. Afbrydelse eller fejl ændrer ikke det eksisterende register.

## Måle- og scoringprotokol v2

V2 beholder pointformlen og pitchdetektorens tærskler, men ændrer lydopsamlingen. Den tidligere `setInterval`-måling på UI-tråden kunne miste bins under skærmopdateringer: en stabil tone med en påført 650 ms pause sent i et femsekunders forsøg gav 88 % dækning og 88 point. AudioWorklet opsamler nu kontinuerlige samples på lydtråden. Den samme belastning giver 100 % dækning. Derfor får nye forsøg version 2; v1-historikken bevares og vises separat, så rettelsen ikke forveksles med sanglig fremgang.

Tonebanen bevarer samme visning fra reference til optakt og sang. Toneblokke bevæger sig fra højre mod venstre gennem en fast linje. Lydens ur styrer tidslinjen, og aktiv lydkalibrering justerer for den målte/indstillede indgangs- og outputforsinkelse. Stilhed vises som huller, aldrig som en pitch på nul.

1. Afspil og visualisér hele referencen efter 1,2 sekunders visuel optakt.
2. Brugeren starter mikrofonen med en knap. Tre sekunders visuel nedtælling. I de fire øvelser med klaverstøtte spilles referencen også under sang; i de øvrige øvelser er den stille.
3. AudioWorklet samler samplepræcise 50 ms pakker med et rullende 4096-sample-vindue. Pakkerne køes, selv når UI-tråden er optaget. Pitchy analyserer dem i rækkefølge ved enhedens sample rate. Det giver ca. 85–93 ms analysevindue ved 48/44,1 kHz. Livefeedback og ansatsmåling har derfor en lille, enhedsafhængig forsinkelse. Dette er ikke laboratoriepræcis ansatsmåling.
4. Forkast signaler med RMS < 0,008, MPM-clarity < 0,9 eller pitch uden for 65–1500 Hz. Der anvendes ingen oktavfoldning og ingen kunstig fastlåsning til måltonen.
5. Del tidslinjen i faste 50 ms bins. Første sample i hver bin tæller; manglende bins er tavshed. Dette forhindrer ekstra frames i at hæve vægten. Sangens varighed og sidste pakke bestemmes af samples, ikke af UI-timere. Skærmfeedback kan blive forsinket under belastning, men allerede opsamlet lyd går ikke tabt.
6. **Præcision:** middelværdi af absolut afvigelse i cents fra hver planlagt tone efter et fast indsvingsrum.
7. **Stabilitet:** pooled RMS-afvigelse omkring den enkelte tones egen middelværdi, efter indsvingsrummet. En stabil forkert tone har god stabilitet, men dårlig præcision.
8. **Ansats:** middelværdi af absolut centafvigelse i de første 250 ms fra første detekterede stemme i hver planlagt tone. Måler pitch ved ansats, ikke reaktionstid.
9. Delpoint: `max(0, 100 − 1.25 × cents)` for præcision/ansats, `max(0, 100 − 2 × cents)` for stabilitet. Vægtet sum × tonedækning, afrundet til 0–100. Tavshed giver 0 og null-målinger. Afbrudte forsøg gemmes ikke.

| Øvelse            | Præcision | Stabilitet | Ansats | Indsvingsrum pr. tone |
| ----------------- | --------: | ---------: | -----: | --------------------: |
| Find en tone      |      85 % |       15 % |    0 % |                0,60 s |
| Hold tonen        |      45 % |       55 % |    0 % |                0,40 s |
| Ram tonen direkte |      40 % |       10 % |   50 % |                   0 s |
| Lille interval    |      70 % |       15 % |   15 % |                0,15 s |
| Stort interval    |      65 % |       15 % |   20 % |                0,15 s |
| Tre toner         |      70 % |       15 % |   15 % |                0,12 s |
| Melodi            |      70 % |       15 % |   15 % |                0,10 s |

Sammenligningsnøglen indeholder scoringversion, øvelse, måltoner, varigheder og om medhør var aktiveret. Medhør tilføjer `:monitor`; tidligere nøgler uden medhør bevares uændret. Visningen af et bestemt toneforløb blander aldrig forskellige nøgler. Den særskilt mærkede oversigt over varieret træning kan samle forskellige toner inden for samme træningskontekst, som beskrevet ovenfor. Skiftende udstyr, støj og mikrofonafstand kan påvirke resultater; brug samme opsætning til sammenligning. Scoren er et transparent træningsmål, ikke klinisk valideret. Naturlig vibrato tæller som variation i stabilitetsøvelsen. En ændring af scoringsregler eller detector-tærskler skal øge `SCORING_VERSION`.

## Tests

`npm test`: algoritmetests, inklusive rene og harmoniske toner over hele registeret ved 44,1/48 kHz, detuning, baggrundsstøj, tavshed, ugyldige signaler, monotonicitet, oktavfejl, manglende toner, frame-duplikater, ansats, stabilitet, registergrænser og lagringsfejl. Rundevarianter testes for alle understøttede registerkombinationer, unikhed og uændrede historiknøgler. Registermålingen testes med vibrato, oktavudfald, glid, tavshed, utilstrækkelig dækning og ugyldige data. End-to-end algoritmetests går fra syntetiske bølgeformer gennem sampleopsamling og Pitchy til melodiscore. De kontrollerer også delvise slutpakker, alle toner helt til slutningen, og at ægte tavshed ikke fyldes ud.

`npm run test:e2e`: browserforløb i Chromium med syntetisk mikrofon via Web Audio (ægte analyser/pitchdetektor/scoring), 8 browserforløb dækker øvelsesmenu → lyt → syng → resultat, gentagelse og næste forløb, mikrofonafvisning, stop og browserens tilbageknap (med kontrol af frigivet mikrofon), bevarelse af V1-historik, offline/reload på øvelsesruter, responsive størrelser fra 320 px til desktop og runtimefejl. Installer Chromium med `npx playwright install chromium` eller brug `/usr/bin/chromium` lokalt. CI installerer Playwrights Chromium.

Fire ekstra browserforløb kontrollerer klaverafspilning uden oscillatorer, at alle toner stopper ved referenceafslutningen, at alle 49 MIDI-toner fra C2 til C6 kan renderes offline inden for 12 cents i et tidligt stabilt målevindue, genforsøg efter en lydfilfejl og afbrydelse under indlæsning.

Fire yderligere browserforløb dækker en komplet runde offline med fem særskilte historiknøgler, registertest og klaverpreview offline, eksplicit anvendelse og lagring af registeret, afvisning af for smalle registre samt afbrydelse med frigivelse af mikrofonen.

Tre yderligere browserforløb dækker en stabil tone under 650 ms UI-blokering, 100 % tonedækning, lokal genafspilning med korrekt pitch og varighed offline, Safari-audiosessionens skift (mock), bevaret tonebane med bevægelse mod fast markør samt gemt lydstyrke.

Fem yderligere browserforløb dækker intro og medhør: vedvarende klavertone offline, visning af den faktiske mikrofonlabel og fjernelse ved stop, uafhængig detektion af en anden sunget tone, justering og afbrydelse af medhør, toneskift uden ny mikrofonadgang, nulstilling ved genåbning og skift af lydudstyr samt adskilte historikker med samme score for samme mikrofoninput. Alle 49 understøttede klavertoner renderes over loopovergange og kontrolleres for pitch og klarhed; afbrydelse under sampleindlæsning må aldrig starte forsinket lyd. Unit-tests kontrollerer loopovergange i fem registre, kontinuerlig opsamling og bagudkompatible historiknøgler.

Fire browserforløb tester lydkalibrering og klaverstøtte: separate afspilnings-/mikrofontests, akustisk loopback gennem Web Audio og AudioWorklet, lagring og deaktivering ved udstyrsskift, afvisning og afbrydelse af dårlige målinger, samt et to-toneforløb med 620 ms kunstig samlet output-/inputforsinkelse. Det korrigerede forsøg skal få mindst 94 point og forbedres med over 15 point i forhold til samme forsinkede input uden korrektion. En separat kontrol måler, at en 400 ms outputjustering også flytter referencegrafens ankomst. Unit-tests dækker 0–1.100 ms forsinkelse ved 44,1/48 kHz, støj, ekko, mistede testlyde, forkert timing, lagring og adskilte historiknøgler.

De nye generatortests kontrollerer alle elleve øvelsestyper, registergrænser, entydige og varierede forløb, begge retninger, perfekte pitchframes gennem scoringen, bevarelse af den faste bank, historikadskillelse og validering af metadata. Tre yderligere browserforløb kontrollerer nye forløb og gentagelser offline, begge historikvisninger, kompatibilitet med gamle træningslinks og mikrofontestens niveauvisning, automatisk stop, navigation, baggrundsskift, afvisning og sen tilladelse efter annullering.

Nye tests kontrollerer sample-præcise optagevinduer ved 44,1/48 kHz, alle sværhedsgraders registergrænser, rullende mestringskrav, permanent godkendelse, fri/daglig fælles kredit, adaptiv prioritering og cirka ti minutters varighed. Browserforløb tester det samlede offline-pas med én mikrofonåbning, fem gemte resultater, hovedtrådsblokering, afspilning af den præcise optagelse, pause uden falske point, fuldskærmsbaner og separat Bluetooth-output/inputkorrektion. Tidligere lyd- og scoringforløb testes fortsat via deres kompatible direkte links.

**Manuel fysisk iPhone-test er stadig nødvendig:** tillad/afvis mikrofon; syng enkelttone og melodi; skift app under et forsøg; installér på hjemmeskærmen; genåbn offline; kontrollér historie efter genstart. Browseremulering og syntetisk lyd erstatter ikke en rigtig sangstemme og iOS-lydhardware.

## GitHub Pages

Workflowet `.github/workflows/deploy.yml` kører tests, bygger med korrekt repository-basepath, tester produktionsbuildet i browser og deployer `dist` ved push til `main`. PRs testes uden deployment.

1. Opret et tomt repository og push koden til `main`.
2. Vælg **Settings → Pages → Source → GitHub Actions**.
3. Push en ændring eller start workflowet manuelt.

For lokal kontrol af repository-stien:

```sh
BASE_PATH=/klang/ npm run build
TEST_BASE_PATH=/klang/ npm run test:e2e
```

Den færdige app kan også hostes som statiske filer på anden HTTPS-hosting. Historik følger ikke med til en ny adresse. Ingen hemmeligheder eller miljøvariabler behøves.

## Klavertoner og licens

Referencen bruger **Salamander Grand Piano**, optaget af **Alexander Holm** (Yamaha C5), hentet fra [Tonejs/audio](https://github.com/Tonejs/audio/tree/master/salamander). Lydene er licenseret under [Creative Commons Attribution 3.0](https://creativecommons.org/licenses/by/3.0/). Den oprindelige licensinformation ligger i `public/audio/piano/SOURCE-LICENSE.txt`, og kreditering findes også i appens indstillinger.

MP3-filerne er uændrede. Ved afspilning transponeres nærmeste sample højst én halvtone. Der korrigeres desuden for en lille målt stemningsafvigelse pr. sample (`piano-samples.json`): median af MPM-afvigelser med klarhed ≥0,95 i 4096-sample-vinduer ved 48 kHz, målt hvert 50 ms fra 150–750 ms. Naturlig variation og overtoner i et akustisk klaver bevares. Hver sample peak-normaliseres til højst 0,9 (maksimal gain 12) og ganges med brugerens lydstyrke, som starter på 85 %. Der bruges 3 ms indfasning og 120 ms udtoning før hver tones slutning. Safari sættes til playback ved reference og genafspilning og play-and-record ved mikrofonbrug; efter optagelse lukkes capture-konteksten, så efterfølgende afspilning får en frisk kontekst. Den valgte lydudgang styres stadig af iOS. Den faktiske hovedtelefonrute kræver test på telefonen. Hele klaverbanken precaches til offlinebrug. Toner, øvelsesvarighed og pointformlen er uændrede; opsamlingen har fået målemetode 2.
