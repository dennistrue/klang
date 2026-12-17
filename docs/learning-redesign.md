# Pitch Story — one path, varied practice

Product specification · updated 8 December 2026.

First implementation milestone: shared lesson/aid protocols, bronze/silver/gold,
chapter batches, 5/10/15/20 minute automatic practice, No headphones, a unified
path home and per-node history. The second milestone adds seven distinct games,
three levels each, and a 42-step / six-chapter curriculum. The reviewed game
rules in [games-v1.md](games-v1.md) supersede earlier renderer/Return Home
proposals below. [Songs](songs.md) is available from the path with local line and section history. Self Check is a reusable assessment
layer; Pitch Detective adds a separate judge-and-correct game.

Latest feedback: whole-session self-assessment is removed; its hidden-pitch lessons are now labelled **By ear**. Their existing IDs and protocol fields are retained for history compatibility. Pitch Detective keeps its per-recording judgment. See [feedback-2026-12-08.md](feedback-2026-12-08.md).

This document supersedes the navigation and curriculum proposals in
`next-direction.md`. The implementation baseline is `cad9050`. Work is tracked
in [roadmap.md](roadmap.md) and [roadmap.json](roadmap.json). App copy remains English.

## The product model

**The path is home. Automatic practice is a playlist of path lessons. Every
completed attempt updates the same lesson, regardless of how it was started.**

- Remove the Today / Path / Exercises / Progress navigation.
- Keep one winding path with chapters and a compact **Daily practice** card.
  Tapping the card opens a dedicated setup screen with duration, No headphones
  and the Start practice button. Keep configuration off the path itself.
- Offer **5 / 10 / 15 / 20 minutes**, with 10 minutes selected initially.
- Tapping an available node starts that particular lesson. Older nodes remain
  available for practice. Settings, range test and audio calibration stay behind
  the settings button.
- A node's details contain its medal, the next concrete requirement, recent
  scores and comparable accuracy / stability / onset measurements. Removing the
  Progress menu must not remove historical measurements or export.
- Completion returns to the same part of the path, showing exactly which nodes
  improved and which chapter opened.
- No separate daily score, daily skill tree or second mastery system.

### What already exists

The current daily and path sessions already share locally stored attempts and
curriculum metadata. They are not independent databases. At the audit baseline the problems were multiple navigation destinations,
different entry rules and chapters that were primarily visual groupings.
The first implementation milestone now resolves those navigation/gating issues.

The app already has randomized bounded sequences, a continuous session runner,
recording playback, optional hidden pitch feedback and a post-session
self-assessment. These are foundations to extend, not reasons to build another
audio engine. The implementation separates skill from assistance; old `support-*` IDs remain
for history compatibility but now belong to match, interval or melody families.

## Core exercise types

Difficulty is a named, versioned set of parameters, not the position of a node.
Each level has many freshly generated examples. Increasing difficulty must
never force the user to extend their selected comfortable vocal range.

| Type             | Skill and interaction                                                                                                                | Difficulty progression                                                                                             | Distinct game presentation                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| **Match Pitch**  | Hear a note, then find it with the voice. Allow a settling period; assess the settled pitch rather than rewarding only a fast start. | Central notes → more possible notes in the selected range → less help and tighter precision.                       | One large pitch target; a voice marker approaches and settles in it.                                        |
| **Hold Steady**  | Sustain an already found note without drift. Pitch must be correct as well as stable.                                                | About 3 → 5 → 7 seconds, then less drift allowed.                                                                  | A continuous ribbon that shows the stability of the sustained voice.                                        |
| **Clean Start**  | Start each note on pitch from the first reliable voiced sound. Short repeated attempts.                                              | Comfortable notes → varied targets → shorter settling allowance. Do not equate singing loudly with a better onset. | A landing point/pulse for each onset, followed by its short pitch trace.                                    |
| **Step & Leap**  | Move accurately between two notes, up and down. Both destination pitches matter.                                                     | 1–3 semitones → 4–7 → mixed sizes and faster transitions within the available range.                               | Two connected note platforms, with the transition clearly visible.                                          |
| **Echo Phrases** | Hear and reproduce a short musical sequence.                                                                                         | 3 → 5 → 8 notes; introduce direction changes, rhythm variation and tempo separately.                               | The existing right-to-left full-screen note lane, with clear phrase boundaries.                             |
| **Return Home**  | Remember a pitch and sing it again after a delay or an intervening phrase.                                                           | Short silent gap → longer gap → leave the home pitch and return.                                                   | A home marker, a quiet memory interval, then a return target. No hidden live correction leaking the answer. |
| **Songs**        | Apply several skills to an actual song or recognizable passage. This is a content category using the same singing engine.            | A short phrase → linked phrases → section → whole arrangement; slower practice and reduced support as appropriate. | A song-specific stage with phrase markers and section progress, using the note lane during singing.         |

