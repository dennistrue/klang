import { describe, expect, it, vi } from "vitest";
import { pianoSample } from "../core/piano";
import { countNote, pianoCell, type PianoNote } from "./accompaniment";
import { prepareKey, strike } from "../core/grand";
import type { Song } from "./model";
import silent from "./silent-night.json";

// Exercise both private arrangements without requiring a private chart or code.
const fixtures = [
  {
    id: "forrest-gump",
    bpm: 95,
    shift: [-4, 0, 3],
    bars: "intro rev final blue bright dusk home lean mellow minor pulse turn vturn wide",
    halves: "bhead btag head lift stop tag vhead vtag",
  },
  {
    id: "no-surprises",
    bpm: 76,
    shift: [-3, 0, 5],
    bars: "intro rev final c c1 c2 c3 dm f g1 g2 gm settle turn walk",
    halves: "",
  },
] as const;

describe("Piano accompaniment", () => {
  for (const { id, bpm, shift, bars, halves } of fixtures) {
    it(`plays every figure in ${id} in all three keys, including half bars`, () => {
      const song: Song = {
        ...silent,
        id,
        bpm,
        bar: 4,
        keys: shift.map((s) => ({ title: "Test", shift: s })),
        cellBeats: Object.fromEntries(
          halves
            .split(" ")
            .filter(Boolean)
            .map((name) => [name, 2]),
        ),
      };
      for (const name of [
        ...bars.split(" "),
        ...Object.keys(song.cellBeats!),
      ]) {
        const at = 2.5;
        const phrase = pianoCell(song, 1, name, at);
        expect(phrase.length).toBeGreaterThanOrEqual(3);
        expect(phrase[0].at).toBe(at);
        for (const [k, delta] of shift.entries()) {
          const notes = pianoCell(song, k, name, at);
          expect(notes).toEqual(
            phrase.map((e) => ({ ...e, midi: e.midi + delta })),
          );
          expect(
            notes.every(
              (n) =>
                n.kind === "chord" &&
                n.at >= at &&
                n.at < at + (song.cellBeats?.[name] ?? 4) &&
                n.length > 0.08 &&
                n.level > 0 &&
                n.level < 1 &&
                Math.abs(pianoSample(n.midi).midi - n.midi) <= 3,
            ),
          ).toBe(true);
        }
      }
      const last = countNote(song, 1, 3, 1);
      expect(last.midi).toBe(countNote(song, 0, 2, 2).midi - shift[0]);
      expect(last.level).toBeGreaterThan(countNote(song, 1, 1, 3).level);
    });
  }
});

// AudioBuffer's channel arrays are sufficient for checking channel alignment,
// initial silence, gain calibration and replay without a browser audio device.
function buffer(channels: number, length: number, sampleRate: number) {
  const data = Array.from({ length: channels }, () => new Float32Array(length));
  return {
    numberOfChannels: channels,
    sampleRate,
    length,
    duration: length / sampleRate,
    getChannelData: (n: number) => data[n],
  } as AudioBuffer;
}
const ctx = { createBuffer: buffer } as unknown as BaseAudioContext;

describe("Sampled grand piano", () => {
  it("preserves opposite-polarity attacks in mono, trims padding and matches key levels", () => {
    const raw = buffer(2, 60000, 10000);
    expect(() => prepareKey(ctx, raw)).toThrow(/attack/);
    raw.getChannelData(0).fill(0.35, 200);
    raw.getChannelData(1).fill(-0.35, 200);
    const { audio, gain } = prepareKey(ctx, raw);
    expect(audio.duration).toBe(4.5);
    expect(audio.getChannelData(0).findIndex((v) => v !== 0)).toBe(30);
    expect(audio.getChannelData(0)[60]).toBeCloseTo(
      audio.getChannelData(1)[60],
    );
    const mono = buffer(1, 60000, 10000);
    mono.getChannelData(0).fill(0.175, 200);
    expect(prepareKey(ctx, mono).gain).toBeCloseTo(2 * gain);
    expect(raw.getChannelData(1)[60]).toBe(0);
    expect(raw.getChannelData(1)[300]).toBeLessThan(0);
  });

  it("rejoins at the right sample position after a pause and avoids replaying spent notes", () => {
    const event: PianoNote = {
      kind: "chord",
      midi: 64,
      at: 0,
      level: 0.6,
      length: 1.2,
    };
    const sample = pianoSample(event.midi);
    const keys = new Map([
      [sample.file, { audio: buffer(1, 40000, 10000), gain: 1 }],
    ]);
    const source = {
      playbackRate: { value: 0 },
      connect: vi.fn(),
      start: vi.fn(),
    };
    const env = {
      connect: vi.fn(),
      gain: {
        setValueAtTime: vi.fn(),
        linearRampToValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
    };
    const renderer = {
      createBufferSource: vi.fn(() => source),
      createGain: () => env,
    } as unknown as BaseAudioContext;
    strike(renderer, {} as AudioNode, keys, event, 3, 1.4);
    expect(source.playbackRate.value).toBe(sample.playbackRate);
    expect(source.start.mock.calls[0][1]).toBeCloseTo(
      1.4 * sample.playbackRate,
    );
    const volume = env.gain.linearRampToValueAtTime.mock.calls[0][0];
    expect(volume).toBeGreaterThan(0);
    expect(volume).toBeLessThan(event.level / 2);
    const end = 3 + source.start.mock.calls[0][2] / sample.playbackRate;
    expect(env.gain.exponentialRampToValueAtTime.mock.calls[0][1]).toBeCloseTo(
      end,
    );
    strike(renderer, {} as AudioNode, keys, event, 6, 3);
    expect(renderer.createBufferSource).toHaveBeenCalledTimes(1);
  });
});
