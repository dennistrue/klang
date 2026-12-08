# Pitch Story — task board

Updated 8 December 2026. **10 tasks complete; seven games in final validation; 3 later tasks remain.**

Current specification: [learning-redesign.md](learning-redesign.md).
Machine-readable status: [roadmap.json](roadmap.json). Codex maintains this list.

## Completed

- [x] **R01** Audit current behavior and research Duolingo/Melodics.
- [x] **R02** Capture actual game screens and check Pitch Story identity.
- [x] **R03** Specify exercise families, variation, difficulty and aid presets.
- [x] **R04** Define medal thresholds, chapter gates and automatic practice rules.
- [x] **I01** Shared versioned exercise/progress model; preserve historical data.
- [x] **I02** Bronze/silver/gold, chapter batches and tested legacy migration.
- [x] **I03** Automatic 5/10/15/20 minute plans, variation and stable resume.
- [x] **I04** Path home with a Daily practice card; dedicated choices screen; node history.
- [x] **I05** Per-lesson aids, cross-exercise Self Check, headphone labels and No headphones replacement.
- [x] **Q01** Automated scoring/planning/history/offline/audio regression for this milestone.

## In progress and remaining

- [ ] **I06** Seven implemented game formats × 3 levels, Imagegen art and 42-step path; final release validation. See [games-v1.md](games-v1.md).
- [ ] **I07** Songs: concept → phrase → linked sections.
- [ ] **Q03** Review wired/wireless monitoring and Bluetooth sync on physical equipment: app audio vs piano-roll playhead vs captured pitch; listening/capture routes, reconnects and saved calibration.
- [ ] **Q02** Taste/Impeccable review and final visual cleanup after the flow is stable.

Self Check is an assessment layer, not a separate exercise family. It currently
has optional single-note, interval and melody nodes. Piano assistance remains a
lesson property. Daily setup's No headphones choice replaces supported lessons;
it never enables monitoring and turns existing monitoring off when selected.

## Validation

The milestone has 251 unit tests and 50 browser scenarios. New checks cover medal
boundaries, windowed distinct evidence, duplicate delivery, chapter gates,
legacy migration, duration budgets, assistance isolation, shared daily credit,
offline resume and PWA updates. Browser audio checks use synthetic microphone
input; they do not establish physical iPhone/Bluetooth performance. Q03 remains
open until that evidence is collected.

Taste and Impeccable are not available in the current environment. Recheck before
Q02; neither review has been claimed. Keep the existing Imagegen identity when
building the later game formats and generate any new path art with Imagegen.