The first five types refine existing capabilities. Return Home needs an explicit
memory task. Songs uses the arrangement and phrase model in `src/songs`.

**Self Check is an assessment layer across these types.** It can accompany a
single note, an interval or a phrase. The current implementation includes three
optional path variants using the existing hidden-pitch and reflection flow.
It does not add a separate skill family. Richer per-phrase judgment and signed
flat/sharp measurements remain future refinements.

### Assistance belongs to the lesson

Each lesson specifies its aid preset. It is not a user-facing configuration form:

- Piano: none, first note, fading support, or throughout.
- Visual guide: full pitch guide, target only, timing only, or hidden while singing.
- Reference: before the attempt, during the attempt, or initial cue only.

Use only curated combinations with an intelligible learning goal. For example,
Match Pitch can first appear with continuous piano and full guidance, then with
an initial reference, and later without live pitch correction. Those are
different presets of the same skill, with separate progress requirements.

Show **“Headphones required”** on piano-supported lessons and before starting a
session containing them. Remove the piano-support headphone confirmation checkbox
for supported lessons. Automatic practice has a **No headphones** choice before
starting: it excludes all simultaneous-piano lessons and fills the time budget
with other unlocked lessons. Duration and this choice persist; they do not enable
voice monitoring. Selecting No headphones also turns existing monitoring off. The app must not claim to detect the
headphone route reliably in iPhone Safari. Microphone capture of a speaker's
reference would not prove the user sang it.

Piano-supported introduction/review nodes can be optional within a chapter, so
the entire path does not require headphone ownership. A normal Skip action can
replace a task in automatic practice; skipping earns no medal evidence. Optional
live voice monitoring remains separately opt-in and off by default.

Never silently award an unassisted node from an assisted performance. Changing
an aid preset changes what was tested, even if the notes happen to be identical.

### Randomization with comparable difficulty

- Generate fresh target notes, transpositions and patterns within a bounded
  difficulty specification. Balance rising/falling intervals and recent patterns.
- Avoid recently repeated exact sequences. Track pitch-independent pattern
  coverage too, so five transpositions of one pattern do not exhaust a level.
- A fixed seed makes tests reproducible; persist actual targets for a started
  practice session so refresh/resume does not change it.
- Do not choose arbitrary sequences just to maximize novelty. Early phrases
  should have a musical contour and limited interval vocabulary.
- Keep duration, tempo, note count, allowed intervals, scoring rules and aids
  stable within a comparison group. Harder tasks must not look like regression.
- A range too narrow for a specified leap is not permission to generate outside
  it. Explain the mismatch and offer a suitable available lesson; no fake credit
  for substituting an easier task.

## Chapters and medals

Each chapter contains **4–6 required mixed-skill nodes**, with optional supported
introductions, review or song nodes as appropriate. All nodes in an opened
chapter are selectable. **Bronze on every required node opens the next chapter.**
Gold is never a prerequisite for new content.

Example progression, not a final content catalog:

1. **Find your voice**: Match Pitch 1, Hold Steady 1, Clean Start 1, Step & Leap 1;
   optional piano-supported Match Pitch introduction.
2. **Make it move**: Match Pitch 2, Step & Leap 2, Hold Steady 2, Echo Phrases 1,
   an optional Self Check version of Step & Leap; optional first song phrase.
3. **Trust your voice**: Clean Start 2, Echo Phrases 2, Return Home 1,
   a Self Check version of Echo Phrases, Step & Leap 3; optional linked song phrases.

The names and node ordering are illustrative. Difficulty must be verified before
making the new order authoritative. The same illustrated family icon recurs at
higher levels; its aid and level are visible in node details. The halo shows
evidence toward the next medal, rather than an invented percentage of mastery.

### Proposed starting thresholds

| Medal  | Evidence in the latest five distinct valid sequences | Purpose                                                                                                    |
| ------ | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Bronze | At least **3 scores of 80+**                         | Enough repeated success to open the next chapter. Can be earned after three successful distinct sequences. |
| Silver | At least **4 scores of 90+**                         | More reliable performance.                                                                                 |
| Gold   | **5 scores of 95+**                                  | Consistent precision across the recent window.                                                             |

These are initial product thresholds, not research-validated proficiency levels.
Recalibrate against real voice recordings before treating the thresholds as final.

Additional rules:

- Each qualifying attempt must pass the skill's essential pitch/coverage gates.
  A stable wrong note cannot pass Hold Steady. Strong later notes cannot conceal
  a missed opening in Clean Start or a missed target in a phrase.
