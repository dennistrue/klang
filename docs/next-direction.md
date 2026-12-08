# Klang — dagens træning, læringssti og sammenhængende sang

> Arkiveret brief. Den aktuelle retning og opgavestatus fra 8. december 2026 findes i
> [learning-redesign.md](learning-redesign.md) og [roadmap.md](roadmap.md).
> Beskrivelserne af, hvad der endnu ikke er implementeret nedenfor, gælder kun
> tidspunktet for dette oprindelige brief.

Arbejdsbrief fra brugerens feedback, 7. december 2026. Dette er et forslag til næste version; daglig tilpasning og det nye træningsflow er ikke implementeret i produktionsappen endnu.

## Det brugeren beder om

- Dagens træning på cirka 10 minutter, sammensat af tidligere præstationer og aktuelle behov.
- En selvstændig, Duolingo-inspireret læringssti med øvelser i rækkefølge og scorekrav for at åbne efterfølgende øvelser.
- Flere farver, tydelige ikoner for de enkelte øvelser og synlig fremdrift.
- Et træningspas, der afvikles automatisk: reference → syng → reference → syng. Ingen gentagne startknapper eller resultatskærme mellem hvert forsøg.
- En træningsskærm, hvor tonebanen bruger størstedelen af skærmen uden kort eller indre rammer.
- Forslag og konkrete udkast, som kan vurderes, inden hele ombygningen implementeres.

Den første formulering i diktatet er tvetydig. Arbejdsfortolkning: valget mellem **Nye forløb** og **Faste forløb** skal væk fra den almindelige brugerflade. Variation bliver standard. Sammenlignelige målinger kan fortsat findes gennem et internt, versioneret opgavedesign.

## Foreslået struktur

**I dag:** en primær startknap, cirka varighed og en kort begrundelse for dagens fokus. Et eksempel kunne være: “Små spring og sikre starter”. Passet kan fortsættes senere.

**Læringssti:** en rigtig grafisk sti med øvelsesknuder. Hver knude er en kort lektion med flere varierede forsøg, ikke blot én tone. Færdighedskapitler giver retning, og kendte øvelser vender tilbage i sværere sammenhænge. En knude viser navn, ikon, tilstand og det konkrete næste krav. Forslag til beståelse: mindst 80 point i 3 af 5 forskellige forløb; målekvalitet og tonedækning skal desuden være tilstrækkelig. Det er et foreløbigt produktvalg, ikke en dokumenteret grænse for at mestre sang.

**Fri træning og udvikling:** beholdes som adgang til selvvalgte øvelser og historiske målinger. De skal ikke konkurrere med dagens primære startknap. Indstillinger samles bag en enkel adgang.

Samme færdighedsmodel bruges til dagens plan og stien. Relevante resultater fra dagens træning kan åbne næste knude, hvis materiale, sværhedsgrad og beståelseskrav matcher. Brugeren skal ikke gøre det samme igen alene for at få kredit på stien. Fri træning kan åbne alle øvelser, mens stien stadig kan markere en anbefalet rækkefølge.

## Præcisering: samme øvelser vender tilbage på højere niveauer

Brugeren har godkendt den overordnede visuelle retning og præciseret, at stien skal være mere legende og opleves som en sammenhængende, snoet sti. Øvelsestyper blandes undervejs. Den samme type skal dukke op igen med et højere sværhedsniveau — eksempelvis Find tonen 1, senere Find tonen 2 og derefter Find tonen 3. Et helt kapitel er altså ikke lig med én øvelsestype, og en færdighed er ikke afsluttet, fordi man har mødt den én gang.

- **Øvelsestype** bestemmer opgaven, ikonet og farven. Find tonen bruger altid samme målskive; Hold tonen bruger samme stabilitetsikon; intervaller bruger samme toneskiftikon.
- **Niveau** bestemmer de konkrete opgaveparametre. Niveauet skal ændre noget reelt, og forskellen kan læses ved at trykke på trinnet.
- **Stitrin** bestemmer placeringen og forudsætningerne. Samme type og niveau kan godt genbesøges som repetition; position alene må ikke afgøre sværheden.
- **Fremdriftsring** omkring alle trin viser antallet af godkendte, forskellige forløb frem mod beståelse. En fuld ring får et flueben; kommende trin har en tom ring og en lås. Niveau og ring må ikke være to forskellige mål for det samme.
- **Præstation** vises i trinnets detaljer: bedste score, gyldige forsøg og det konkrete krav. Ringen fremstilles ikke som “procent mestret”, da vi ikke kan måle det præcist.

