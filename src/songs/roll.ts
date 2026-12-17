import { hzToMidi } from "../core/exercises";
import type { PitchFrame } from "../core/scoring";
import { catalogue, noteLabel, type Line } from "./model";
import { atTime, type Sequence, type SongPosition } from "./sequence";

type Pen = CanvasRenderingContext2D;
const cream = "#fff4dc",
  mint = "#8ce9c7",
  gold = "#ffd291",
  dim = "#adc5c6";
const W = 432,
  head = 99,
  speed = 91;
const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));
function font(c: Pen, size: number, weight = 600, story = false) {
  c.font =
    weight +
    " " +
    size +
    'px "' +
    (story ? "Fraunces Story" : "DM Sans Variable") +
    '"';
  c.letterSpacing = story ? "-.87px" : "0px";
}
function text(
  c: Pen,
  s: string,
  x: number,
  y: number,
  color: string,
  max = W,
  align: CanvasTextAlign = "center",
) {
  c.fillStyle = color;
  c.textAlign = align;
  c.fillText(s, x, y, max);
}
function box(
  c: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string,
) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.lineWidth = 1;
    c.strokeStyle = stroke;
    c.stroke();
  }
}
function dot(c: Pen, x: number, y: number, r: number, fill: string) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}
function lyricLayout(c: Pen, line: Line) {
  const split = line.split || line.words.length;
  return [line.words.slice(0, split), line.words.slice(split)]
    .filter((a) => a.length)
    .map((words, row) => {
      let size = split === line.words.length ? 38 : 30.6;
      font(c, size, 555, true);
      size *= Math.min(1, 386 / c.measureText(words.join(" ")).width);
      font(c, size, 555, true);
      const gap = c.measureText(" ").width;
      let left = (W - c.measureText(words.join(" ")).width) / 2;
      return words.map((w, i) => {
        const width = c.measureText(w).width;
        const events = line.events.filter((n) => n.w === i + (row ? split : 0));
        const last = events.at(-1)!;
        const word = {
          w,
          width,
          size,
          x: left,
          first: events[0].t,
          last: last.t + last.d,
        };
        left += width + gap;
        return word;
      });
    });
}
function drawLyrics(
  c: Pen,
  rows: ReturnType<typeof lyricLayout>,
  now: number,
  col: string,
) {
  const row = Math.max(
    0,
    rows.findIndex((r) => r.at(-1)!.last > now),
  );
  for (const [i, words] of rows.entries()) {
    const y = rows.length === 1 ? 52 : 30 + i * 36;
    for (const word of words) {
      const on = now >= word.first && now < word.last;
      font(c, word.size, 555, true);
      text(c, word.w, word.x, y, on ? col : i === row ? cream : dim, W, "left");
      if (on) {
        const w = word.width - 1;
        box(c, word.x + 0.5, y + 7, w, 2.4, 1, col + "48");
        box(
          c,
          word.x + 0.5,
          y + 7,
          Math.max(3, ((now - word.first) / (word.last - word.first)) * w),
          2.4,
          1,
          col,
        );
      }
    }
  }
}
function lanes(s: SongPosition, top: number, bottom: number) {
  const rows = [...new Set(s.phase.notes.map((n) => n.pitch))].sort(
    (a, b) => a - b,
  );
  let { low, high } = s.phase;
  if (high - low < 5) {
    low -= 2;
    high += 2;
  }
  const height = bottom - top,
    gap = rows.length < 2 ? 24 : Math.min(26, height / (rows.length - 1));
  const points = rows.map((n, j) =>
    Math.min(bottom - ((n - low) * height) / (high - low), bottom - j * gap),
  );
  for (let j = rows.length - 1; j >= 0; j--)
    points[j] = Math.max(
      points[j],
      j === rows.length - 1 ? top : points[j + 1] + gap,
    );
  for (let j = 1; j < rows.length; j++)
    points[j] = Math.min(points[j], points[j - 1] - gap);
  // Pitch and voice use exactly the same interpolated spacing, including
  // semitones separated slightly to keep the syllable labels legible.
  const yAt = (m: number) => {
    if (rows.length === 1) return points[0] - (m - rows[0]) * 26;
    let j = 1;
    while (j < rows.length - 1 && rows[j] < m) j++;
    return (
      points[j - 1] +
      ((points[j] - points[j - 1]) * (m - rows[j - 1])) /
        (rows[j] - rows[j - 1])
    );
  };
  return { rows, gap, yAt };
}
function drawNotes(
  c: Pen,
  s: SongPosition,
  height: number,
  col: string,
  base: string,
  beat: number,
  bar: number,
  trail: PitchFrame[],
) {
  const { part, phase, note, now } = s;
  const top = 104,
    bottom = height - 20;
  const { rows, yAt, gap } = lanes(s, top, bottom);
  const preview = s.rest || s.ahead > 3.64;
  for (const midi of rows) {
    const y = yAt(midi),
      on = note?.pitch === midi;
    box(c, 47, y - 0.5, W - 47, 1, 0.5, on ? col + "60" : "#b8d5d829");
    font(c, 13, on ? 760 : 540);
    text(c, noteLabel(midi), 40, y + 4.4, on ? col : dim, 38, "right");
  }
  const xAt = (b: number) =>
    preview
      ? 52 + (366 * (b - part.begin)) / (part.end - part.begin)
      : head + (b - now) * speed;
  c.save();
  c.beginPath();
  c.rect(46, top - 18, W - 46, bottom - top + 36);
  c.clip();
  if (!preview) {
    c.save();
    c.setLineDash([2.5, 5]);
    for (let i = Math.floor(now); i < now + 5; i++) {
      const x = xAt(i);
      c.strokeStyle = i % bar === 0 ? "#bedaec39" : "#bedaec1c";
      c.lineWidth = 0.85;
      c.beginPath();
      c.moveTo(x, top - 9);
      c.lineTo(x, bottom + 12);
      c.stroke();
    }
    c.restore();
  } else {
    c.strokeStyle = col + "5b";
    c.lineWidth = 1.6;
    part.notes.slice(1).forEach((b, i) => {
      const a = part.notes[i],
        x = xAt(a.until) - 4,
        xb = xAt(b.at) + 4;
      c.beginPath();
      c.moveTo(x, yAt(a.pitch));
      c.bezierCurveTo(xb, yAt(a.pitch), x, yAt(b.pitch), xb, yAt(b.pitch));
      c.stroke();
    });
  }
  for (const n of preview ? part.notes : phase.notes) {
    const x = xAt(n.at),
      w = xAt(n.until) - x;
    if (x + w < 45 || x > W) continue;
    const y = yAt(n.pitch),
      active = n === note,
      past = !preview && n.until <= now;
    const h = Math.min(gap + 1, active ? 26 : preview ? 21 : 23.5),
      len = Math.max(4, w - 2);
    const fill = active
      ? col
      : past
        ? col + "28"
        : phase.sing
          ? "#26534f"
          : "#594337";
    const stroke = active
      ? cream
      : past
        ? "#476065"
        : phase.sing
          ? "#70c6a9"
          : "#e4ad78";
    if (active) {
      c.shadowColor = col + "60";
      c.shadowBlur = 15;
    }
    box(c, x + 1, y - h / 2, len, h, Math.min(len * 0.33, 7), fill, stroke);
    c.shadowBlur = 0;
    if (n.s && len > 13) {
      const size = Math.min(h * 0.67, preview ? 12.4 : 13.6);
      font(c, size, active ? 775 : 645);
      if (past) c.globalAlpha = 0.5;
      text(c, n.s, x + w / 2, y + size * 0.34, active ? base : cream, len - 4);
      c.globalAlpha = 1;
    } else dot(c, x + w / 2, y, 1.8, active ? base : col);
  }
  c.restore();
  if (preview) return "";
  const fade = c.createLinearGradient(46, 0, 73, 0);
  fade.addColorStop(0, base);
  fade.addColorStop(1, base + "00");
  c.fillStyle = fade;
  c.fillRect(46, top - 18, 27, bottom - top + 36);
  const y = note ? yAt(note.pitch) : 0;
  if (note) {
    if (y - 16 > top - 12)
      box(c, head - 1, top - 12, 2, y - top - 4, 1, cream + "cc");
    if (y + 16 < bottom + 12)
      box(c, head - 1, y + 16, 2, bottom - y - 4, 1, cream + "cc");
    for (const d of [-1, 1]) dot(c, head, y + d * 16, 3.8, cream);
  } else box(c, head - 1, top - 11, 2, bottom - top + 23, 1, cream + "cc");
  c.fillStyle = cream;
  c.beginPath();
  c.moveTo(head - 7, top - 21);
  c.lineTo(head + 7, top - 21);
  c.lineTo(head, top - 13);
  c.fill();
  if (!phase.sing || !trail.length || s.ended) return "";
  let last: PitchFrame | undefined;
  for (const f of trail) {
    const ago = s.seconds - f.time;
    if (ago > 0.48 || ago < -0.1 || f.hz === null) continue;
    if (
      last?.hz &&
      f.time - last.time < 0.14 &&
      Math.abs(hzToMidi(f.hz) - hzToMidi(last.hz)) < 3.8
    ) {
      c.beginPath();
      c.moveTo(
        Math.max(46, head - ((s.seconds - last.time) * speed) / beat),
        clamp(yAt(hzToMidi(last.hz)), top - 8, bottom + 8),
      );
      c.lineTo(
        Math.min(head, head - (ago * speed) / beat),
        clamp(yAt(hzToMidi(f.hz)), top - 8, bottom + 8),
      );
      c.lineWidth = 4.8;
      c.strokeStyle = base;
      c.stroke();
      c.lineWidth = 2.8;
      c.strokeStyle = cream;
      c.stroke();
    }
    last = f;
  }
  if (!last?.hz || s.seconds - last.time > 0.19) return "";
  const voice = hzToMidi(last.hz),
    actual = yAt(voice),
    py = clamp(actual, top - 4, bottom + 4);
  const diff = note ? voice - note.pitch : 0;
  const label =
    note &&
    last.time >= s.seconds - (now - note.at) * beat &&
    last.time < s.seconds + (note.until - now) * beat
      ? Math.abs(diff) < 0.5
        ? "On pitch"
        : diff < 0
          ? "Too low"
          : "Too high"
      : "";
  const tint = label === "On pitch" ? mint : label ? "#ffb49a" : cream;
  dot(c, head, py, 8.5, base);
  dot(c, head, py, 6.6, cream);
  dot(c, head, py, 4.7, tint);
  if (py !== actual) {
    const dir = actual < top ? -1 : 1;
    c.fillStyle = tint;
    c.beginPath();
    c.moveTo(head - 5, py + dir * 9);
    c.lineTo(head + 5, py + dir * 9);
    c.lineTo(head, py + dir * 14);
    c.fill();
  }
  return label;
}
export function createRoll(canvas: HTMLCanvasElement, plan: Sequence) {
  const c = canvas.getContext("2d", { alpha: false })!;
  const base = catalogue[plan.song.id].base;
  const rect = canvas.getBoundingClientRect(),
    dpr = Math.max(1.5, Math.min(3, window.devicePixelRatio));
  const height = Math.max(196, (W * rect.height) / Math.max(1, rect.width));
  canvas.width = Math.max(1, Math.round(rect.width * dpr));
  canvas.height = Math.round((height * canvas.width) / W);
  c.scale(canvas.width / W, canvas.height / height);
  c.lineCap = "round";
  c.lineJoin = "round";
  const layouts = plan.song.lines.map((l) => lyricLayout(c, l));
  return (seconds: number, trail: PitchFrame[], restart?: number) => {
    let s = atTime(plan, seconds);
    if (
      restart !== undefined &&
      seconds < restart &&
      restart - seconds <= 3.3 * plan.beat
    ) {
      const next = atTime(plan, restart + 0.0001);
      const ahead = (restart - seconds) / plan.beat;
      s = {
        ...s,
        part: next.part,
        phase: {
          ...next.phase,
          notes: next.phase.notes.filter((n) => n.order >= next.part.order),
        },
        note: undefined,
        ahead,
        count: Math.min(Math.ceil(ahead), plan.song.bar === 2 ? 2 : 3),
      };
    }
    const col = s.phase.sing ? mint : gold;
    c.fillStyle = base;
    c.fillRect(0, 0, W, height);
    drawLyrics(c, layouts[s.part.line.id], s.now - s.part.at, col);
    const live = drawNotes(
      c,
      s,
      height,
      col,
      base,
      plan.beat,
      plan.song.bar,
      trail,
    );
    const status = s.ended
      ? "Complete"
      : s.rest
        ? plan.mix.only
          ? "Ready to sing"
          : "Listen, then sing"
        : s.count
          ? (s.phase.sing ? "Sing in " : "Listen in ") + s.count
          : s.ahead > 0
            ? "Intro"
            : s.phase.sing
              ? live || "Your turn"
              : plan.preview
                ? "Preview"
                : "Listen";
    return { s, status };
  };
}