- Use 90% expected voiced coverage for bronze and 95% for silver/gold.
  Accuracy limits remain 35/25/15 cents by level; Hold Steady also needs
  stability within 30/20/15 cents, and Clean Start needs onset within the
  level’s accuracy limit. These remain product thresholds to calibrate on
  recordings. Expected voiced windows exclude deliberate rests.
- Use one best earned medal per comparable node protocol. Earned medals do not
  disappear after a bad day; recent performance can still trigger review.
- Repeating an identical sequence replaces its recent evidence, rather than
  supplying five independent successes. A newer failed rendition must not leave
  an obsolete success masquerading as current performance.
- Silence or a missed note in an otherwise functioning recording is a failed
  performance, not automatically a technical error. Confirmed capture failures
  and aborted trials provide no proficiency evidence.
- Self-assessment accuracy is displayed separately from singing accuracy. A
  correct guess about a poor attempt does not earn singing mastery. Aggregate
  flat/sharp predictions must not hide phrases with errors in both directions.
- A song's progression is scoped to arrangement, phrase/section, tempo and aid
  preset. Slowing a song is useful practice but not proof at performance tempo.

## Automatic practice

The duration selector builds one local, deterministic rule-based playlist.
No backend or AI coach is needed.

Initial allocation, by active practice time rather than raw exercise count:

| Share   | Selection pool                                      | Priority                                                             |
| ------- | --------------------------------------------------- | -------------------------------------------------------------------- |
| **40%** | New/incomplete nodes in the latest unlocked chapter | Give the user a meaningful route forward.                            |
| **40%** | Bronze/silver nodes that can improve                | Prioritize recent, reliable weaknesses in a comparable task.         |
| **20%** | Older completed nodes, including gold               | Space reviews over time; increase intervals after successful review. |

This ratio is a product starting point, not a Duolingo or Melodics algorithm.

1. Read the same node progress used by the path. Create pools from unlocked
   content; never jump into a locked chapter merely to add novelty.
2. Allocate approximate seconds to the three purposes. If a pool is empty,
   redistribute its budget. A new user gets foundational new material; someone
   who has completed the path gets improvement and review.
3. Within a pool, combine time since practice, recent comparable performance and
   exercise variety. Avoid consecutive blocks of the same family where possible.
   A harder level's lower raw score must not outrank a genuinely weak easy level
   merely because the numerical score is lower.
4. Generate short blocks of fresh tasks. Include reference playback, preparation
   and breathing breaks in the estimated duration. User pauses do not consume
   active practice time. Finish a phrase near the time goal instead of cutting it.
5. Persist the plan, duration, seed/targets and task IDs on start. Resume the same
   plan after reload. Save completed attempts immediately and deduplicate by task
   ID, so reloading cannot double-award progress.
6. Apply completed evidence to the path immediately. A chapter opened mid-session
   is available on returning to the path or building the next plan. Do not
   silently replace the remaining tasks of an already started session.
7. Give one short reason for a selected block: **New lesson**, **Build on bronze**,
   or **Time for a refresher**. The user need not understand weights or pools.

Five-minute sessions may not have room for a perfect 40/40/20 split. Rotate the
least-served purpose across sessions rather than forcing three tiny fragments.

## Songs: concepts become music

A song node connects a real musical passage to skills already encountered on the
path. For example: repeated notes for Hold Steady, a recognizable leap for Step &
Leap, then the whole phrase for Echo Phrases. A small cue identifies the concept.

The learning sequence is **hear the phrase → sing it → repeat a difficult part →
link the phrases → perform the section**. Preserve the existing automatic flow;
ordinary trials must not require another Start tap. Deliberate self-assessment
is an intentional interaction, not a mandatory interruption after every exercise.

Start with two short, explicitly sourced public-domain melodies in original
piano arrangements, or original compositions. Candidate melodies to verify
include Frère Jacques and Ode to Joy. Contemporary commercial songs are a later
content sourcing/licensing task; do not imply that a popular-song catalog already
exists. Original recordings are not needed for the initial prototype.

Randomize a suitable transposition or practice phrase, not the notes that make
the song recognizable. Keep a singable key across linked sections. Save both
pitch accuracy and completion of the arrangement; do not score vocal timbre,
lyrics, emotional delivery or artistic quality in this version.

## Implementation boundaries and migration

Keep one shared pipeline for audio capture, Bluetooth timing correction, pitch
detection, scoring and local persistence. Distinct presentations are renderers
over the same session state, not independent audio implementations.

Suggested data boundaries:

- `ExerciseFamily`: interaction and essential metrics.
- `LessonDefinition`: family, difficulty parameters, aid preset, generator and
  scoring protocol versions.
- `PathNode`: stable lesson reference, chapter, required/optional flag.
- `Attempt`: actual targets and range, protocol, aid preset, node, task ID,
  measurements and result. Preserve old records.
