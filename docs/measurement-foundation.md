# I13A — durable measurement foundation

Released 10 December 2026 from `2b5ab55`.
[Release run 48516784365](https://github.com/dennistrue/klang/actions/runs/48516784365) passed 281 unit tests and all 56 browser scenarios.
The public build was verified with synthetic microphone input: both Detective
takes, uncapped correction, challenge snapshot, retained legacy data and offline
reload, with no runtime errors. Mobile history reviewed. Public JS asset:
`/klang/assets/index-uG-anYPp.js`.
This is the measurement groundwork for I13. It does not introduce a combined
skill score or a new progress screen.

## Correct comparison of Detective takes

`GameResult.measurementVersion = 2` identifies the corrected measurement.
`firstScore` and `correctedScore` use the same uncapped pitch scorer and windows;
`correctionGain` is their difference. An identical take has zero gain even when
a per-note requirement or judgment caps the lesson score at 79. The completion
score, judgment requirements, path credit and existing earned medals do not
change. The UI distinguishes the corrected pitch score from the lesson score.
Old correction values remain in exports but are labelled as legacy in the UI;
they are not presented as the new correction metric or silently recalculated.
A second reference precedes the correction. Change therefore describes performance
between those two takes, not the causal effect of the user's self-assessment.

## New evidence saved locally

Every completed session task and standalone/legacy lesson now saves an optional,
versioned `Attempt.evidence` object alongside the existing fields:

- Exact scored target notes, starts and durations.
- Scoring version, detector pipeline version, acquisition window and weights.
  Detector v1 means the existing Pitchy/4096-sample pipeline, RMS >= 0.008,
  clarity >= 0.9 and 65–1500 Hz. No detector or audio routing changes are made.
- For games, the entire generated challenge: reference, phrase, holes,
  transposition, preparation delay, intervening distractions, backing and response
  length. Session reference/backing schedules are also explicitly captured.
- Presentation protocol (game format/tier/version or classic visual mode), piano
  accompaniment, monitor level and whether the reference was automatic in a
  session or controlled by the user. Existing practice protocol, aid preset,
  range, generator, monitoring and sync settings are retained on the attempt.
- Uncapped aggregate pitch measurements and per-note measurements: accuracy,
  stability, onset error, coverage, signed pitch bias, absolute pitch deviation,
  and delay to the first detected pitch bin. The first four use the existing
  scorer; signed/absolute summaries use the entire note window. Coverage includes
  missing bins. Signed errors can cancel; absolute deviation does not.
- Detective retains both takes with the same measurements, plus the first take's
  monitor level and sync settings. Existing judgments and selected note remain.

Per-note summaries use distinct 50 ms bins; repeated frames cannot add evidence.
The onset delay measures first *detected pitch*, not a verified acoustic vocal
onset. Missing data stays null; silence does not become perfect intonation.
Only scored windows contribute to game pitch coverage: gaps, backing and the
middle of a glide are not silently included in held-note accuracy. Glide movement
measurements remain separate in GameResult.

Snapshots are deep copies. They survive plan replacement, reload and offline use.
Validation rejects invalid new evidence before writing, preserves the existing
history on storage failure, and retains idempotent task delivery. Old attempts
remain readable without evidence; no target or take data is invented for them.

## Comparison rules

`exactHistoryKey` is now the canonical exact-task grouping for History and for
standalone lesson best/previous results. It includes all saved task timing,
challenge and schedule fields, along with measurement conditions. The old
`Attempt.key` remains a compatibility field and must not be used by new analytics
as a complete task identity.

`conditionsKey` defines the descriptive varied-practice groups: scoring/detector
versions, exercise, node/tier/protocol/aids, range, generator, visual mode,
monitoring level and full active sync calibration, plus first-take audio settings
where applicable. Task notes/context can vary within these groups, as the UI
explicitly explains. Session ID, task ID, date and Daily/Path entry do not split
otherwise equivalent observations. New evidence and legacy records are separate.
Legacy exact groups additionally use the stored game signature, fixing previously
merged Memory distractions, Transpose originals and Missing Notes contexts where
that information exists. Unknown historical conditions are not reconstructed.

These grouping rules describe measurement trends. Medal rules remain their own
mastery criteria and are not used as a claim of controlled longitudinal evidence.
Raw results are retained; there is no cross-game normalization or pooled skill
score in this delivery.

## Limits and future maintenance

Actual headphone/microphone routing, physical latency, room acoustics, vocal
syllable, replay counts and user-controlled reference exposure are not verified
or recorded here. The UI says recorded settings match, not that physical test
conditions are identical. Scores do not isolate memory or hearing from vocal
control. Pitch traces and recordings are not persisted; the compact summaries
cannot support arbitrary retrospective rescoring or detailed transition analysis.

Bump the detector version if capture/pitch semantics change, the scoring version
if pitch scoring changes, and game measurement/challenge versions when their
semantics change. Preserve readers and validators for earlier versions. A new
comparison formula must use stored versions/conditions rather than current
exercise definitions to reinterpret old attempts.

## Checks

Unit regressions cover identical/capped Detective takes at all three tiers,
symmetric improvement/decline, all 21 game tiers, gaps, cancellation of signed
error, duplicated/invalid frames, onset delay, snapshot independence, comparison
conditions, invalid evidence, preserved legacy data/medals and duplicate delivery.
Browser checks assert actual stored evidence for all seven games and standalone
practice, first/corrected Detective measurements, legacy/new history grouping,
offline reload and unchanged old history. Full release CI gates publication.

The initial release run caught a synthetic-input fixture error in the existing
Bluetooth-sync regression: an individual note's gain-off event could be ordered
one floating-point ULP after the next note's gain-on, muting the second note.
It reproduced locally with 100%/2% per-note coverage. The fixture now gates the
continuous phrase only at its end; pitch changes and simulated latency are
unchanged. Both original score/accuracy thresholds remain, and each note now
also needs >95% coverage. Two consecutive focused runs passed. No app audio,
Bluetooth or monitoring code changed as part of this test repair.


From 11 December 2026, `Attempt.evidence.sound` records the actual piano or
sine timbre. Earlier evidence used piano by default. Exact and varied practice
comparisons retain separate groups for the two sounds. Both still count toward
the support lesson’s existing medal criteria.
