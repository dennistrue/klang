import { attempt as lessonAttempt } from "./learning.test-helper";
import { beforeEach, it, expect, vi } from "vitest";
import { loadHistory, saveAttempt, loadRange, saveRange } from "./storage";
import type { Attempt } from "./storage";
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  });
});
const attempt: Attempt = {
  id: "a",
  date: new Date().toISOString(),
  exerciseId: "match",
  key: "test",
  notes: "C4",
  version: 1,
  metrics: {
    score: 100,
    accuracy: 100,
    stability: 100,
    onset: 100,
    accuracyCents: 0,
    stabilityCents: 0,
    onsetCents: 0,
    coverage: 1,
  },
};
it("persists attempts and settings across reads", () => {
  saveAttempt(attempt);
  expect(loadHistory().attempts).toEqual([attempt]);
  saveRange({ low: 60, high: 72 });
  expect(loadRange()).toEqual({ low: 60, high: 72 });
});
it("preserves hidden-pitch context without invalidating old results", () => {
  saveAttempt(attempt);
  const hidden = { ...attempt, id: "hidden", visualFeedback: "after" as const };
  saveAttempt(hidden);
  expect(loadHistory().attempts).toEqual([attempt, hidden]);
  expect(() =>
    saveAttempt({ ...hidden, visualFeedback: "invalid" as "after" }),
  ).toThrow("invalid");
  expect(loadHistory().attempts).toEqual([attempt, hidden]);
});
it("round-trips curriculum attempts and rejects invalid new data before changing history", () => {
  saveAttempt(attempt);
  const practice = {
    mode: "varied" as const,
    range: { low: 55, high: 67 },
    generator: 1,
    curriculum: {
      step: "match-1",
      tier: 1,
      version: 1,
      session: "session",
      task: "task",
      source: "daily" as const,
    },
  };
  const next = { ...attempt, id: "new", practice };
  saveAttempt(next);
  expect(loadHistory().attempts).toEqual([attempt, next]);
  expect(() =>
    saveAttempt({
      ...next,
      sync: {
        id: "",
        enabled: false,
        playbackMs: 0,
        captureOutputMs: 0,
        inputMs: 0,
        inputMeasured: false,
        savedAt: "",
      },
    }),
  ).toThrow("invalid");
  expect(loadHistory().attempts).toEqual([attempt, next]);
});
it("round-trips optional level progress without invalidating older history", () => {
  saveAttempt(attempt);
  const practice = {
    mode: "varied" as const,
    range: { low: 55, high: 67 },
    generator: 1,
    level: { id: "find", protocol: 1, firstAttempt: false },
  };
  saveAttempt({ ...attempt, id: "level-attempt", practice });
  expect(loadHistory().attempts).toEqual([
    attempt,
    { ...attempt, id: "level-attempt", practice },
  ]);
  for (const level of [
    null,
    {},
    { ...practice.level, protocol: 0 },
    { ...practice.level, firstAttempt: "yes" },
  ]) {
    store.set(
      "klang.history.v1",
      JSON.stringify([{ ...attempt, practice: { ...practice, level } }]),
    );
    expect(loadHistory().warning).not.toBe("");
  }
});
it("preserves corrupt history instead of silently overwriting", () => {
  store.set("klang.history.v1", "corrupt");
  expect(loadHistory().warning).not.toBe("");
  expect(() => saveAttempt(attempt)).toThrow();
  expect(store.get("klang.history.v1")).toBe("corrupt");
});
it("rejects malformed entries", () => {
  store.set(
    "klang.history.v1",
    JSON.stringify([{ ...attempt, metrics: { score: 100 } }]),
  );
  expect(loadHistory().warning).not.toBe("");
});
it("reports quota errors", () => {
  vi.stubGlobal("localStorage", {
    getItem: () => null,
    setItem: () => {
      throw new Error("quota");
    },
  });
  expect(() => saveAttempt(attempt)).toThrow("could not be saved");
});
it("falls back from invalid register data", () => {
  store.set("klang.range.v1", '{"low":90,"high":20}');
  expect(loadRange()).toEqual({ low: 55, high: 67 });
});
it("preserves old history and validates optional practice context", () => {
  saveAttempt(attempt);
  const practice = {
    mode: "varied" as const,
    range: { low: 55, high: 67 },
    generator: 1,
  };
  saveAttempt({ ...attempt, id: "b", practice });
  expect(loadHistory().attempts).toHaveLength(2);
  expect(loadHistory().attempts[1].practice).toEqual(practice);
  for (const invalid of [
    { ...practice, mode: "anything" },
    { ...practice, generator: 0 },
    { ...practice, range: { low: 62, high: 60 } },
  ]) {
    store.set(
      "klang.history.v1",
      JSON.stringify([{ ...attempt, practice: invalid }]),
    );
    expect(loadHistory().warning).not.toBe("");
  }
});

it("saving a completed task twice cannot award another result, while a new task can", () => {
  const a = lessonAttempt();
  saveAttempt(a);
  expect(saveAttempt({ ...a, id: "duplicate-delivery" })).toHaveLength(1);
  const next = structuredClone(a);
  next.id = "next";
  next.practice!.curriculum!.task = "next-task";
  expect(saveAttempt(next)).toHaveLength(2);
});
