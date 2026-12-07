# Klang

En lille dansk PWA til intonationstræning i sang. En fri intro med vedvarende klavertone, syv åbne øvelsestyper med fem forløb i hver runde, guidet registertest, valgfrit medhør i hovedtelefoner, pitchgraf i realtid, automatisk scoring og lokal historik. Ingen konto, backend eller eksterne analysetjenester. Sang kan genafspilles lokalt fra en midlertidig optagelse på resultatskærmen; lyden gemmes ikke i historikken.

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

## Arkitektur

React + TypeScript + Vite. Web Audio afspiller optagede klavertoner som reference og analyserer mikrofonen. Kun eksplicit aktiveret medhør forbinder mikrofonen til lydudgangen; målingen har sin egen ubehandlede signalvej. Pitchy 4 bruger McLeod Pitch Method (MPM). `vite-plugin-pwa` genererer manifest og service worker. Skrifttyper, ikoner og kode caches lokalt.

- `src/core/exercises.ts`: faste øvelser, tonefunktioner og deterministisk transponering.
- `src/core/rounds.ts`: fem faste varianter pr. øvelsestype; Fisher–Yates blander rækkefølgen.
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
- `src/hooks/useMonitoring.tsx`, `src/components/MonitoringControls.tsx`: sessionsbaseret medhør med hovedtelefonbekræftelse og lydstyrke.
- `src/core/scoring.ts`: ren, versioneret scoring uden UI-afhængigheder.
- `src/core/storage.ts`: versioneret localStorage, validering og JSON-eksport.
- `src/components/History.tsx`: kurver og tabel for hvert toneforløb.
- `src/App.tsx`: appens navigation med hash-ruter til øvelser, udvikling og indstillinger.
- `src/components/Library.tsx`, `Lesson.tsx`, `Settings.tsx`: øvelsesmenu, dedikerede træningsskærme og indstillinger.
- `src/hooks/usePractice.ts`: styring af lydforløb, afbrydelse og lagring af gennemførte forsøg.

Alle toner ligger inden for brugerens register. Registeret skal spænde over mindst syv halvtoner, så alle øvelser er mulige. MIDI 36–84 understøttes som grænser. Hver øvelsestype har fem forskellige, faste toneforløb for det valgte register. En runde indeholder alle fem i blandet rækkefølge uden gentagelser. Enkelttoner fordeles i registeret; flertonemønstre transponeres centralt. Den første variant bevarer V1-tonerne og deres historik. Efter hvert forløb kan brugeren gentage de samme toner eller fortsætte. Alle gennemførte forsøg gemmes straks, også ved en afbrudt runde. Rundens afslutning viser gennemsnittet af det seneste forsøg i hvert forløb; selve rundesammendraget er midlertidigt. Historikken grupperer fortsat efter præcise toner, varighed og scoringversion. Noteetiketter bruger international notation (B = dansk H).

## Automatisk demo

Åbn `#demo` eller vælg **Se Klang i aktion** i øvelsesmenuen. Ét tryk starter en cirka ét minut lang rundvisning: vedvarende tone → klaverreference → simuleret sang med tonebane → beregnet score og genafspilning → registertest → historik. Man kan pause/genoptage, slå lyden fra, springe mellem kapitler og vælge alle syv øvelsestyper, deres fem forløb og fem forskellige typer simuleret sang.

Demoen genbruger de rigtige klaversamples, tonebanen, pitchgrafen, scoringfunktionen og historikvisningen. Pitchinput og historik er tydeligt markerede eksempeldata; den syntetiske, harmoniske stemme er ikke en optagelse af en person. Registereksemplet bruger C3–C5, og øvelserne bruger et fast demoregister G3–G4. Egne resultater og indstillinger ændres ikke. Medhør og udstyrets reelle forsinkelse kan ikke vurderes i demoen.

`src/core/demo.ts` genererer reproducerbare pitchforløb, eksempelresultater og en midlertidig WAV. `src/core/demoPlayer.ts` kan kun afspille lyd; den har ingen mikrofon- eller lagringsadgang. Afspilning og animation deler ét AudioContext-ur. Pause stopper begge, skift til baggrunden pauser automatisk, og exit rydder lydkilder og Blob-URL. Demoen fungerer også offline efter caching.

