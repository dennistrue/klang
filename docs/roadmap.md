# Pitch Story — task board

Updated 9 December 2026. **17 complete; 10 planned.**

Specifications: [learning-redesign.md](learning-redesign.md), [games-v1.md](games-v1.md) and [latest feedback](feedback-2026-12-08.md). Machine-readable status: [roadmap.json](roadmap.json). Codex maintains this list.

[Review PDF: 80 actual screens](review/pitch-story-screens-2026-12-08.pdf). [iOS options](ios-options.md).

## Planned

- [ ] **I07** Byg Songs fra små fraser til sammenhængende sang.
- [ ] **Q03** Review medhør og Bluetooth-synk på fysisk udstyr.
- [ ] **Q02** Afslut med Taste, Impeccable og visuel oprydning.
- [ ] **Q04** Gennemgå rangefinder.
- [ ] **I08** Træn vokaler, stavelser og ord.
- [ ] **I09** Tilføj harmonisk backing på tværs af øvelser.
- [ ] **I10** Undersøg freestyle over backing.
- [ ] **I11** Giv Piano Roll mere Pitch Story og hit-effekter.
- [ ] **I12** Gør Pitch Story levende ved opstart.
- [ ] **I13** Vis udvikling i færdigheder på tværs af spil.

### I13 — Færdighedsudvikling over tid

Produktønske, ikke implementeret: Brugeren skal kunne åbne en oversigt over sin
udvikling i en lille håndfuld færdigheder, som spillene træner. Udled hver
færdighedsscore fra relevante øvelser på tværs af forskellige spil, og vis hvordan
selve færdigheden udvikler sig over tid. Det er ikke en highscore eller en
statistikside med resultater pr. spil. De konkrete færdigheder, måleparametre,
beregningsregler og placering i appen er endnu ikke valgt.

## Completed

- [x] **I06** Syv nye spilformater med hver sin progression.
- [x] **R01** Undersøg nuværende flow, Duolingo og Melodics.
- [x] **R02** Vis de faktiske game screens og kontrollér identiteten.
- [x] **R03** Beskriv kerneøvelser, variation og hjælpemidler.
- [x] **R04** Foreslå medaljer, kapitler og automatisk træning.
- [x] **I01** Byg den fælles model for øvelser og fremdrift.
- [x] **I02** Implementér bronze, sølv, guld og kapiteloplåsning.
- [x] **I03** Tilpas automatisk træning til 5, 10, 15 eller 20 minutter.
- [x] **I04** Gør stien til hjem og fjern de overflødige menuer.
- [x] **I05** Gør klaver og visuel guide til faste øvelsesegenskaber.
- [x] **Q01** Test scoring, planvalg, historik, offline og lyd.
- [x] **F01** Ret resultatlistens strakte ikoner.
- [x] **F02** Fjern egenvurdering efter et helt pas.
- [x] **F03** Kort pauserne mellem øvelsestyper ned.
- [x] **F04** Gør Audio Monitoring let at finde.
- [x] **D01** Lav PDF med appens skærme til visuelt review.
- [x] **R05** Vurdér mulighederne i en iOS-app.

## Validation

253 unit tests and 51 browser scenarios cover detection, scoring, generated game challenges, shared path credit, migration, interruptions, offline resume, update safety, hidden feedback, summary icon geometry and monitoring discoverability. All checks passed in [release run 48156551747](https://github.com/dennistrue/klang/actions/runs/48156551747); the public build and offline reload were verified. Synthetic microphone input does not establish physical iPhone or Bluetooth performance; Q03 remains separate.

Taste and Impeccable are unavailable in the current skill catalog. Manual mobile review has been performed; their final audits have not been claimed.
