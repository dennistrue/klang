# Pitch Story

[Åbn Pitch Story](https://dennistrue.github.io/klang/) · [Første lektion, spil og medaljer](docs/playability-review.md) · [30 mobilskærme (PDF)](docs/review/pitch-story-start-og-spil.pdf) · [Opgaveliste](docs/roadmap.md) · [Design](DESIGN.md) · [Illustrationer](docs/pitch-story-artwork.md)

Pitch Story er en PWA med engelsk brugerflade til intonationstræning i sang. Den har 30 trin i seks kapitler. Vælg et åbent trin eller et automatisk pas på 5, 10, 15 eller 20 minutter. Ét tryk starter et sammenhængende lyt/syng-pas. Resultater og målinger bliver på enheden. Optagelser kan genafspilles lokalt efter passet og findes kun midlertidigt i hukommelsen. Der er ingen konto, backend eller analysetjeneste.

**Første lektion** åbnes med **Start first lesson**. Lyt til én tone, følg nedtællingen og syng “ah”, når blokken når linjen. Ét sekund på måltonen i ét af fem forsøg giver bronze og åbner kapitel 2. Med **Warm up first** kan man først øve de samme toner uden point i hovedtelefoner. Ved problemer med tonelejet åbner **Find your range** en guidet registertest.

## [Pyramids](https://dennistrue.github.io/klang/#pyramids)

Vælg **Pyramids** ved siden af **Daily practice**. Syng *i* på slag 1–2–3 og slip på 4. Syng toppen to gange med en pause imellem. **Major scale** med **2** eller **12** giver de to originale forløb, tilpasset dit register. Prøv også faste intervaller eller **Mixed intervals** med nye spring i hver pyramide. **Key & sound** styrer første tone, afstanden mellem pyramiderne og valget af klaver, sinustone eller korte stiktoner i pauserne.

**Preview** virker uden mikrofon. **Sing & score** giver særskilt score for hver tone og pyramide. I **Progress** kan du følge din udvikling eller øve en bestemt pyramide igen. [Se tonefølger, lyd og bedømmelse](docs/pyramids.md).

## [Songs](https://dennistrue.github.io/klang/#songs)

Fra forsiden kan du vælge **Songs** og synge hele afsnit eller udvalgte linjer. _Auld Lang Syne_ og _Silent Night_ følger med. Et privat link åbner _Forrest Gump_ og _No Surprises_ i appen. Du kan også indsætte linket eller koden under **Unlock songs**. En tidligere installeret kopi af _No Surprises_ giver automatisk adgang til _Forrest Gump_, når du åbner **Songs** med internetforbindelse. Begge kan derefter øves offline.

Alle fire sange har klaverakkompagnement. Vælg et forløb i **Choose lines**. Under **Preview** kan du slå **Melody** fra og lytte til akkompagnementet alene. Når du selv synger, spiller klaveret kun akkorderne, medmindre du slår **Melody guide** til. Brug hovedtelefoner, så mikrofonen kun opfanger stemmen.

**Sing & score** giver 0–100 point pr. linje og pr. helt afsnit. I **Progress** kan du se ændringen over tid og prøve den valgte linje igen. Tidligere forsøg med band er bevaret i deres egne serier. Se [vejledning, målemetode og kilder](docs/songs.md).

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

`AppUpdate` henter den samlede service worker uden browserens scriptcache. Den undersøger, om der er en opdatering ved genåbning og hvert femte minut, højst én gang i minuttet. Efter en afbrudt forbindelse kan den prøve igen med det samme. En ny version downloades i baggrunden. **Update app** vises i menuen, når alle filer til offlinebrug er klar og eventuelle dialogvinduer er lukket. Brugerens tryk aktiverer opdateringen. Sang, registertest, lydkalibrering og mikrofontest i andre vinduer kan fortsætte.

Hvis en ældre udgave ikke får knappen frem, kan du lukke hjemmeskærmsappen og eventuelle Pitch Story-faner helt og åbne appen igen med internetforbindelse. Behold appen og dens lokale data. Historikken ligger i `localStorage`.

`tests/update.spec.ts` afprøver en ventende opdatering under et mikrofonpas, flere vinduer, afbrudte downloads, genopkobling, bevaret historik og genåbning offline.

## Visuel retning

Pitch Story bruger en illustreret læringssti, varme lyse flader, mørk blommefarve under sang og abrikosfarvede handlinger. Stien er appens hjem. Det øverste kort viser næste skridt, og kortet Daily practice åbner valg til et længere pas. Hvert trin har sin egen historik. Under sang bruger tonebanen skærmens fulde bredde. Se [DESIGN.md](DESIGN.md).

## Arkitektur

React + TypeScript + Vite. Web Audio afspiller klavertoner eller en valgt sinustone og analyserer mikrofonen. Kun eksplicit aktiveret medhør forbinder mikrofonen til lydudgangen; målingen har sin egen ubehandlede signalvej. Pitchy 4 bruger McLeod Pitch Method (MPM). `vite-plugin-pwa` genererer manifest og service worker. Skrifttyper, ikoner og kode caches lokalt.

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
- `src/core/pitchGoal.ts`, `feedback.ts`, `evidence.ts`: tid på tonen, retning, feedback og sammenlignelige målinger pr. tone.
- `src/core/scoring.ts`: ren, versioneret scoring uden UI-afhængigheder.
- `src/pyramids/` rummer intervalmønstre, toneartsskift, lydguide, visning og separat historik for pyramider. `src/core/grand.ts` afspiller det samme klaver i Pyramids og Songs.
- `src/songs/` rummer sangkatalog, nodeplan, lyd, sangskærm, linjevalg, resultater og afsnitshistorik.
- `src/core/storage.ts`: versioneret localStorage, validering og JSON-eksport.
- `src/core/games.ts`, `GameStage.tsx`, `games.css`: tre aktive spil med tre niveauer hver og historiske målinger for fire tidligere spil.
- `src/core/curriculum.ts`: 30 stitrin, faste hjælpemidler, medaljer og kapiteloplåsning udledt af historikken.
- `src/core/plans.ts`: lokal 40/40/20-plan for nyt/forbedring/repetition, varighedsvalg, No headphones og stabil genoptagelse.
- `src/core/session.ts`, `SessionPlayer.tsx`: sammenhængende reference/sang-tidslinje, pause og samlet resultat.
- `src/components/Today.tsx`, `Trail.tsx`: automatisk træning og den fælles snoede læringssti.
- `src/core/levels.ts`, `LevelSession.tsx`, `Lesson.tsx`: kompatibilitet med tidligere gemte niveauer og direkte øvelseslinks. De nye menuer bruger `#pas/...`.
- `src/components/History.tsx`: kurver og tabel for hvert toneforløb.
- `src/App.tsx`: appens navigation med hash-ruter til øvelser, udvikling og indstillinger.
- `src/components/Library.tsx`, `Lesson.tsx`, `Settings.tsx`: øvelsesmenu, dedikerede træningsskærme og indstillinger.
- `src/hooks/usePractice.ts`: styring af lydforløb, afbrydelse og lagring af gennemførte forsøg.

Alle sangmål ligger i det valgte register inden for C2–C6. Øvelser, der kræver mere plads, venter. Instrumental baggrund kan ligge uden for sangregisteret. **Nye forløb** er standard for alle elleve øvelser med score. Hver runde trækker fem forløb, så vidt muligt unikke. Generatoren vælger enkelttoner fra fem bånd i registeret, små intervaller på 1–3 halvtoner, større intervaller på 4–7, og tre-/femtonemelodier med både stigende, faldende og vendende bevægelser. Melodier dannes som bevægelser i en dur-/molskalas fem første toner, højst en kvint i omfang og højst fire halvtoner pr. spring. Mønstrene transponeres gennem registeret. Rækkefølgen blandes. De seneste 20 gennemførte forløb i øvelsestypen samt den netop afsluttede runde undgås, når der findes alternativer i den aktuelle kategori. Et smalt register kan nødvendiggøre gentagelser. Generatoren bruger endelige kandidatlister og kan ikke sidde fast i en genforsøgsløkke. Tempo og varighed bevares for øvelsestypen.

Faste øvelsesbanker findes kun til gamle direkte links. Nye pas randomiseres altid og gemmer register, generatorversion, færdighedstrin, niveau og protokol. Historikken adskiller niveauer, medhør og lydkalibrering. Appen bruger stadig scoringsversion 2. Ældre forsøg kan tælle til medaljer, når de gemte målinger dokumenterer, at kravene er opfyldt.

## Dagens træning og læringssti

**Daily practice** bruger samme trin, målinger og medaljer som stien. **No headphones** udelader samtidig støtte, Hold Your Ground og Harmony Builder. Et nyt begynderpas starter med en enkelt tone, med støtte hvis der er hovedtelefoner. Et pas tilstræber 40 % nye opgaver, 40 % forbedring af bronze og sølv og 20 % repetition. Tomme puljer omfordeles. Svaghed beregnes fra op til ti nyere sammenlignelige forsøg, hvoraf mindst tre skal have 60 % tonedækning. En ubrugt plan kan følge et nyt fokus. Påbegyndte planer genoptages med stabile opgave-ID'er og uden arkiverede spil.

**Your session mix** viser rækkefølge og antal forsøg pr. runde. Når samme øvelse kommer igen, står der eksempelvis **Round 2**. Genoptager du et afbrudt pas, kan du se, hvor mange forsøg du allerede har gennemført i hver runde.

De 21 klassiske trin omfatter Match pitch, Hold steady, Start on pitch, Intervals, Melodies og varianter med støtte eller skjult tonehøjde. Ni trin bruger spillene Missing Notes, Hold Your Ground og Harmony Builder. Tidligere resultater fra Pitch Detective, Glide & Land, Pitch Memory og Transpose It kan åbnes fra **Settings → App & data → All saved results**. **Export history** gemmer målingerne i en JSON-fil.

Første kapitel kræver bronze på ét valgfrit trin. Kapitel 2 kræver ét kernetrin og de senere kapitler to hver. Kravet begrænses af, hvad registeret tillader. Optjente medaljer bevares. Målinger fra forskellige registre lægges aldrig sammen for at opnå en medalje. Den fælles scoring er fortsat version 2. [Spilgennemgangen](docs/playability-review.md) beskriver samtlige tærskler, hvordan ældre forsøg tæller og hvad der sker ved meget smalle registre.

## Sammenhængende pas

`AudioEngine.session` åbner mikrofonen én gang pr. sammenhængende del og forbereder klaverbuffere før afspilning. Hver opgave har reference, forberedelse, sang og hvile. Nedtællingen bruger tre halve sekunder og følger lydens ur. I Missing Notes følger nedtællingen hvert enkelt hul. Efter en opgave er der to sekunders pause og efter en blok tre. `CaptureQueue` opsamler kun svarvinduerne på lydens ur. UI-blokeringer kan forsinke visningen. Hvert afsluttet forsøg gemmes straks, og den sidste pakke skal være modtaget før afslutningsskærmen.

Pause, baggrundsskift og ændret lydudstyr frigiver mikrofonen og stopper planlagte toner. Færdige forsøg bevares; et ufærdigt forsøg starter med en ny reference ved genoptagelse. Ingen delvise forsøg scores. Dagsplanen kan fortsættes efter genåbning. Optagelser fra det aktuelle pas kan afspilles efter afslutningen, men overlever ikke, at siden forlades.

Mikrofonruten er aktiv under både reference og sang i et sammenhængende pas. Derfor bruges kalibreringens **captureOutputMs** til begge, mens **inputMs** flytter optagevinduet separat. Ren genafspilning bruger fortsat **playbackMs**. Der foretages ingen automatisk Bluetooth-detektion, og fysisk forsinkelse i live-medhør kan ikke fjernes af tidskorrektion.

## Træn dit eget øre

De tre **By ear**-trin træner enkelttoner, intervaller og melodier. Referencen vises med tonehøjde, og under sang ser man kun rytme og varighed. Stemme, tonehøjde, præcisionssignaler og vurdering af hvert forsøg er skjult frem til opsummeringen. Hjælpemidlerne følger det enkelte trin og indgår i protokollen for sammenlignelige forsøg.

## Opvarmning og medhør

**Warm up first** er tilgængelig i begge udgaver af Match pitch 1, også efter den første medalje. Opvarmningen begynder med lektionens første tone. Alle lektionens toner kan vælges. Hovedtelefoner bekræftes, inden den vedvarende støttetone starter. En stemmeviser viser afvigelsen fra måltonen, og brugeren bestemmer tempo og varighed. Opvarmningen gemmer ingen optagelse eller score. Ved retur bevares lektionens forløb. En separat fri version er fortsat tilgængelig via `#oevelse/follow`.

**Voice monitoring** kan vælges i Settings, opvarmningen eller inden et pas. Det virker i intro, bedømte forsøg og registertest. Standard er slukket; hovedtelefoner skal bekræftes, før det kan aktiveres. Niveauet starter på 20 % med maksimum 60 % og en kompressor på udgangen. Mikrofonens rå signal går separat til pitchmåling og forsøgsoptagelse, uden klavertone eller medhørsbehandling. Medhør og hovedtelefonbekræftelse nulstilles ved genindlæsning, baggrundsskift og registreret skift af lydudstyr. En igangværende mikrofonmåling stoppes ved skift af lydudstyr.

## Mikrofon på iPhone

Pitch Story beder om systemets standardmikrofon uden et bestemt `deviceId`. Appen viser navnet fra den aktive mikrofon (`MediaStreamTrack.label`) under mikrofontest, opvarmning, registertest og mikrofonkalibrering. Det ryddes straks, når optagelsen stopper. Et tomt navn vises som “Systemets standardmikrofon”; et generisk navn må ikke tolkes som sikker identifikation af en fysisk mikrofon. Ingen ekstra mikrofonadgang indhentes for at vise hjælpen. **Test microphone** i Settings åbner først input efter et tryk, viser den faktiske tracklabel og et lydniveaumeter og stopper automatisk efter ti sekunder. Den giver besked ved meget svagt signal eller peaks over 0,98. Meteret viser lyd, ikke sikker identifikation af en sangstemme eller en fysisk mikrofon. Ingen WAV eller historik gemmes, og der afspilles intet medhør. Stop, navigation, baggrundsskift, lydudstyrsskift og en forsinket tilladelse efter annullering frigiver mikrofonen.

Uden headset vælges normalt iPhonens mikrofoner; Bluetooth kan få iOS til at bruge headsettets mikrofon. Safari giver normalt ikke individuel kontrol over de indbyggede mikrofoner. Til telefonmikrofon: stil eller hold telefonen ca. 20–30 cm fra munden, lidt til siden, med bunden fri. Til headsetmikrofon: bær headsettet normalt. Brug samme placering og lydudstyr ved sammenligning af resultater. Vejledningen findes under **Settings → Your microphone**.

## Støttelyd

**Support sound** giver valget mellem **Piano** og **Sine tone** før et pas med støtte og i Settings. Valget gemmes lokalt og registreres på de opgaver, der bruger støttelyden. Fire trin har medspil under sang af enkelttoner og toneforløb. Klaverstøtten bruger fasejusterede loops af klaveroptagelser. Almindelige soloforsøg bruger stadig en klaverreference før sangen. Hovedtelefoner forhindrer, at støtte fra højttaleren bliver målt som brugerens stemme. Indstillingen skifter hverken mikrofon eller medhør.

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

**Find your range** begynder med en behagelig tone og guider i små skridt nedad og opad. Brugeren vurderer komfort efter hvert forsøg. Man må gerne glide og synge ved siden af klaverguiden. Ved mindst tre halvtoners komfortområde ligger træningsområdet én halvtone inde fra begge grænser, afrundet indad. Kun **Use training range** ændrer registeret. [Registertesten](docs/range-comfort-plan.md) beskriver valgfrie udvidelser og gentest.

## Måle- og scoringprotokol v2

V2 beholder pointformlen og pitchdetektorens tærskler, men ændrer lydopsamlingen. Den tidligere `setInterval`-måling på UI-tråden kunne miste bins under skærmopdateringer: en stabil tone med en påført 650 ms pause sent i et femsekunders forsøg gav 88 % dækning og 88 point. AudioWorklet opsamler nu kontinuerlige samples på lydtråden. Den samme belastning giver 100 % dækning. Derfor får nye forsøg version 2; v1-historikken bevares og vises separat, så rettelsen ikke forveksles med sanglig fremgang.

Tonebanen bevarer samme visning fra reference til optakt og sang. Toneblokke bevæger sig fra højre mod venstre gennem en fast linje. Lydens ur styrer tidslinjen, og aktiv lydkalibrering justerer for den målte/indstillede indgangs- og outputforsinkelse. Stilhed vises som huller, aldrig som en pitch på nul.

1. Ét tryk på **Start session** åbner mikrofonen. Efter optakten afspilles og vises referencen.
2. Efter nedtællingen synger brugeren alene eller med det aftalte akkompagnement. Ved ældre enkeltøvelser på direkte links kan afspilning og sang stadig startes hver for sig.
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

Kør `npm run test:e2e` mod produktionsbuildet. Playwright bruger én browserproces ad gangen pr. maskine. Ved test af Pages-stien køres `BASE_PATH=/klang/ npm run build` efterfulgt af `TEST_BASE_PATH=/klang/ npm run test:e2e`. Lokalt anvendes `/usr/bin/chromium`, og CI installerer Playwrights Chromium.

Browserprøverne dækker bl.a. hele første lektion, afvisning af mikrofon, en stemme uden for registeret, offline-genåbning, de aktive spil, afbrudte pas, bevaret historik, lagerfejl, genafspilning, opdatering, tonebane, headset og lydkalibrering. De bruger syntetiske bølgeformer gennem Web Audio, AudioWorklet, Pitchy og scoringen. Almindelige prøver bruger en selvstændig virtuel mikrofon via MediaStream. Prøver af præcise måleintervaller bruger en oscillator på optagelsens ur for at undgå stilhed fra overførslen mellem to uafhængige browserure.

Lydprøverne omfatter 49 klavertoner, vedvarende loops, en 650 ms blokering af hovedtråden, akustisk loopback samt et to-toneforløb med 620 ms kunstig samlet output- og inputforsinkelse. Det korrigerede forsøg skal få mindst 94 point og forbedres med over 15 point. En separat kontrol måler, at en 400 ms outputjustering også flytter referencegrafens ankomst.

En fysisk iPhone er stadig nødvendig for at afprøve mikrofontilladelser i iOS, en sunget enkelttone og melodi, skift mellem apps, lydruter med og uden headset, installation, offline-genåbning og historik efter genstart. Browserprøverne kan ikke bekræfte lydforholdene på en bestemt telefon.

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

**Songs** bruger de samme klaveroptagelser til indtælling, akkompagnement og valgfri melodistøtte. Til de dybeste bastoner kan en optagelse transponeres tre halvtoner ned. Afspilleren udligner niveauet i anslaget og justerer stereokanalerne, så klaveret også høres i mono. Web Audio planlægger otte sekunders klaver ad gangen. Når en browsertimer er forsinket, spiller de planlagte toner videre. Pause og melodikontakten i **Preview** virker stadig med det samme. Mikrofonen og målingernes tidsvinduer følger deres hidtidige tidsplan.

**Øvelserne på stien** bruger de uændrede MP3-filer. Ved afspilning transponeres nærmeste sample højst én halvtone. Der korrigeres desuden for en lille målt stemningsafvigelse pr. sample (`piano-samples.json`): median af MPM-afvigelser med klarhed ≥0,95 i 4096-sample-vinduer ved 48 kHz, målt hvert 50 ms fra 150–750 ms. Naturlig variation og overtoner i et akustisk klaver bevares. Hver sample peak-normaliseres til højst 0,9 (maksimal gain 12) og ganges med brugerens lydstyrke, som starter på 85 %. Der bruges 3 ms indfasning og 120 ms udtoning før hver tones slutning. Safari sættes til playback ved reference og genafspilning og play-and-record ved mikrofonbrug; efter optagelse lukkes capture-konteksten, så efterfølgende afspilning får en frisk kontekst. Den valgte lydudgang styres stadig af iOS. Den faktiske hovedtelefonrute kræver test på telefonen. Hele klaverbanken precaches til offlinebrug. Toner, øvelsesvarighed og pointformlen er uændrede; opsamlingen har fået målemetode 2.
