import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GameTiming, turnCue } from "./GameTiming";
import { PitchLane } from "./PitchLane";
import { stepById } from "../core/curriculum";
import { midiToHz } from "../core/exercises";
import { range, seeded } from "../core/learning.test-helper";
import { makeStepPlan, planCues } from "../core/plans";
import { sessionPosition, sessionTimeline } from "../core/session";

function run(id: string, seed = 3) {
  const tasks = makeStepPlan(
    stepById(id)!,
    range,
    [],
    "path",
    seeded(seed),
  ).tasks;
  const windows = sessionTimeline(planCues(tasks));
  const task = tasks[0],
    w = windows[0];
  const cue = (elapsed: number) =>
    turnCue(task, sessionPosition(windows, elapsed));
  return { task, w, cue, windows };
}

describe("heard-clock timing cues", () => {
  it.each([
    "match-1",
    "support-1",
    "self-match-1",
    "hold-1",
    "ground-1",
    "harmony-2",
    "harmony-3",
    "melody-3",
  ])("%s separates reference, countdown, exact onset and rest", (id) => {
    const { task, w, cue, windows } = run(id);
    expect(cue(w.reference).title).toMatch(/Listen|Hear/);
    expect(cue(w.referenceEnd).title).toEqual("Sing in 3");
    expect(cue(w.sing - 1).title).toEqual("Sing in 2");
    expect(cue(w.sing - 0.001).title).toEqual("Sing in 1");
    expect(cue(w.sing).title).toEqual("Sing now");
    expect(cue(w.end).title).toBe("Take a breath");
    expect(cue(windows.at(-1)!.end).title).toBe("All done");
    const render = (delay: number) =>
      renderToStaticMarkup(
        createElement(GameTiming, {
          task,
          inputDelayMs: delay,
          position: sessionPosition(windows, w.sing),
        }),
      );
    expect(render(0)).toEqual(render(600));
    expect(render(0)).toContain('data-turn="sing"');
  });
  it.each(["missing-1", "missing-2", "missing-3"])(
    "counts down to the actual holes in %s, never to the start of backing",
    (id) => {
      for (let seed = 1; seed < 8; seed++) {
        const { task, w, cue } = run(id, seed);
        for (const [i, t] of task.targets.entries()) {
          const onset = w.sing + t.start;
          expect(cue(onset - 1.49).title).toBe("Sing in 3");
          expect(cue(onset - 0.01).title).toBe("Sing in 1");
          expect(cue(onset)).toEqual({
            title: "Sing now",
            detail: `Fill gap ${i + 1} of ${task.targets.length}`,
          });
          expect(cue(onset + t.duration).title).not.toBe("Sing now");
        }
        for (const n of task.game!.backing)
          expect(cue(w.sing + n.start + 0.01).title).not.toBe("Sing now");
      }
    },
  );
  it("advances short notes on their exact boundaries even later in the session", () => {
    const { windows, task } = run("melody-3");
    for (const w of windows)
      for (const [i, t] of task.targets.entries())
        expect(
          turnCue(task, sessionPosition(windows, w.sing + t.start)).detail,
        ).toContain(`Note ${i + 1} of 5`);
  });
  it.each(["self-match-1", "self-interval-1", "self-melody-2"])(
    "%s has no live pitch leaks in the guide or the lane",
    (id) => {
      const { windows, w, task } = run(id);
      const position = sessionPosition(windows, w.sing + 1.1);
      const render = (offset: number) => {
        const frames = Array.from({ length: 22 }, (_, i) => ({
          time: i * 0.05,
          hz: midiToHz(task.targets[0].midi + offset),
        }));
        return (
          renderToStaticMarkup(
            createElement(GameTiming, { task, position, frames }),
          ) +
          renderToStaticMarkup(
            createElement(PitchLane, {
              targets: task.targets,
              frames,
              phase: "singing",
              time: 1.1,
              rhythmOnly: true,
            }),
          )
        );
      };
      expect(render(0)).toBe(render(-5));
      expect(render(0)).not.toMatch(
        /Time on target|Hold it there|voice-dot|axis-label|note-hit/,
      );
      expect(render(0)).toContain("Rhythm lane");
    },
  );
  it("uses the same one-second rule as saved attempts for the live meter", () => {
    const { windows, w, task } = run("match-1");
    const render = (count: number) =>
      renderToStaticMarkup(
        createElement(GameTiming, {
          task,
          position: sessionPosition(windows, w.sing + 1.05),
          frames: Array.from({ length: count }, (_, i) => ({
            time: i * 0.05,
            hz: midiToHz(task.targets[0].midi + 0.35),
          })),
        }),
      );
    expect(render(19)).toContain('aria-valuenow="95"');
    expect(render(19)).not.toContain("1 second matched");
    expect(render(20)).toContain("1 second matched");
    expect(render(20)).toContain("Hold it there");
  });
});
