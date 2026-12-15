# Seven games — original V1 specification

> Historical design notes. [The current review](playability-review.md) explains the 30 active steps, revised chapter goals and three remaining games. Saved attempts from all seven formats can still be inspected.

Approved 8 December 2026: design, review, implement and release all seven games.
Keep the existing Piano Roll and its 21 lessons. Add three levels of each game,
interleaved into the reviewed 42-step / six-chapter path. Songs and physical
audio-route testing remain separate work.

## Work checklist

- [x] Review current audio, persistence, path and scoring contracts.
- [x] Generate seven original Imagegen family illustrations.
- [x] Build bounded, randomized game challenges and independent game measurements.
- [x] Extend the existing sample-clock scheduler for distinct references, memory
      gaps, missing-note responses and independent accompaniment.
- [x] Build seven responsive interfaces: detective listening desk, missing-note
      puzzle, transposition constellation, glide landing stage, balance platform,
      harmony construction and memory lantern.
- [x] Integrate the six chapters, daily selection and safe legacy migration.
- [x] Test pitch/scoring, interrupted sessions, silent/incorrect answers, hidden
      answer leakage, storage, offline and mixed sessions.
- [x] Review mobile screenshots and interactions; refine before release.
- [x] Deploy and verify the actual public build.

## Rules shared by all games

English UI; Pitch Story typography, warm paper/plum surfaces and original art.
One clear task at a time; large touch targets; no scrolling during the active
game on a typical phone. Pause, exit and trial progress stay in familiar places.
Respect reduced motion. Hidden-feedback variants must not leak the answer via
movement, colours, labels or accessible text. Replay is available after singing.

All sung targets remain in the selected voice range. Accompanying instrumental
voices may sit outside it. Headphone-only games are optional and excluded by
No headphones. Monitoring remains explicit and off by default. Existing
calibration is applied to output, capture and presentation clocks separately.

Each field has a fixed, versioned protocol. A game's correct answer is not a
substitute for accurate singing. Scores in a new game cannot silently award an
old unassisted lesson. Previously earned medals and previously open old lessons
are preserved. Path and daily sessions save the same task identities.

## Distinct mechanics and review points

| Game             | Three levels                                                      | Core review                                                                                                                                                |
| ---------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pitch Detective  | One note / two notes / three-note phrase; judge then repair       | Record the actual first take; no curve or correctness before the judgment; poor coverage is not labelled in tune. Judgment and repair measured separately. |
| Missing Notes    | 2-note final gap / 3-note internal gap / 5-note two gaps          | Piano stops before vocal slots. Score only the missing notes; playback or silence elsewhere cannot boost coverage.                                         |
| Transpose It     | 2 / 3 / 5 notes, shifted from a new audible anchor                | Original phrase and response must actually differ; retain relative intervals; no target trace during singing.                                              |
| Glide & Land     | 2 / 3–5 / 4–7 semitone glides; full / target-only / hidden guide  | Measure start, continuous voiced movement and landing; a silent jump or stable wrong note cannot pass.                                                     |
| Hold Your Ground | Sustained background / moving notes / changing chords             | Backing is distinct from the sung target. Help decreases; stable but inaccurate singing fails. Headphones.                                                 |
| Harmony Builder  | Cued missing third / uncued third / moving thirds over two chords | The missing note is absent from the accompaniment. Initial cues only where the lesson allows. Headphones.                                                  |
| Pitch Memory     | 2s / 4s / 6s with intervening tones                               | Target is not replayed after the memory interval and is not shown during the answer.                                                                       |

Use the existing pitch detector, capture worklet, piano samples and sync
correction. Keep all non-interactive rounds continuous. Detective introduces an
intentional judgment step, then a correction and automatic continuation. On
pause/interruption an unfinished detective attempt restarts as a whole; no
partial or duplicate medal evidence is saved.

Numerical thresholds are V1 product rules for trying the games, not validated
vocal proficiency standards. Hardware Bluetooth/monitoring review remains Q03.
Taste and Impeccable are not available in the current skill catalog/filesystem;
the visual and accessibility review will be carried out directly.

## Release evidence

Released 8 December 2026 from `816c193`. [CI run](https://github.com/dennistrue/klang/actions/runs/48156551747): 253 unit tests and 51 browser scenarios pass, on isolated audio runners. Fresh public verification confirms 42 nodes, generated art, practice preferences, monitoring entry, responsive widths (320/390/768/1440), offline reload and no runtime errors.

Manual review covered all seven mobile scenes and the Detective listening desk. [Review PDF](review/pitch-story-screens-2026-12-08.pdf): 80 actual screen captures with synthetic test input/history. Later user feedback also shortened block pauses, fixed summary icon stretching, exposed monitoring controls and removed whole-session self-assessment. See [feedback notes](feedback-2026-12-08.md). Physical iPhone/Bluetooth review is still Q03.
