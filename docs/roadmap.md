# Pitch Story — task board

Updated 8 December 2026. **4 research/specification tasks complete; 9 implementation
and validation tasks remain. No runtime changes in this planning delivery.**

The current specification is [learning-redesign.md](learning-redesign.md).
Machine-readable status is [roadmap.json](roadmap.json). Codex maintains this list;
a proposal being written does not mean the corresponding feature has shipped.

## Foundation — completed in this delivery

- [x] **R01** Audit current behavior and research Duolingo/Melodics.
- [x] **R02** Capture actual game screens and check Pitch Story identity.
- [x] **R03** Specify core exercises, randomization, difficulty and aid presets.
- [x] **R04** Propose medal thresholds, chapter gates and automatic practice rules.

## Implementation — chosen order

- [ ] **I01 — Next:** Shared exercise/progress model; preserve historical data.
- [ ] **I02:** Bronze/silver/gold, batch unlocking and tested migration.
- [ ] **I03:** Automatic 5/10/15/20 minute plans, variation and stable resume.
- [ ] **I04:** One path home; remove redundant menus; node-level history.
- [ ] **I05:** Per-lesson aids and headphone requirement text without a piano checkbox.
- [ ] **I06:** Distinct game presentations, richer level progression, Return Home and Self Check.
- [ ] **I07:** Songs prototype: concept → phrase → linked sections.

## Quality — alongside implementation, polish last

- [ ] **Q01:** Meaningful automated tests and separately documented physical iPhone/audio checks.
- [ ] **Q02:** Taste/Impeccable review and final visual cleanup after the flow is stable.

First visible release groups I01–I05 so the unified home has working selection
and progression rules. I06–I07 are subsequent coherent slices. Q01 runs throughout.
The requested Taste/Impeccable skills are not available in the current environment;
recheck availability before Q02, and do not claim their review until performed.

## Evidence from this delivery

- App baseline: `cad9050`, clean working tree before documentation edits.
- Three current session-browser tests passed (2.7 minutes): continuous five-trial
  recording, supported/hidden-pitch reflection, and melody/interval/piano screens.
- Fresh captures use synthetic microphone input. They verify rendered app
  behavior, not physical iPhone microphone routing or Bluetooth latency.
- Proposed bronze/silver/gold and adaptive allocation are documented as tunable
  product rules, not empirically validated vocal-proficiency thresholds.
