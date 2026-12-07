# Klang: visuel retning

Klang skal opleves som et lille musikinstrument: roligt, præcist og behageligt at bruge. Træningsforløbet må gerne være let og motiverende. Det visuelle skal understøtte koncentrationen om stemmen.

## Analyse

Den tidligere udgave havde mange blå nuancer, farvede ikonfelter, rammer, badges og en fremtrædende maskot. Elementerne konkurrerede om opmærksomheden. Der var for lidt forskel mellem navigation, hjælpetekst og selve træningen. Kort inde i kort og skiftende rundinger gjorde udtrykket mindre sammenhængende. Lange forklaringer skubbede de vigtigste kontroller ned på telefonen.

En mørkere baggrund alene løser ikke dette. Kvalitetsindtrykket skal komme fra en tydelig prioritering, ensartet typografi, god læsbarhed og stabil opførsel.

## Beslutninger

- **Neutral grundfarve:** kul `#111314`, grafitflader `#1b1e20`, diskrete kanter `#353c40`. Farvede baggrunde fylder kun, når de formidler en konkret tilstand.
- **Varme hvide tekster og handlinger:** `#f0eee7` til primær tekst, `#ece9df` til den vigtigste knap. Én tydelig primær handling pr. træningstrin.
- **Funktionel farve:** champagne `#d7c39b` angiver klaverreference; mint `#add9cd` angiver stemmen og bekræftet resultat. Kurver, etiketter og former gør forskellen forståelig uden farve alene.
- **Færre dekorationer:** ingen maskot, scorestjerner, farvede ikonfliser eller dekorativ toneillustration. Forsiden viser den aktuelle plads på niveaustien; fri træning har sin egen enkle øvelsesmenu.
- **Tydelig typografi:** Manrope til overskrifter, DM Sans til indhold. Moderate vægte, få størrelser, tabellariske tal til målinger. Små versaler bruges sparsomt til kontekst.
- **Samlet geometri:** flader har 16 px runding, knapper 12 px. Ingen tunge knapskygger eller skiftende dekorative farver pr. øvelsesgruppe.
- **Mindre tekst på handlingens vej:** korte instruktioner er synlige; uddybning findes i fold-ud-hjælp. Hovedtelefonbekræftelsen ligger ved startknappen.
- **Bevægelse med formål:** tonebanen står stille på skærmen, mens toner bevæger sig gennem den. Statusændringer må ikke flytte banen. Reduceret bevægelse respekteres for dekoration.

## Kontrolleret i den nye palette

Brødtekst mod kortfladen har kontrast 8,3:1, den dæmpede metadata-tekst 5,1:1, tekst på primærknappen 14,0:1 og tekst på toneblokkene 7,7:1. De centrale skærme er gennemgået ved 320, 390 og 1440 px uden vandret overløb.

## Anvendelse

Farverne defineres samlet øverst i `src/styles.css`. Alle grafer, indikatorer og skærme bruger samme palette. PWA-ikon og systemets temafarve følger appen. Lydsynk og mikrofonhjælp skal fremstå som dele af samme app. Demoen er fjernet.

Kontrollér ved videreudvikling:

1. Er den vigtigste handling tydelig på en iPhone?
2. Har farven en forståelig funktion?
3. Kan overflødige rammer, labels eller forklaringer fjernes?
4. Kan tekst og kontroller læses og bruges ved 320 px bredde?
5. Bevarer tonebanen sin placering mellem reference, nedtælling og sang?
6. Er udtryk og terminologi ens i træning, indstillinger og resultater?

## Oprydning: mindre synligt indhold

Paletten var blevet rolig, men antallet af elementer var stadig højt. Introduktionskort, statistikker, gentagne instruktioner, nummererede grupper, ikoner og metadata betød, at øvelsesvalget først begyndte langt nede på telefonen.

- Menuen er nu tre grupper af enkle rækker. En titel og en kort beskrivelse er nok til hvert øvelsesvalg. Træningsformen vælges i en kompakt menu; forklaringen kan foldes ud.
- Træningen har én overskrift og én instruktion. Tonebanens ydre kort og indre ramme er fjernet. Gentagne trinlabels, grafikoverskrift og varighedstekst er fjernet. Tonernes navne vises direkte på toneblokkene.
- Resultatet viser et enkelt stort tal. Målinger og kurve ligger i en fold-ud-sektion; historikken bevarer alle data.
- Indstillinger bruger sektioner og fine skillelinjer. Dekorativ tekst i sidenavigationen er fjernet.
- Ingen demo, demorute, simulator eller tilhørende typografi leveres længere til browseren. Gamle links ender i menuen.

Lyd, scoring, randomisering og historikformat er uændrede. Tonebanen skal fortsat stå på samme position mellem lytning og sang, og alle kontroller skal være tilgængelige ved 320 px.

## Inspiration og niveausti

Brugerens Duolingo-reference handler om at kende sin plads, mærke fremskridt og vide, hvad man skal gøre nu. Vi har set Duolingos officielle før/efter-illustration og beskrivelse af læringsstien fra 2022 og undersøgt de officielle produktbeskrivelser for Apple Fitness+ og Fitbod. Det er inspiration til produktets struktur, ikke dokumentation for en bestemt sangpædagogik.

- [Duolingo: Introducing the new learning path](https://blog.duolingo.com/new-duolingo-home-screen-design/): én tydelig næste opgave, en synlig sti og blanding af nye færdigheder med repetition. Klang bruger seks navngivne niveauer med tre øvelsestyper i hver. Tidligere færdigheder vender tilbage i senere niveauer. Der er ingen valuta, liv eller maskot.
- [Apple Fitness+](https://www.apple.com/apple-fitness-plus/): aktuelle målinger under træning og opsamling efter træning. Klang holder tonebanen central under sang og placerer detaljer i resultatets fold-ud-visning.
- [Fitbod](https://www.fitbod.me/): sammensatte træningspas og synlig historik. Klang sammensætter et varieret øvelsesmiks og knytter fremdrift til gemte præstationer. Der bruges ingen AI eller backend.

Stien er en rolig lodret linje med små markører. Kun det aktuelle niveau foldes ud med tre færdigheder og to fremdriftsprikker pr. færdighed. Fremtidige niveauer viser titel og lås; beståede niveauer får en diskret markering og kan genbesøges. Den primære knap begynder eller fortsætter det aktuelle niveau. Fire faste navigationer giver adgang til Forløb, Øvelser, Udvikling og Indstillinger.

Et niveau kræver to forskellige godkendte forløb i hver øvelsestype: mindst 80 point, mindst 90 % tonedækning og højst 25 cents gennemsnitlig afvigelse. Kun første gennemførte forsøg på den genererede opgave kan tælle; gentagelser er fri øvelse. Tallene er et eksplicit produktvalg i niveauprotokol 1, ikke en valideret grænse for at mestre sang. Scoringen selv er uændret. Kravene skal kunne justeres ud fra reel brug uden at blande inkompatible protokoller.

Fremdrift udledes af historikken for det valgte register og gemmes straks. Et skift af register viser en separat fremdrift; det gamle registers resultater bevares. Tidligere forsøg uden niveaumetadata vises fortsat i historikken, men får ikke efterfølgende tildelt niveaukredit. Fri træning er altid åben. Fokus er egen udvikling frem for konkurrencer og ranglister.