- `NodeProgress`: derived evidence and highest earned medal for that protocol.
- `ChapterProgress`: required-node bronze status and unlock state.
- `PracticePlan`: duration, stable tasks, purpose and resume state.
- `SongArrangement`: source, notes, phrase/section boundaries, transposition
  limits and skill tags.

Add an explicit curriculum version and migration. Existing history remains
readable. Carry old progress forward only where the old task and new protocol are
equivalent; do not manufacture silver/gold from an unrelated old high score.
Keep older earned milestones visible when a range or protocol changes, while
separating current comparable evidence. Explain any genuinely required fresh
assessment instead of silently resetting the user's work.

Implementation order: shared lesson/progress contract → medal/chapter rules →
automatic playlist and resume → unified path home → distinctive game views →
Songs → final polish. First visible delivery should combine the unified home and
its working rules, not merely remove menus from the existing inconsistent model.

## Validation and release criteria

- Unit tests: score boundaries, recent-window evidence, duplicates, permanent
  medals, chapter gates, aid/range/version isolation and legacy migration.
- Planner tests: new user, mixed bronze/silver/gold, no remaining new material,
  5/10/15/20 minute budgets, impossible range, variation, resume and no double credit.
- Audio tests: onset and last note, silence, octave mistakes, stable wrong pitch,
  intended rests, pitch dropouts, delayed animation frames, phase transitions,
  pause, supported-reference leakage and playback cleanup.
- Browser journeys: both entry routes update the same node, bronze opens exactly
  the next batch, node details retain history, offline resume, no obsolete menu,
  English copy and keyboard/reduced-motion behavior.
- Physical iPhone checks: built-in and headset microphone routing, Bluetooth
  calibration, playback loudness, monitoring and speaker leakage. Automated
  Chromium tests cannot certify these hardware behaviors.
- Final design pass: Taste and Impeccable if available, then spacing, hierarchy,
  contrast, safe areas and exercise identity. Neither requested skill was found
  in the current session's skill catalogs or filesystem; neither has been used.
- A separate **Q03 audio review** must compare wired and wireless monitoring,
  direct app sound versus piano-roll playhead placement, and live pitch timing.
  Check playback/capture routes separately, latency compensation, reconnects and
  calibration persistence on a physical iPhone. Automated checks cannot close
  that task by themselves.
- Keep the current Imagegen identity. Generate any new path-family illustrations
  with Imagegen when implementing them; do not substitute stock icons for new
  families.

## Current game-screen audit

Fresh screenshots of the unchanged baseline were captured on 8 December 2026 at
390 × 844. They cover reference, single-note singing, interval/melody, piano
support, hidden pitch, self-assessment and results. Three relevant browser
journeys passed. Microphone input and scores in the captures are synthetic test
data, not the user's performance.

The game screens already use the Pitch Story plum/apricot palette and English
copy; the expressive serif appears in the reflective/result screens. Most active
singing tasks still use the same lane and text treatment. Therefore the identity
is present, but differentiated game presentations remain an open task.

## Research and limits of inference

Sources read on 8 December 2026:

1. [Duolingo: Introducing the learning path](https://blog.duolingo.com/new-duolingo-home-screen-design/)
   (original 2022 rollout). Explains interleaving skill levels, spaced review and
   Stories within a path. This is a published design rationale, not a claim that
   the 2026 app has exactly those screens or rules.
2. [Duolingo: How Duolingo teaches reading](https://blog.duolingo.com/covering-all-the-bases-duolingos-approach-to-reading-skills/)
   (10 February 2025). Describes varied exercise formats and gradual increases in
   length/complexity. Transfer the distinction between task format and content
   difficulty, not its language exercises or AI features.
3. [Duolingo: What's the best way to learn?](https://blog.duolingo.com/whats-the-best-way-to-learn-with-duolingo/)
   (2 December 2025). Encourages new content alongside targeted practice rather
   than waiting for perfection. Pitch Story still needs its own singing-specific
   gate; the article does not validate our proposed score thresholds.
4. [Melodics Songs](https://melodics.com/songs) and
   [Lessons](https://melodics.com/lessons). Show song arrangements at different
   difficulties, step-by-step learning and real-time performance feedback.
5. [The Melodics Approach](https://support.melodics.com/en/articles/8051176-the-melodics-approach)
   (25 June 2023). Describes previewing, chunking, looping, slowing down,
   evaluating and linking pieces. Apply those interaction principles to singing;
   do not copy instrumental scoring or claim validated singing outcomes.

This is product research from official public explanations, not a clinical study
of pitch learning, an account-based walkthrough of Duolingo, or reverse
engineering of either company's adaptive algorithm.
