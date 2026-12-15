import { describe, expect, it } from "vitest";
import { midiToHz, type Target } from "./exercises";
import { FRAME_SECONDS, type PitchFrame } from "./scoring";
import { measureTake, makeEvidence } from "./evidence";
import { attempt, range } from "./learning.test-helper";
import {
  medalRule,
  pathProgress,
  qualifiesForStep,
  qualifyingAttempt,
  stepById,
  stepExercise,
} from "./curriculum";
import { matchedSeconds, nearTarget, noteBins } from "./pitchGoal";
import {
  durationLabel,
  liveInstruction,
  livePitch,
  matchProgress,
  starterHelp,
  turnFeedback,
} from "./feedback";

const note: Target = { midi: 60, start: 0, duration: 3 };
const sound = (length: number, cents = 0, start = 0) =>
  Array.from({ length }, (_, i) => ({
    time: start + FRAME_SECONDS * i,
    hz: midiToHz(60 + cents / 100),
  }));
function record(frames: PitchFrame[], id = "match-1", targets = [note]) {
  const a = attempt(id);
  const ex = stepExercise(stepById(id)!);
  a.evidence = makeEvidence(ex, targets, frames, {
    monitorLevel: 0,
    presentation: "full",
    reference: "session",
  });
  a.metrics = a.evidence.take.metrics;
  return a;
}
describe("a measurable first success", () => {
  it.each(["match-1", "support-1"])(
    "gives %s one bronze for a real second without inflating the score",
    (id) => {
      const first = stepById(id)!;
      const a = record([...sound(10, -36, 0.6), ...sound(10, 44, 2.5)], id);
      expect(a.metrics.score).toBeLessThan(30);
      expect(a.evidence!.take.notes[0].matchedSeconds).toBe(1);
      expect(qualifyingAttempt(first, a)).toBe(true);
      expect(qualifyingAttempt(first, a, "silver")).toBe(false);
      expect(pathProgress([a], range).chapters[1].open).toBe(true);
      expect(turnFeedback(a)).toMatchObject({
        title: "Note matched!",
        hit: true,
      });
    },
  );
  it("counts unique 50ms bins within one turn only", () => {
    const almost = sound(19, 5, 1.3);
    const frames = [
      ...almost,
      ...almost,
      ...sound(60, 0, 3),
      ...sound(10, 0, -1),
    ];
    const a = record(frames);
    expect(matchProgress(note, frames)).toBeCloseTo(0.95);
    expect(durationLabel(a.evidence!.take.notes[0].matchedSeconds!)).toBe(
      "0.95s",
    );
    expect(turnFeedback(a)).toMatchObject({
      title: "Almost there",
      hit: false,
    });
    expect(pathProgress([a, record(almost)], range).chapters[1].open).toBe(
      false,
    );
    // A duplicated frame does not turn a silent bin into extra evidence.
    expect(
      matchedSeconds(noteBins(note, [{ time: 0, hz: null }, ...sound(20)])),
    ).toBeCloseTo(0.95);
  });
  it("gives credit to a late, accurate singer, retaining real score and coverage", () => {
    const a = record(sound(53, 0, 0.35));
    expect(a.metrics.score).toBe(88);
    expect(a.metrics.coverage).toBeCloseTo(53 / 60);
    expect(qualifyingAttempt(stepById("match-1")!, a)).toBe(true);
    expect(qualifyingAttempt(stepById("match-1")!, a, "gold")).toBe(false);
  });
  it.each([-1200, -100, -50, 50, 100, 1200])(
    "does not accept %i cents off target",
    (cents) => {
      const frames = sound(60, cents);
      const a = record(frames);
      expect(matchProgress(note, frames)).toBe(0);
      expect(qualifyingAttempt(stepById("match-1")!, a)).toBe(false);
      if (Math.abs(cents) === 1200)
        expect(turnFeedback(a).detail).toContain("octave");
    },
  );
  it.each([-49.99, 0, 49.99])("accepts %i cents inside the target", (cents) => {
    expect(matchProgress(note, sound(20, cents))).toBe(1);
    expect(nearTarget(cents)).toBe(true);
    expect(liveInstruction(cents, true)).toBe("Hold it there");
  });
  it("ignores silence, invalid pitches, stale frames and off-window notes", () => {
    const invalid = [null, 0, 64, 1501, NaN, Infinity, -5];
    const frames = [
      ...Array.from({ length: 60 }, (_, i) => ({
        time: i * 0.05,
        hz: invalid[i % invalid.length],
      })),
      { time: NaN, hz: 261.63 },
      { time: Infinity, hz: 261.63 },
    ];
    const a = record(frames);
    expect(turnFeedback(a)).toMatchObject({
      title: "No pitch detected",
      hit: false,
    });
    expect(matchProgress(note, frames)).toBe(0);
    expect(livePitch([note], sound(1, 10), 0.3, 0)).toBeNull();
    expect(livePitch([note], sound(1, 10), 0.3, 200)).toBeCloseTo(10);
    expect(livePitch([note], sound(1, 10, 1.5), 1.1, 0)).toBeNull();
  });
  it("uses a conservative fallback for earlier recordings without inventing match duration", () => {
    const old = attempt("match-1", "C4", 50);
    const first = stepById("match-1")!;
    old.metrics.coverage = 0.6;
    old.metrics.accuracyCents = 45;
    expect(qualifyingAttempt(first, old)).toBe(true);
    old.metrics.accuracyCents = 46;
    expect(qualifyingAttempt(first, old)).toBe(false);
    old.metrics.accuracyCents = 1;
    old.metrics.coverage = 0.59;
    expect(qualifyingAttempt(first, old)).toBe(false);
  });
  it("does not overrule frame evidence with the older summary-score fallback", () => {
    const a = record(sound(19, 0));
    const s = stepById("match-1")!;
    a.metrics = { ...attempt().metrics };
    expect(qualifyingAttempt(s, a)).toBe(false);
  });
});
describe("helpful guidance and progressively harder goals", () => {
  it("keeps live guidance on the active note and avoids single-frame outliers", () => {
    const frames = [...sound(2, 15), ...sound(1, 1200, 0.1)];
    expect(livePitch([note], frames, 0.12, 0)).toBeCloseTo(15);
    const targets = [
      { ...note, duration: 0.1 },
      { ...note, start: 0.1, midi: 72 },
    ];
    expect(livePitch(targets, frames, 0.15, 0)).toBeCloseTo(0);
    expect(liveInstruction(null, false)).toBe("Sing now");
    expect(liveInstruction(-30, false)).toBe("A little higher");
    expect(liveInstruction(120, false)).toBe("Sing lower");
  });
  it("keeps phase-specific feedback understandable for large errors", () => {
    expect(turnFeedback(record(sound(60, -553)))).toMatchObject({
      title: "Aim higher",
      detail: "Your pitch was about 6 semitones low.",
    });
    expect(turnFeedback(record(sound(60, 1180)))).toMatchObject({
      title: "Aim lower",
      detail: "Your pitch was about an octave high.",
    });
    expect(turnFeedback(record(sound(30, 90), "attack-1")).title).toBe(
      "Focus on the start",
    );
  });
  it("does not let four good notes hide a missing or wrong fifth", () => {
    const s = stepById("melody-2")!,
      ex = stepExercise(s);
    const targets = Array.from({ length: 5 }, (_, i) => ({
      ...note,
      start: i,
      duration: 1,
    }));
    for (const frames of [sound(80), [...sound(80), ...sound(20, 90, 4)]]) {
      const take = measureTake(ex, targets, frames);
      expect(take.metrics.score).toBeGreaterThanOrEqual(medalRule(s).score);
      expect(qualifiesForStep(s, take.metrics, "bronze", false, take)).toBe(
        false,
      );
    }
    const a = record(sound(80), "melody-2", targets);
    expect(turnFeedback(a).title).toBe("Give note 5 more time");
    const complete = record(sound(100), "melody-2", targets);
    expect(qualifyingAttempt(s, complete)).toBe(true);
  });
  it.each([
    ["hold-1", 55, 0.65, 45, 35],
    ["hold-2", 65, 0.75, 35, 25],
    ["hold-3", 75, 0.85, 25, 18],
  ] as const)(
    "%s checks score, coverage, error and stability independently",
    (id, score, coverage, accuracyCents, stabilityCents) => {
      const s = stepById(id)!;
      const m = {
        ...attempt().metrics,
        score,
        coverage,
        accuracyCents,
        stabilityCents,
      };
      expect(qualifiesForStep(s, m)).toBe(true);
      for (const change of [
        { score: score - 1 },
        { coverage: coverage - 0.01 },
        { accuracyCents: accuracyCents + 1 },
        { stabilityCents: stabilityCents + 1 },
      ])
        expect(qualifiesForStep(s, { ...m, ...change })).toBe(false);
    },
  );
});