Eksempel på en blandet rækkefølge: Find tonen 1 → Hold tonen 1 → Intervaller 1 → Find tonen 2 → Ram tonen 1 → Hold tonen 2 → Intervaller 2 → Find tonen 3 → Melodier 1. Klaverstøttede øvelser og repetition indgår også i den fulde sti; rækken er kun et udsnit.

Forslag til reel progression inden for typerne:

| Type | Niveau 1 | Niveau 2 | Niveau 3 |
| --- | --- | --- | --- |
| Find tonen | Enkelttoner i et lille, behageligt område midt i registeret | Flere mulige toner over en større del af det valgte register | Kromatisk variation i hele det behagelige register og skærpet intonationskrav |
| Hold tonen | Kort, stabil tone | Længere tone med samme stabilitetskrav | Længere hold og mindre variation tilladt |
| Intervaller | Små intervaller og begge retninger | Flere intervalstørrelser og blandede retninger | Større, mindre forudsigelige spring inden for registeret |
| Melodier | Korte, enkle forløb | Flere toner og retningsskift | Længere forløb og mere varierede spring |

Find tonen skal fortsat måle gengivelse af en enkelt tone. Krav om hurtig ansats hører primært til Ram tonen; det må ikke sniges ind som en uomtalt ændring af Find tonen. Højere niveau betyder heller ikke automatisk højere toner eller et tvungent udvidet stemmeregister. Alle toner respekterer brugerens valgte register, og opgaverne randomiseres inden for niveauets rammer.

Den daglige plan skal kunne vælge både vedligeholdelse af et lavere niveau og træning på det aktuelle niveau. Historik gemmer type, niveau og versionsbestemte parametre, så en sværere opgave ikke fejlagtigt fortolkes som forringet sangevne. Tidligere beståede trin forbliver beståede.

## Dagens træning: enkel, gennemskuelig algoritme

Første version kan være helt lokal og regelbaseret. Den behøver ikke AI eller backend.

1. Gruppér de seneste valide forsøg efter færdighed og sammenlignelig måleopsætning. Brug score og relevante underliggende mål: præcision, stabilitet og ansats. Bland ikke forskellige scorerregler eller øvelsessværheder ukritisk.
2. Brug flere forsøg, giv nyere forsøg mere vægt og begræns indflydelsen fra gentagne identiske toner. Én dårlig dag skal ikke dominere profilen. Afbrudte forsøg og tekniske optagefejl er ikke bevis på manglende sangevne. Meget lav tonedækning giver usikker vurdering frem for automatisk en stor ændring i træningen.
3. Vælg et varieret miks. Startforslag: omkring 50 % relevant fokus, 30 % repetition og 20 % næste passende udfordring. Det er en justerbar fordeling, ikke et forskningsvalideret forhold. Fordel belastningen, så passet ikke bliver ti minutter med samme vanskelige opgave.
4. Vælg udfordringer inden for tilgængelige færdigheder og register. Nye brugere får et balanceret, støttet startpas, som samtidig indsamler grundlaget for tilpasning.
5. Budgettér cirka 600 sekunder inklusive reference, sang, forberedelse og korte vejrtrækningspauser. Brugerens egne pauser tæller ikke som aktiv træningstid. Planen består af korte blokke og kan ende naturligt tæt på tidsmålet i stedet for at afbryde en tone ved præcis 10:00.
6. Variér toner, retning og intervaller inden for dagens formål. Gem planen og afsluttede forsøg undervejs. Genindlæsning ændrer ikke tilfældigt dagens pas, når det først er startet.
7. Vis en kort, konkret begrundelse: “Ekstra fokus på ansats ud fra dine seneste forsøg”. Undgå mere sikre konklusioner, end datagrundlaget tillader.

## Sammenhængende træningsskærm

Et starttryk aktiverer lyd og mikrofon. Derefter følger hele lektionen automatisk en fælles tidslinje:

**Kort startklar → lyt → forbered stemmen → syng → kort luft → næste reference … → samlet resultat.**

- Toneblokke bevæger sig fra højre mod venstre gennem en fast anslagslinje. Den samme bane bliver på skærmen, mens tilstanden skifter mellem Lyt og Syng.
- Klaverstøttede øvelser har en tydelig særskilt tilstand, hvor man skal synge med klaveret. Almindelig gengivelse sker uden samtidig reference.
- Farve, tekst og ikon viser forskellen mellem reference og egen tur; farve er aldrig eneste signal.
- Ingen mellemliggende resultatkort. Kort, diskret feedback kan vises ved et toneslutpunkt. Samlet score, målinger og afspilning findes efter blokken eller passet.
- Pause og afslut er altid tilgængelige. Der skal være små indbyggede vejrtrækningspauser og mulighed for at stoppe, uden at allerede gennemførte forsøg forsvinder.
- Tonebanen fylder skærmens hovedareal. Navigation, store instruktioner og indstillingsfelter forsvinder under træningen. iPhones sikre skærmområder respekteres; fuldskærm betyder her en flade, der bruger appens viewport, ikke et krav om en særskilt Fullscreen-API.

