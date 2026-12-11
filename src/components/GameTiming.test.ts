import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GameTiming } from "./GameTiming";
import { GameStage } from "./GameStage";
import { makeGameRound } from "../core/games";
import { historicalStepById } from "../core/curriculum";
import { sessionPosition, sessionTimeline } from "../core/session";

const taskFor = (id: string) => {
  const step = historicalStepById(id)!;
  return {
    id,
    step: id,
    restAfter: 2,
    reason: "",
    ...makeGameRound(
      step.format!,
      step.tier,
      { low: 55, high: 67 },
      [],
      () => 0.3,
    )[0],
  };
};
const windowsFor = (task: ReturnType<typeof taskFor>) =>
  sessionTimeline([
    {
      targets: task.targets,
      referenceTargets: task.game.reference,
      prepareSeconds: task.game.prepare,
      responseSeconds: task.game.responseSeconds,
    },
  ]);

describe("heard-clock timing cues", () => {
  it.each(["detective-1", "memory-3", "glide-1"])(
    "%s distinguishes the reference, countdown, exact singing onset and stop",
    (id) => {
      const task = taskFor(id);
      const windows = windowsFor(task);
      const w = windows[0];
      const renderAt = (elapsed: number) =>
        renderToStaticMarkup(
          createElement(GameTiming, {
            task,
            position: sessionPosition(windows, elapsed),
          }),
        );
      expect(renderAt(w.reference)).toContain('data-phase="reference"');
      expect(renderAt(w.reference)).toContain(
        "Your turn comes after the countdown",
      );
      const preparing = renderAt(w.referenceEnd);
      expect(preparing).toContain('data-phase="prepare"');
      expect(preparing).toContain(`<b>${Math.ceil(task.game!.prepare)}</b>`);
      const lastMoment = renderAt(w.sing - 0.001);
      expect(lastMoment).toContain("Sing in");
      expect(lastMoment).toContain("<b>1</b>");
      expect(lastMoment).not.toContain("<b>GO</b>");
      expect(renderAt(w.sing)).toContain("<b>GO</b>");
      expect(renderAt(w.sing)).toContain(
        id.startsWith("glide") ? "Hold the start" : "Sing now",
      );
      expect(renderAt(w.end)).toContain("Voice off");
      expect(renderAt(w.end)).not.toContain("<b>GO</b>");
    },
  );

  it("marks each Detective note boundary without showing pitch", () => {
    const task = taskFor("detective-3");
    const windows = windowsFor(task);
    for (const [i, note] of task.targets.entries()) {
      const render = renderToStaticMarkup(
        createElement(GameTiming, {
          task,
          position: sessionPosition(windows, windows[0].sing + note.start),
        }),
      );
      expect(render).toContain(`data-active-slot="${i}"`);
      expect(render).toContain(`Note ${i + 1}`);
      expect(render).not.toMatch(/cents|Too high|Too low/);
    }
  });

  it("gives Glide exact Hold, Glide and Land timing instead of a target curve", () => {
    const task = taskFor("glide-2");
    const windows = windowsFor(task);
    for (const [time, action] of [
      [0.79, "Hold the start"],
      [0.8, "Glide now"],
      [2.99, "Glide now"],
      [3, "Land &amp; hold"],
    ] as const) {
      const position = sessionPosition(windows, windows[0].sing + time);
      const render = (delay: number) =>
        renderToStaticMarkup(
          createElement(GameStage, {
            task,
            position,
            frames: [],
            inputDelayMs: delay,
          }),
        );
      expect(render(0)).toContain(action);
      // Input latency shifts the voice trace, not when the singer sees GO.
      expect(render(0)).toBe(render(600));
      expect(render(0)).not.toContain("landing-route");
    }
  });
});