## Trin 0 og medhør

**Syng med tonen** ligger før de syv bedømte øvelser. Brugeren vælger mellem fem toner inden for sit register og synger, mens en klavertone fortsætter. Et cirka 0,8 sekunders udsnit af den rigtige klaveroptagelse loopes med fasejusteret crossfade, så der ikke kommer gentagne anslag eller pauser. En stemmeviser viser afvigelsen fra måltonen; man bestemmer selv tempo og varighed. Ingen score, optagelse eller historik gemmes i introen. Hovedtelefoner skal bekræftes, så referencen ikke går direkte fra højttaler til mikrofon og bliver målt som brugerens stemme.

**Medhør** vælges i Indstillinger eller i introøvelsen. Det virker i intro, bedømte forsøg og registertest. Standard er slukket; hovedtelefoner skal bekræftes, før det kan aktiveres. Niveauet starter på 20 % med maksimum 60 % og en kompressor på udgangen. Mikrofonens rå signal går separat til pitchmåling og forsøgsoptagelse, uden klavertone eller medhørsbehandling. Medhør og hovedtelefonbekræftelse nulstilles ved genindlæsning, baggrundsskift og registreret skift af lydudstyr. En igangværende mikrofonmåling stoppes ved skift af lydudstyr.

Der er **ingen Bluetooth-kalibrering eller automatisk latency-kompensation**. Lydens ur holder den interne tidslinje stabil, men måler ikke hele vejen gennem mikrofon, operativsystem og hovedtelefoner. Bluetooth kan give et tydeligt forsinket medhør; kabel eller lydudstyr med direkte hardwaremedhør er bedre til dette. Appen kan ikke pålideligt identificere hovedtelefonruten i alle browsere. Den faktiske forsinkelse og rute skal testes på brugerens iPhone og hovedtelefoner.

## Registertest

Indstillinger → Find dit stemmeregister. Brugeren synger først sin laveste behagelige tone og derefter sin højeste, hver i fire sekunder efter tre sekunders nedtælling. Appen bruger samme mikrofon- og pitchpipeline som træningen. Ingen reference afspilles under målingen, og målingerne gemmes ikke som træningsforsøg.

De første 400 ms ignoreres. Mindst 20 forskellige 50 ms bins med gyldig stemme kræves (ét sekund). Forskellen mellem 10.- og 90.-percentil skal være højst 70 cents; ellers skal tonen måles igen. Medianen afrundes til nærmeste halvtone. Resultatet er et forslag baseret på to stabile toner, ikke en automatisk afdækning af hele stemmens fysiologiske rækkevidde. Brugeren kan lytte til grænserne med klaver og godkende dem eller måle igen. Et register under syv halvtoner afvises uden at udvide det kunstigt. Afbrydelse eller fejl ændrer ikke det eksisterende register.

## Måle- og scoringprotokol v2

V2 beholder pointformlen og pitchdetektorens tærskler, men ændrer lydopsamlingen. Den tidligere `setInterval`-måling på UI-tråden kunne miste bins under skærmopdateringer: en stabil tone med en påført 650 ms pause sent i et femsekunders forsøg gav 88 % dækning og 88 point. AudioWorklet opsamler nu kontinuerlige samples på lydtråden. Den samme belastning giver 100 % dækning. Derfor får nye forsøg version 2; v1-historikken bevares og vises separat, så rettelsen ikke forveksles med sanglig fremgang.

Tonebanen bevarer samme visning fra reference til optakt og sang. Toneblokke bevæger sig fra højre mod venstre gennem en fast linje. Lydens ur styrer tidslinjen; indgangs- og Bluetooth-forsinkelse kan stadig afhænge af enheden. Stilhed vises som huller, aldrig som en pitch på nul.

1. Afspil og visualisér hele referencen efter 1,2 sekunders visuel optakt.
2. Brugeren starter mikrofonen med en knap. Tre sekunders visuel nedtælling, ingen reference under sang.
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

