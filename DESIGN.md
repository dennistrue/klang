# Sonra: visuel retning

Sonra skal gøre det let at begynde, bevare fokus på stemmen under træning og vise fremskridt uden belønningsstøj. Retningen er inspireret af Duolingos tydelige næste skridt, genkendelige øvelsesikoner og synlige mestring. Ingen maskot, liv, valuta eller sociale ranglister.

## Identitet og original grafik

Sonra er et kort navn med association til sonoritet og stemmen. Logoets to bånd danner et S: reference og stemme mødes. Både symbolet og det geometriske ordmærke er egne SVG-kurver, ikke en font eller et biblioteksikon. Et S i lavendel og varmt papir på indigo bruges som appikon.

Alle ikoner er specialtegnede. `src/components/SkillIcon.tsx` indeholder 12 øvelsessymboler på et 64-enheders lærred: overlappende toner, en udstrakt tone, en direkte ansats, små/store spring, tre/fem toner, fire klavervarianter og fri opvarmning. Ovale nodehoveder, brede tonebånd og lyse detaljer er fælles. Klavervarianterne viser antal toner. Små kontroller og de fire navigationsikoner tegnes separat på et 28-enheders lærred i `Icons.tsx`, så detaljer ikke blot nedskaleres til utydelighed. Ingen ekstern ikonpakke anvendes.

Det samme øvelsessymbol følger brugeren fra bibliotek til sti, introduktion og resultater. Haloen og det særskilte flueben viser mestring; selve øvelsesikonet indeholder ingen bestået-markør. Låste trin dæmpes, men beholder deres silhuet. Pynt i dagens træning viser reference og stemme, der nærmer sig samme tone.

`Brand.tsx` er kilde til logoet. `node scripts/build-brand.mjs` regenererer SVG og præcise PNG-størrelser på 180, 192 og 512 px via Chromium. Appikonets grafik holdes inden for den maskérbare sikre cirkel. Gamle ikon-URL'er leverer også det nye mærke. Eksisterende repository-adresse, manifest-startadresse og `klang.*`-lagringsnøgler bevares, så navneskiftet ikke opdeler træningshistorikken. iOS kan beholde navn/ikon på en allerede tilføjet genvej; man skal ikke slette webstedsdata for at opdatere designet.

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
