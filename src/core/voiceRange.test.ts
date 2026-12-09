import { beforeEach, describe, expect, it, vi } from "vitest";
import { midiToHz, EXERCISES, exerciseFitsRange } from "./exercises";
import { measureRangeMovement } from "./range";
import {
  trainingRange,
  saveComfortRange,
  saveManualRange,
  loadVoiceSettings,
  rangeSuggestion,
  snoozeRangeSuggestion,
} from "./voiceRange";
import { makeDailyPlan, makeStepPlan } from "./plans";
import {
  stepById,
  SKILL_STEPS,
  stepFitsRange,
  skillProgress,
  comparableAttempt,
} from "./curriculum";
import { makePracticeRound } from "./practice";
import { makeRound } from "./rounds";
import { loadRange, saveAttempt, loadHistory } from "./storage";
import { attempt, seeded } from "./learning.test-helper";
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  });
});
const frames = (pitch: (time: number, i: number) => number | null) =>
  Array.from({ length: 80 }, (_, i) => {
    const midi = pitch(i * 0.05, i);
    return { time: i * 0.05, hz: midi === null ? null : midiToHz(midi) };
  });
describe("moving comfort measurements", () => {
  it("accepts off-reference tones and upward/downward glides with supported endpoints", () => {
    const up = measureRangeMovement(
      frames((t) => 60.3 + Math.min(1.4, Math.max(0, t - 0.4) / 2)),
      "high",
      60.3,
    );
    expect(up.pitch).toBeCloseTo(61.7, 1);
    const down = measureRangeMovement(
      frames((t) => 60.3 - Math.min(1.4, Math.max(0, t - 0.4) / 2)),
      "low",
      60.3,
    );
    expect(down.pitch).toBeCloseTo(58.9, 1);
    expect(
      measureRangeMovement(
        frames(() => 60.37),
        "anchor",
      ).pitch,
    ).toBeCloseTo(60.37);
  });
  it("rejects silence, duplicated short evidence and octave flipping", () => {
    expect(() =>
      measureRangeMovement(
        frames(() => 35),
        "anchor",
      ),
    ).toThrow(/outside the app/);
    expect(() =>
      measureRangeMovement(
        frames(() => 85),
        "anchor",
      ),
    ).toThrow(/outside the app/);
    expect(() =>
      measureRangeMovement(
        frames(() => null),
        "anchor",
      ),
    ).toThrow(/too little/);
    const short = frames((t) => (t > 0.4 && t < 1 ? 60 : null));
    expect(() =>
      measureRangeMovement([...short, ...short, ...short], "anchor"),
    ).toThrow(/too little/);
    expect(() =>
      measureRangeMovement(
        frames((_, i) => (i % 2 ? 60 : 72)),
        "anchor",
      ),
    ).toThrow(/unclear/);
  });
  it("ignores brief extreme spikes and does not invent an extended limit from them", () => {
    const input = frames((_, i) => (i === 24 || i === 46 ? 72 : 60.2));
    expect(measureRangeMovement(input, "anchor").pitch).toBeCloseTo(60.2);
    expect(() => measureRangeMovement(input, "high", 60.2)).toThrow(
      /not caught/,
    );
    expect(() =>
      measureRangeMovement(
        frames(() => 72),
        "high",
        60,
      ),
    ).toThrow(/larger step/);
    expect(() =>
      measureRangeMovement(
        frames(() => 61),
        "low",
        60,
      ),
    ).toThrow(/not caught/);
  });
});
describe("confirmed comfort and training ranges", () => {
  it("loads legacy ranges and retains them if optional profile metadata is malformed", () => {
    store.set("klang.range.v1", JSON.stringify({ low: 55, high: 67 }));
    expect(loadVoiceSettings()).toEqual({ low: 55, high: 67 });
    const saved = saveComfortRange({ low: 48, high: 67 });
    store.set(
      "klang.range.v1",
      JSON.stringify({
        ...saved,
        profile: { ...saved.profile, changes: [null] },
      }),
    );
    expect(loadVoiceSettings()).toEqual({ low: 49, high: 66 });
  });
  it("insets wider ranges and never widens narrow ones", () => {
    expect(trainingRange({ low: 48, high: 67 })).toEqual({ low: 49, high: 66 });
    expect(trainingRange({ low: 48.2, high: 67.3 })).toEqual({
      low: 50,
      high: 66,
    });
    expect(trainingRange({ low: 60.2, high: 62.6 })).toEqual({
      low: 61,
      high: 62,
    });
    expect(() => trainingRange({ low: 60.2, high: 60.6 })).toThrow(
      /whole training note/,
    );
  });
  it("saves atomically, reloads training range and preserves measurement history", () => {
    const first = saveComfortRange(
      { low: 48, high: 67 },
      "test",
      new Date("2026-11-01T12:00Z"),
    );
    expect(loadRange()).toEqual({ low: 49, high: 66 });
    const next = saveComfortRange(
      { low: 47, high: 67 },
      "low",
      new Date("2026-11-09T12:00Z"),
    );
    expect(next.profile!.testedAt).toBe(first.profile!.testedAt);
    expect(next.profile!.changes).toHaveLength(2);
    expect(next.profile!.nextSide).toBe("high");
    expect(loadRange()).toEqual({ low: 48, high: 66 });
    expect(() => saveComfortRange({ low: 40, high: 67 }, "low")).toThrow(
      /small/,
    );
    expect(() => saveComfortRange({ low: 46, high: 68 }, "low")).toThrow(
      /small/,
    );
    saveManualRange({ low: 55, high: 61 });
    expect(loadVoiceSettings().profile!.active).toBe(false);
    expect(loadVoiceSettings().profile!.changes).toHaveLength(2);
    expect(loadRange()).toEqual({ low: 55, high: 61 });
  });
  it("does not replace settings when persistence fails", () => {
    saveComfortRange({ low: 48, high: 67 });
    const before = store.get("klang.range.v1");
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: () => {
        throw new Error("quota");
      },
    });
    expect(() => saveComfortRange({ low: 47, high: 67 }, "low")).toThrow();
    expect(store.get("klang.range.v1")).toBe(before);
  });
  it("offers optional checks after time AND practice; retests after 30 days; snoozes persist", () => {
    const first = saveComfortRange(
      { low: 48, high: 67 },
      "test",
      new Date("2026-11-01T12:00Z"),
    );
    const history = [2, 3, 4].map((d) => ({
      ...attempt("match-1", String(d), 100),
      date: `2026-11-0${d}T12:00:00Z`,
    }));
    expect(
      rangeSuggestion(first, history, new Date("2026-11-06T12:00Z")),
    ).toBeNull();
    expect(
      rangeSuggestion(first, history.slice(1), new Date("2026-11-09T12:00Z")),
    ).toBeNull();
    expect(rangeSuggestion(first, history, new Date("2026-11-09T12:00Z"))).toBe(
      "low",
    );
    snoozeRangeSuggestion(new Date("2026-11-09T12:00Z"));
    expect(
      rangeSuggestion(
        loadVoiceSettings(),
        history,
        new Date("2026-11-12T12:00Z"),
      ),
    ).toBeNull();
    expect(
      rangeSuggestion(loadVoiceSettings(), [], new Date("2026-12-02T12:00Z")),
    ).toBe("test");
    const next = saveComfortRange(
      { low: 47, high: 67 },
      "low",
      new Date("2026-12-02T12:00Z"),
    );
    expect(rangeSuggestion(next, history, new Date("2026-12-03T12:00Z"))).toBe(
      "test",
    );
  });
});
describe("training in compact ranges", () => {
  it.each([
    { low: 60, high: 60 },
    { low: 59, high: 61 },
    { low: 55, high: 61 },
  ])(
    "keeps every available path/daily/fixed/varied target inside %j",
    (range) => {
      const day = makeDailyPlan(range, [], false, seeded(), "2026-12-09", 5);
      expect(day.tasks.length).toBeGreaterThan(0);
      const check = (notes: { midi: number }[]) =>
        notes.forEach((t) => {
          expect(t.midi).toBeGreaterThanOrEqual(range.low);
          expect(t.midi).toBeLessThanOrEqual(range.high);
        });
      day.tasks.forEach((t) => check(t.targets));
      for (const s of SKILL_STEPS) {
        if (stepFitsRange(s, range))
          makeStepPlan(s, range, [], "free", seeded()).tasks.forEach((t) =>
            check(t.targets),
          );
        else expect(() => makeStepPlan(s, range, [])).toThrow(/wider/);
      }
      for (const e of EXERCISES.filter((e) => exerciseFitsRange(e, range))) {
        for (const round of [
          makeRound(e, range, seeded()),
          makePracticeRound(e, range, [], seeded()),
        ]) {
          expect(round).toHaveLength(5);
          round.forEach(check);
        }
      }
      const a = attempt();
      a.practice!.range = range;
      saveAttempt(a);
      expect(loadHistory().warning).toBe("");
    },
  );
  it("keeps earned medals without mixing evidence across ranges", () => {
    const s = stepById("match-1")!;
    const history = ["a", "b", "c"].map((n) => attempt(s.id, n, 85));
    const range = { low: 59, high: 65 };
    expect(skillProgress(s, history, range).medal).toBe("bronze");
    expect(skillProgress(s, history, range).recent).toHaveLength(0);
    expect(comparableAttempt(s, history[0], range)).toBe(false);
    history[2].practice!.range = range;
    expect(skillProgress(s, history, range).medal).toBe("none");
  });
});
