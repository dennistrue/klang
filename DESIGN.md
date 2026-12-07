# Klang: visuel retning

Klang skal opleves som et lille musikinstrument: roligt, præcist og behageligt at bruge. Træningsforløbet må gerne være let og motiverende. Det visuelle skal understøtte koncentrationen om stemmen.

## Analyse

Den tidligere udgave havde mange blå nuancer, farvede ikonfelter, rammer, badges og en fremtrædende maskot. Elementerne konkurrerede om opmærksomheden. Der var for lidt forskel mellem navigation, hjælpetekst og selve træningen. Kort inde i kort og skiftende rundinger gjorde udtrykket mindre sammenhængende. Lange forklaringer skubbede de vigtigste kontroller ned på telefonen.

En mørkere baggrund alene løser ikke dette. Kvalitetsindtrykket skal komme fra en tydelig prioritering, ensartet typografi, god læsbarhed og stabil opførsel.

## Beslutninger

- **Neutral grundfarve:** kul `#111314`, grafitflader `#1b1e20`, diskrete kanter `#353c40`. Farvede baggrunde fylder kun, når de formidler en konkret tilstand.
- **Varme hvide tekster og handlinger:** `#f0eee7` til primær tekst, `#ece9df` til den vigtigste knap. Én tydelig primær handling pr. træningstrin.
- **Funktionel farve:** champagne `#d7c39b` angiver klaverreference; mint `#add9cd` angiver stemmen og bekræftet resultat. Kurver, etiketter og former gør forskellen forståelig uden farve alene.
- **Færre dekorationer:** maskot, scorestjerner og farvede ikonfliser fjernes. Forsiden viser i stedet en lille toneillustration, der forklarer produktet.
- **Tydelig typografi:** Manrope til overskrifter, DM Sans til indhold. Moderate vægte, få størrelser, tabellariske tal til målinger. Små versaler bruges sparsomt til kontekst.
- **Samlet geometri:** flader har 16 px runding, knapper 12 px. Ingen tunge knapskygger eller skiftende dekorative farver pr. øvelsesgruppe.
- **Mindre tekst på handlingens vej:** korte instruktioner er synlige; uddybning findes i fold-ud-hjælp. Hovedtelefonbekræftelsen ligger ved startknappen.
- **Bevægelse med formål:** tonebanen står stille på skærmen, mens toner bevæger sig gennem den. Statusændringer må ikke flytte banen. Reduceret bevægelse respekteres for dekoration.

## Kontrolleret i den nye palette

Brødtekst mod kortfladen har kontrast 8,3:1, den dæmpede metadata-tekst 5,1:1, tekst på primærknappen 14,0:1 og tekst på toneblokkene 7,7:1. De centrale skærme er gennemgået ved 320, 390 og 1440 px uden vandret overløb.

## Anvendelse

Farverne defineres samlet øverst i `src/styles.css`. Alle grafer, indikatorer og skærme bruger samme palette. PWA-ikon og systemets temafarve følger appen. Lydsynk, mikrofonhjælp og demo skal fremstå som dele af samme app.

Kontrollér ved videreudvikling:

1. Er den vigtigste handling tydelig på en iPhone?
2. Har farven en forståelig funktion?
3. Kan overflødige rammer, labels eller forklaringer fjernes?
4. Kan tekst og kontroller læses og bruges ved 320 px bredde?
5. Bevarer tonebanen sin placering mellem reference, nedtælling og sang?
6. Er udtryk og terminologi ens i træning, indstillinger, resultater og demo?