Sammenligningsnøglen indeholder scoringversion, øvelse, måltoner, varigheder og om medhør var aktiveret. Medhør tilføjer `:monitor`; tidligere nøgler uden medhør bevares uændret. Grafen blander aldrig forskellige nøgler. Skiftende udstyr, støj og mikrofonafstand kan påvirke resultater; brug samme opsætning til sammenligning. Scoren er et transparent træningsmål, ikke klinisk valideret. Naturlig vibrato tæller som variation i stabilitetsøvelsen. En ændring af scoringsregler eller detector-tærskler skal øge `SCORING_VERSION`.

## Tests

`npm test`: 152 tests, inklusive rene og harmoniske toner over hele registeret ved 44,1/48 kHz, detuning, baggrundsstøj, tavshed, ugyldige signaler, monotonicitet, oktavfejl, manglende toner, frame-duplikater, ansats, stabilitet, registergrænser og lagringsfejl. Rundevarianter testes for alle understøttede registerkombinationer, unikhed og uændrede historiknøgler. Registermålingen testes med vibrato, oktavudfald, glid, tavshed, utilstrækkelig dækning og ugyldige data. End-to-end algoritmetests går fra syntetiske bølgeformer gennem sampleopsamling og Pitchy til melodiscore. De kontrollerer også delvise slutpakker, alle toner helt til slutningen, og at ægte tavshed ikke fyldes ud.

`npm run test:e2e`: Chromium-browser, syntetisk mikrofon via Web Audio (ægte analyser/pitchdetektor/scoring), 8 browserforløb dækker øvelsesmenu → lyt → syng → resultat, gentagelse og næste forløb, mikrofonafvisning, stop og browserens tilbageknap (med kontrol af frigivet mikrofon), bevarelse af V1-historik, offline/reload på øvelsesruter, responsive størrelser fra 320 px til desktop og runtimefejl. Installer Chromium med `npx playwright install chromium` eller brug `/usr/bin/chromium` lokalt. CI installerer Playwrights Chromium.

Fire ekstra browserforløb kontrollerer klaverafspilning uden oscillatorer, at alle toner stopper ved referenceafslutningen, at alle 49 MIDI-toner fra C2 til C6 kan renderes offline inden for 12 cents i et tidligt stabilt målevindue, genforsøg efter en lydfilfejl og afbrydelse under indlæsning.

Fire yderligere browserforløb dækker en komplet runde offline med fem særskilte historiknøgler, registertest og klaverpreview offline, eksplicit anvendelse og lagring af registeret, afvisning af for smalle registre samt afbrydelse med frigivelse af mikrofonen.

Tre yderligere browserforløb dækker en stabil tone under 650 ms UI-blokering, 100 % tonedækning, lokal genafspilning med korrekt pitch og varighed offline, Safari-audiosessionens skift (mock), bevaret tonebane med bevægelse mod fast markør samt gemt lydstyrke.

Fem yderligere browserforløb dækker intro og medhør (27 browserforløb i alt): vedvarende klavertone offline, uafhængig detektion af en anden sunget tone, justering og afbrydelse af medhør, toneskift uden ny mikrofonadgang, nulstilling ved genåbning og skift af lydudstyr samt adskilte historikker med samme score for samme mikrofoninput. Alle 49 understøttede klavertoner renderes over loopovergange og kontrolleres for pitch og klarhed; afbrydelse under sampleindlæsning må aldrig starte forsinket lyd. Unit-tests kontrollerer loopovergange i fem registre, kontinuerlig opsamling og bagudkompatible historiknøgler.

Tre browserforløb kontrollerer demoens automatiske rundvisning, pause/genoptagelse, lyd fra, genafspilning, valg af scenarier og forløb, mobilbredder og offlinebrug. Mikrofonkald og skrivning til localStorage er blokeret under demotestene, så selv et utilsigtet forsøg fejler. De tester også lydfilfejl og afbrydelse under indlæsning. Ni unit-tests dækker meningsfulde demoscenarier for alle øvelser, sammenlignelig eksempelhistorik og syntetisk genafspilning med korrekt pitch, varighed og ægte huller.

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
