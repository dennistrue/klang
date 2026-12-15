import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GameStage } from "./GameStage";
import { type GameId, makeGameRound } from "../core/games";
import { midiToHz } from "../core/exercises";
import type { SessionPosition } from "../core/session";

const gameTask = (format: GameId, tier: number) => ({
  id: "test",
  step: `${format}-${tier}`,
  reason: "",
  restAfter: 2,
  ...makeGameRound(format, tier, { low: 55, high: 67 })[0],
});
describe("hidden game feedback", () => {
  it("never encodes correct versus wrong singing in hidden-tier markup", () => {
    for (const format of ["ground", "harmony", "missing"] as const)
      for (const tier of [1, 2, 3]) {
        const task = gameTask(format, tier);
        const live = tier === 1 && ["ground", "harmony"].includes(format);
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
  it.each(["ground", "harmony"] as const)(
    "shows %s guidance only while singing at level one",
    (format) => {
      const task = gameTask(format, 1);
      const render = (offset: number, phase: SessionPosition["phase"]) =>
        renderToStaticMarkup(
          createElement(GameStage, {
            task,
            inputDelayMs: 0,
            position: { index: 0, phase, time: 0.4, elapsed: 10, total: 12 },
            frames: [
              { time: 0.3, hz: midiToHz(task.targets[0].midi + offset) },
            ],
          }),
        );
      expect(render(0, "singing")).toContain('data-feedback="live"');
      expect(render(2, "singing")).toContain("lower");
      expect(render(-2, "singing")).toContain("higher");
      for (const phase of ["reference", "rest"] as const)
        expect(render(0, phase)).toBe(render(-2, phase));
    },
  );
  it("labels the actual accompaniment in Missing Notes", () => {
    const task = gameTask("missing", 1);
    const render = (sound: "sine" | "piano") =>
      renderToStaticMarkup(
        createElement(GameStage, {
          task,
          inputDelayMs: 0,
          position: {
            index: 0,
            phase: "singing",
            time: task.targets[0].start,
            elapsed: 10,
            total: 20,
          },
          frames: [],
          sound,
        }),
      );
    expect(render("sine")).toContain("TONE");
    expect(render("sine")).not.toContain("PIANO");
    expect(render("piano")).toContain("PIANO");
    expect(render("piano")).toContain("YOU");
    expect(render("piano")).toContain("is-missing is-current");
  });
});
