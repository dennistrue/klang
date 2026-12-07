# Klang: visuel retning

Klang skal gøre det let at begynde, bevare fokus på stemmen under træning og vise fremskridt uden belønningsstøj. Retningen er inspireret af Duolingos tydelige næste skridt, genkendelige øvelsesikoner og synlige mestring. Ingen maskot, liv, valuta eller sociale ranglister.

## Hierarki

- **I dag:** én tydelig startknap til cirka ti minutters træning. Dagens miks og forklaringen på valget ligger nedenunder; støtteøvelser kan vælges med hovedtelefoner.
- **Sti:** en snoet rute med tilbagevendende færdigheder på stigende niveauer. Hver node har et fast ikon, niveau og en halo med tre godkendelser. Det aktuelle trin markeres med “Du er her”. Detaljer åbnes i et panel, så selve stien er enkel.
- **Øvelser:** alle øvelsestyper er frit tilgængelige. Randomisering er standard og kræver ikke et valg mellem træningsformer.
- **Spil:** ét samlet pas og én stor tonebane. Reference, forberedelse og sang foregår automatisk; kun pause og afslut er synlige handlinger. Banens position er stabil gennem faserne.
- **Resultat:** gennemsnit og de enkelte præstationer, med lokal genafspilning. Underliggende målinger og længere udvikling findes i historikken.

## Farve og form

Baggrunden er mørk indigo `#181c2a`; indholdsflader `#23293b`. Lys tekst `#f1f2fa` og sekundær tekst `#b6bfd5`. Primære knapper er lavendel `#b5a2f1` med mørk tekst. Farvefamilier genbruges på sti, øvelsesliste og tonebane: lilla præcision, blå stabilitet, koral ansats, grønne intervaller, rosa melodier og gylden klaverstøtte. Stemmen tegnes mintgrøn, og etiketter/former supplerer farven.

Manrope og DM Sans er lokale skrifttyper. Store afrundede primærknapper og diskrete bundkanter giver taktilitet. På stien må øvelsesknapperne være mere legende; selve spillet er åbent uden ydre kort. Farvede elementer har hver en konkret rolle, og hjælp ligger i fold-ud-sektioner.

Aktuelle designregler findes i `src/journey.css`; ældre komponenters basisregler findes i `src/styles.css`. PWA-temafarven følger baggrunden. Systemets mikrofontilladelse og eventuel Bluetooth-rute styres fortsat af browser/iOS.

## Kontrolpunkter

Kontrollér 320, 390 og 1440 px, tekstkontrast, synligt tastaturfokus og dialognavigation. Dekorativ animation skal respektere reduceret bevægelse. Spillets tidslinje følger lydkonteksten; CSS-animation må aldrig bestemme, hvornår en tone scores.

Screenshots af sang og resultater i designgalleriet bruger syntetisk mikrofoninput. De viser den implementerede grænseflade og er ikke brugerens træningsdata. Fysisk iPhone-/Bluetooth-afprøvning er separat fra browserkontrollen.

## Referencer

- [Duolingo: Introducing the new learning path](https://blog.duolingo.com/new-duolingo-home-screen-design/): synligt næste skridt og færdigheder, der vender tilbage.
- Duolingos officielle App Store-skærme: øvelsesidentitet, mestring omkring hvert trin og prioritering på mobilen.
- [Apple Fitness+](https://www.apple.com/apple-fitness-plus/): fokuseret træning og opsamling efter et pas.

Se også [det samlede produktbrief](docs/next-direction.md).
