import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GameStage } from "./GameStage";
import { GAME_IDS } from "../core/games";
import { makeStepPlan } from "../core/plans";
import { stepById } from "../core/curriculum";
import { midiToHz } from "../core/exercises";
import type { SessionPosition } from "../core/session";

describe("hidden game feedback", () => {
  it("never encodes correct versus wrong singing in hidden-tier markup", () => {
    for (const format of GAME_IDS)
      for (const tier of [1, 2, 3]) {
        const task = makeStepPlan(
          stepById(`${format}-${tier}`)!,
          { low: 55, high: 67 },
          [],
        ).tasks[0];
        const live =
          tier === 1 && ["glide", "ground", "harmony"].includes(format);
        if (live) continue;
        const position: SessionPosition = {
          index: 0,
          phase: "singing",
          time: 0.4,
          elapsed: 10,
          total: 20,
        };
        const render = (offset: number) =>
          renderToStaticMarkup(
            createElement(GameStage, {
              task,
              position,
              inputDelayMs: 0,
              frames: [
                { time: 0.3, hz: midiToHz(task.targets[0].midi + offset) },
              ],
            }),
          );
        expect(render(0), `${format} ${tier}`).toBe(render(5));
        expect(render(0)).toContain('data-feedback="hidden"');
      }
  });
  it("keeps the first Detective take hidden after capture, before judgment", () => {
    const task = makeStepPlan(
      stepById("detective-1")!,
      { low: 55, high: 67 },
      [],
    ).tasks[0];
    const render = (hz: number | null) =>
      renderToStaticMarkup(
        createElement(GameStage, {
          task,
          inputDelayMs: 0,
          position: {
            index: 0,
            phase: "rest",
            time: 4,
            elapsed: 10,
            total: 12,
          },
          frames: Array.from({ length: 60 }, (_, i) => ({
            time: i * 0.05,
            hz,
          })),
        }),
      );
    expect(render(midiToHz(task.targets[0].midi))).toBe(render(null));
    expect(render(null)).not.toContain("game-round-result");
  });
});
