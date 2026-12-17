# Songs i Pitch Story

[Åbn Songs](https://dennistrue.github.io/klang/#songs) fra toppen af stien. **Auld Lang Syne** og **Silent Night** følger med appen. Sangene er uafhængige af kapitler, medaljer og Daily practice.

## Vælg, hvad du vil øve

1. Åbn en sang, og tryk på **Choose lines**. Vælg **Only** ved ét vers eller omkvæd. Brug **+ Add** til at sætte flere afsnit sammen eller **+ Again** til at gentage samme afsnit.
2. Vil du kun synge bestemte linjer, kan du trykke på **Clear** og vælge dem i den ønskede rækkefølge. I **My mix** kan du flytte, gentage og fjerne enkelte linjer. Det seneste valgte forløb gemmes lokalt.
3. **Listen & sing** afspiller det valgte forløb med klavermelodi, tæller ind og lader dig synge til backing. **Sing only** springer lytteeksemplet over. Sammenhængende linjer bliver i sangens rytme. **One line at a time** giver en ny indtælling før hver linje. **Loop** gentager forløbet, indtil du trykker **Finish**.
4. **Preview** spiller melodien uden mikrofon og giver ingen point. Tag hovedtelefoner på før **Sing & score**, så backing og eventuel medspilstone ikke opfanges af mikrofonen. Under din tur kan du slå støtte til. Lyden følger valget under **Settings → Support sound**.
5. Se på teksten og syng, når den første tone rammer den hvide streg. En lille prik i en toneblok betyder, at vokalen fra det foregående ord fortsætter over en ny tone. Den hvide kurve viser din stemme. Et tryk på sangtitlen inden start åbner hjælp og kildeoplysninger.

**Range** viser ydertonerne i tre tonearter. Akkompagnementet følger tonearten. Du kan flytte sangstemmen en oktav op. Hvis hele det valgte forløb ikke passer i træningsregisteret, skal du bekræfte tonelejet før optagelse. Det ændrer ikke dit gemte register. Vælg færre linjer, hvis et afsnit er anstrengende.

## Resultater

**Line by line** viser hver afsluttet linje, også når samme linje gentages. Åbn en række for at se målingerne, prøve linjen igen eller se dens historik. **Complete sections** giver en samlet score for hvert gennemført vers eller omkvæd. Alle afsnittets linjer skal være sunget i rækkefølge i samme gennemgang med ens indstillinger. Et ufuldstændigt vers påvirker kun historikken for de linjer, du faktisk sang.

Åbn **Progress** ved en sang, og vælg et afsnit eller en linje øverst. Vælg **Measurement** for at skifte mellem point, tonefejl, stabilitet, ansats, stemmedækning og andelen inden for 50 cent. Kurven viser de seneste 20 sammenlignelige forsøg. Bedste resultat og ændring siden første forsøg bruger hele den valgte serie. Listen nedenunder rummer de daterede målinger.

Appen sammenligner samme sang og linje eller afsnit. Forskellige tonearter, oktaver, støtte, lytteforløb, indtællinger, lydkalibreringer samt versioner af melodi eller bedømmelse holdes adskilt. **Practise this line** og **Practise this section** henter de valgte sangindstillinger. Den aktuelle lydkalibrering på enheden gælder altid.

### Sådan regnes pointene

- Pitchy måler mikrofonen i intervaller på 50 ms med lydens ur. Kun sangens målnoder i sangerens tur indgår. Pauser, indtælling og lytteeksempler indgår ikke.
- Hver node får 70 % for intonation, 15 % for stabilitet og 15 % for ansats. Stabilitetsbidraget er højst lige så godt som intonationen. En stabil tone i en forkert oktav giver ingen stabilitetspoint.
- Den absolutte tonefejl og spredningen måles efter en kort indsvingning, højst 100 ms eller en fjerdedel af noden. Ansats måles de første 250 ms efter første registrerede tonehøjde på noden. 100 cent er én halvtone. Lavere fejl og spredning er bedre.
- Hver nodes point ganges med dens andel af forventet sangtid med registreret stemme. En manglende node giver nul. Alle noder vægter lige i en linje, og alle linjer vægter lige i et helt afsnit. En linje med færre end tre tydelige målinger eller under 10 % dækning markeres som manglende signal og får ingen historikpost.
- Bedømmelsen måler intonation. Udtale, korrekt tekst, klang og kunstnerisk udtryk bliver ikke vurderet.

## Private sangfiler og offlinebrug

**No Surprises** er et privat øvearrangement af hovedstemmen med ny backing. Tekst, arrangement og tilhørende lyd leveres separat. Brug **Add song file** på sangkortet, og vælg din kopi af `No-Surprises.pitchstory` i Filer. Importen accepterer den tilhørende, versionskontrollerede fil. Den understøtter ikke vilkårlige lydfiler, tabs eller MIDI-filer. Ingen originalindspilning er inkluderet.

På iPhone bør du importere i den instans, du træner i, fx appen på hjemmeskærmen. Safari og hjemmeskærmsappen kan have hvert sit lager. Giv første installation eller opdatering internetadgang til alle appens lydfiler. Både indbyggede og importerede sange kan derefter øves offline på den samme enhed.

Sangfilen ligger i IndexedDB. Den bliver hverken sendt til en server eller lagt i udgivelsen. **About your songs** lader dig fjerne sangfilen og bevare målingerne. Tilføj filen igen for at se dem sammen med teksten. Gem en kopi af filen i Filer.

Hver afsluttet, målelig linje gemmes straks i `pitch-story.songs.history.v1`. Hvis du holder pause, frigives mikrofonen, og en afbrudt sanglinje får en ny optakt ved genoptagelse. Appen gemmer hverken stemmen eller sangteksten i historikken. **Settings → Export history** indeholder både lektioner og sangscorer i JSON, hvis der er sangresultater. **Delete history** fjerner begge typer målinger og lader sangfilerne blive. Rydning af browserdata kan slette begge dele.

## Kilder og lyd

- **Auld Lang Syne** har en traditionel skotsk melodi med ord efter Robert Burns, 1788. [Tekst og melodiforløb](https://en.wikipedia.org/wiki/Auld_Lang_Syne). Øveversionen omfatter et vers og et omkvæd i 4/4 med optakt. Øv indgangen før første taktslag og springet i begyndelsen af verset.
- **Silent Night** har musik af Franz Xaver Gruber til Joseph Mohrs tekst, 1818. Engelske ord efter John Freeman Young, 1859. [Baggrund og tekst](https://en.wikipedia.org/wiki/Silent_Night#Lyrics). Øveversionen omfatter første vers i 6/8. Øv flere toner på én vokal og den holdte slutnote.
- Begge omfatter nye akkompagnementer lavet til Pitch Story. Klaverlyd fra [Salamander Grand Piano](https://github.com/Tonejs/audio/tree/master/salamander) af Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Prøverne er beskåret, stemt, filtreret og mikset. Den private fil har egne krediteringer under sangtitlen.