Teknisk er dette mere end at trykke automatisk på de nuværende knapper. Den eksisterende lydmotor stopper og genåbner lydkontekst/mikrofon ved de enkelte trin. Næste version skal have en sessionsstyring, som holder en stabil lydopsætning, afvikler faser på lydens sampleur, afgrænser scoring til sangvinduer og genbruger den målte Bluetooth-korrektion. Reference må ikke fejlagtigt blive gemt som brugerens sang. På højtaler kan rute og mikrofonadfærd kræve en anden afvikling end i hovedtelefoner; det skal afgøres i en fysisk iPhone-test.

## Hvad der skal afprøves som udkast

| Udkast | Hvad brugeren vurderer | Hvad det kan afklare |
| --- | --- | --- |
| I dag + læringssti | Struktur, farver, knudernes størrelse, ikoner og synlig fremdrift | Om hovedretningen føles rigtig, før mange skærme bygges |
| Bevægeligt træningsflow på 30–60 sekunder | Tonebanens størrelse, skift mellem Lyt og Syng, pauser og tempo | Om flowet føles som ét sammenhængende pas |
| Daglig plan for eksempelprofiler | Miks, cirka varighed og forklaringer for ny, usikker og erfaren bruger | Om tilpasningen virker forståelig og rimelig |

Første visuelle udkast i samtalen bruger tydeligt markerede eksempeldata og en illustration af flowet uden lyd eller mikrofon. Det ændrer ikke appens registrerede fremskridt. Næste prototype bør være den rigtige lydtidslinje med et enkelt kort pas, før vi kobler daglig planlægning og oplåsning på.

## Implementering, jeg kan håndtere selv

- Enkle modulgrænser: `dailyPlan` (udvælgelse og tidsbudget), `skillProgress` (færdigheder og oplåsning), `sessionRunner` (tidslinje, pause og sikker oprydning), fælles øvelsesgenerator og eksisterende versioneret scoring.
- Lokal lagring, stabil genoptagelse, offline-cache og bagudkompatibel historik. Migration af gammel niveaustatus skal være eksplicit; gamle målinger må ikke omdannes til fiktive nye resultater.
- Målinger må fortsat kunne sammenlignes over tid. Forskellige toner og forskellig sværhedsgrad må ikke give et misvisende enkelt “du er blevet bedre”-tal.
- Test af manglende historik, gentagelser, registergrænser, planvariation, varighed, færdighedsafhængigheder og dobbelttildeling af kredit.
- Lydtests af første/sidste tone, faseskift, tavshed, tabte skærmframes, pause, udstyrsskift, Bluetooth-forsinkelse og afbrydelse. En fysisk iPhone-kontrol af rute, lydstyrke og medhør er en særskilt milepæl.

## Rækkefølge

1. Vurdér det visuelle første udkast og menuens struktur.
2. Byg en kort, rigtig lydprototype med én sammenhængende bane. Test den på iPhone med og uden hovedtelefoner.
3. Implementér et testbart dagligt miks og fælles progression. Vis eksempelplaner og forklaringer.
4. Saml skærmene, bevar historikken, test offline og deploy, når det gennemgående flow er afprøvet.

## Duolingo-referencer, undersøgt 7. december 2026

- [Duolingo på App Store](https://apps.apple.com/us/app/duolingo-language-lessons/id570060128): officielle produktbilleder, herunder den enkle fremdriftslinje under lektioner, store opgaveflader, musikspillets toneblokke, farvede funktionsikoner og tydelige handlinger. Metadata og otte produktbilleder er hentet fra Apples offentlige lookup-endpoint. Produktbilleder er markedsføring og viser ikke nødvendigvis alle aktuelle brugerflows.
- [Introducing the new Duolingo learning path](https://blog.duolingo.com/new-duolingo-home-screen-design/): den officielle beskrivelse og billeder af læringsstien fra 2022. Cirkulære knuder, tydelig aktuel placering, låste kommende trin og repetition indbygget i stien. Billederne bruges som reference til struktur, ikke som dokumentation af appens præcise udseende i dag.

Lånte principper: overskuelig retning, genkendelige knuder, tydeligt næste skridt og sammenhængende lektioner. Klang skal have sin egen musikalske identitet; duolingofigurer, valuta og sociale konkurrencer er ikke en del af forslaget. Der er ikke kopieret billedmateriale ind i Klang.