describe("repeat attempts outside the selected training range", () => {
  it("uses the last three actual turns for help without changing medal credit", () => {
    const h = [
      record(sound(60, 200)),
      record([], "support-1"),
      record([]),
      record([], "support-1"),
    ];
    h.forEach((a, i) => {
      a.date = new Date(1764590400000 + i * 1000).toISOString();
    });
    const before = pathProgress([h[0], h[1], h[2], h[1]], range);
    expect(starterHelp(before.starterTurns)).toBeNull();
    const path = pathProgress([...h].reverse(), range);
    expect(path.starterTurns).toEqual(h.slice(-3));
    expect(starterHelp(path.starterTurns)?.href).toBe("#indstillinger/mic");
    expect(path.focus?.progress.recent).toHaveLength(1);
    expect(path.chapters[1].open).toBe(false);
    expect(pathProgress(h, { low: 48, high: 60 }).starterTurns).toEqual([]);
  });
  it.each([
    [-1200, "below"],
    [1200, "above"],
  ] as const)(
    "offers the range test after three clear turns at %i cents",
    (error, side) => {
      const turns = Array.from({ length: 3 }, () => record(sound(60, error)));
      expect(starterHelp(turns.slice(1))).toBeNull();
      expect(starterHelp(turns)?.href).toBe("#registertest/path");
      expect(starterHelp(turns)?.message).toContain(side);
      expect(starterHelp([...turns, record(sound(60, -error))])).toBeNull();
      expect(starterHelp([...turns, record(sound(60, 0))])).toBeNull();
      expect(starterHelp([...turns, record(sound(20, error))])).toBeNull();
      expect(starterHelp([...turns, attempt("match-1")])).toBeNull();
    },
  );
  it("offers a microphone check only after repeated silence", () => {
    const quiet = Array.from({ length: 3 }, () => record([]));
    expect(starterHelp(quiet)?.href).toBe("#indstillinger/mic");
    expect(starterHelp([...quiet, record(sound(30, 200))])).toBeNull();
    expect(
      starterHelp(Array.from({ length: 3 }, () => record(sound(60, 200)))),
    ).toBeNull();
  });
});
