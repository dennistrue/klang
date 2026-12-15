import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { SessionSummary } from "./SessionSummary";
import { stepById, stepExercise } from "../core/curriculum";
import { makeEvidence } from "../core/evidence";
import { midiToHz } from "../core/exercises";
import { attempt, range, seeded } from "../core/learning.test-helper";
import { makeStepPlan } from "../core/plans";
import { sequenceName } from "../core/practice";
import { FRAME_SECONDS } from "../core/scoring";

function starter(firstBins: number) {
  const step = stepById("match-1")!;
  const plan = makeStepPlan(step, range, [], "path", seeded());
  const history = plan.tasks.map((task, i) => {
    const a = attempt(step.id, sequenceName(task.targets));
    Object.assign(a.practice!.curriculum!, {
      session: plan.id,
      task: task.id,
      source: "path",
    });
    // The first voice takes time to find the note. The second is accurate
    // but far too short. Time on target and overall score rank them differently.
    const midi = task.targets[0].midi;
    const frames = Array.from({ length: 60 }, (_, bin) => ({
      time: bin * FRAME_SECONDS,
      hz:
        i === 0
          ? midiToHz(bin < 60 - firstBins ? midi + 2 : midi)
          : i === 1 && bin >= 12 && bin < 26
            ? midiToHz(midi)
            : null,
    }));
    a.evidence = makeEvidence(stepExercise(step), task.targets, frames, {
      monitorLevel: 0,
      presentation: "full",
      reference: "session",
    });
    a.metrics = a.evidence.take.metrics;
    return a;
  });
  const noop = () => {};
  const markup = renderToStaticMarkup(
    createElement(SessionSummary, {
      plan,
      history,
      recordings: new Map(),
      replaying: null,
      onReplay: noop,
      onExit: noop,
      onRepeat: noop,
      onLesson: noop,
    }),
  );
  return { markup, scores: history.map((a) => a.metrics.score) };
}

it("celebrates a late match even when a short miss has a better score", () => {
  const { markup, scores } = starter(28);
  expect(scores[0]).toBeLessThan(scores[1]);
  expect(markup).toContain("You found it!");
  expect(markup).toContain("1.4s on target. Goal 1s.");
  expect(markup).toContain('aria-valuenow="100"');
  expect(markup).toContain("Chapter 2 unlocked");
  expect(markup).toContain(`Best ${scores[1]}/100`);
  expect(markup.match(/aria-label="Passed"/g)).toHaveLength(1);
});

it("shows a real near miss without rounding up or pooling attempts", () => {
  const { markup } = starter(19);
  expect(markup).toContain("Almost there!");
  expect(markup).toContain("0.95s on target. Goal 1s.");
  expect(markup).toContain('aria-valuenow="95"');
  expect(markup).toContain("Try again");
  expect(markup).not.toContain("Chapter 2 unlocked");
  expect(markup).not.toContain('aria-label="Passed"');
});
