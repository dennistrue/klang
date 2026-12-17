import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  RepeatLine,
  X,
} from "../components/Icons";
import {
  fits,
  groupsOf,
  lineLabel,
  lineRange,
  linesLabel,
  rangeLabel,
  shiftBy,
  timeText,
  type Mix,
  type Song,
} from "./model";
import { sequence } from "./sequence";
import type { VoiceRange } from "../core/exercises";
import type { SongAttempt } from "./progress";

export function Sheet({
  title,
  children,
  cancel,
  footer,
  large = false,
}: {
  title: string;
  children: ReactNode;
  footer: ReactNode;
  large?: boolean;
  cancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dlg = ref.current!;
    dlg.showModal();
    dlg.querySelector("h2")?.focus({ preventScroll: true });
    return () => dlg.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={"song-sheet" + (large ? " sheet-tall" : "")}
      onCancel={(e) => {
        e.preventDefault();
        cancel();
      }}
      onClick={(e) => {
        if (e.target !== ref.current) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (
          e.clientY < r.top ||
          e.clientY > r.bottom ||
          e.clientX < r.left ||
          e.clientX > r.right
        )
          cancel();
      }}
    >
      <header>
        <h2 tabIndex={-1}>{title}</h2>
        <button aria-label="Close" onClick={cancel}>
          <X size={20} />
        </button>
      </header>
      {children}
      <footer>{footer}</footer>
    </dialog>
  );
}
export function Toggle({
  label,
  help,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  help?: string;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="song-toggle"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      disabled={disabled}
      onClick={onChange}
    >
      <span>
        {label}
        {help && <small>{help}</small>}
      </span>
      <i aria-hidden="true" />
    </button>
  );
}
type Props = {
  song: Song;
  mix: Mix;
  cancel: () => void;
  apply: (value: Mix) => void;
};
export function LineEditor({
  song,
  mix,
  apply,
  cancel,
  rows,
}: Props & { rows: SongAttempt[] }) {
  const [list, set] = useState(mix.list);
  const [separate, setSeparate] = useState(mix.perLine);
  const [queue, showQueue] = useState(false);
  const scroll = useRef<HTMLDivElement>(null);
  const groups = groupsOf(song);
  const next = { ...mix, list, perLine: separate };
  const duration = list.length ? timeText(sequence(song, next).duration) : "";
  const scores = new Map(
    rows.filter((r) => r.song === song.id).map((r) => [r.line, r.score]),
  );
  const swap = (i: number, j: number) => {
    const updated = [...list];
    [updated[i], updated[j]] = [updated[j], updated[i]];
    set(updated);
    requestAnimationFrame(() =>
      scroll.current
        ?.querySelectorAll("article")
        [j]?.scrollIntoView({ block: "nearest" }),
    );
  };
  const switchTab = (tab: boolean) => {
    showQueue(tab);
    scroll.current?.scrollTo(0, 0);
  };
  const tooLong = list.length > 256;
  return (
    <Sheet
      title="Choose lines"
      cancel={cancel}
      large
      footer={
        <>
          <Toggle
            label="One line at a time"
            help="Get a new count before each line"
            checked={separate}
            onChange={() => setSeparate(!separate)}
            disabled={list.length < 2}
          />
          <button
            className="song-main"
            disabled={!list.length || tooLong}
            onClick={() => apply(next)}
          >
            {tooLong
              ? "Choose up to 256 lines"
              : list.length
                ? "Use " + linesLabel(list.length) + " · " + duration
                : "Choose a line"}
          </button>
        </>
      }
    >
      <div className="song-tabs">
        <button aria-pressed={!queue} onClick={() => switchTab(false)}>
          Song
        </button>
        <button aria-pressed={queue} onClick={() => switchTab(true)}>
          My mix <span aria-live="polite">{list.length}</span>
        </button>
      </div>
      <div className="editor-actions">
        {!queue && groups.length > 1 ? (
          <label>
            Jump to section <ChevronDown size={16} />
            <select
              aria-label="Jump to section"
              value=""
              onChange={(e) => {
                const name = e.target.value;
                if (name)
                  scroll.current
                    ?.querySelectorAll("section")
                    [Number(name)]?.scrollIntoView({ block: "start" });
              }}
            >
              <option value="">Jump to section</option>
              {groups.map((g, i) => (
                <option value={i} key={i}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <span>
            {queue ? "In play order" : linesLabel(list.length) + " selected"}
          </span>
        )}
        {!queue && (
          <button onClick={() => set(song.lines.map((l) => l.id))}>
            Select all
          </button>
        )}
        <button disabled={!list.length} onClick={() => set([])}>
          Clear
        </button>
      </div>
      <div ref={scroll} className="song-scroll">
        {queue ? (
          list.length ? (
            <>
              <p>Move or repeat a line to build your mix.</p>
              {list.map((id, i) => (
                <article className="editor-item" key={i}>
                  <b>{i + 1}</b>
                  <div>
                    <small>{lineLabel(song, id)}</small>
                    <p>{song.lines[id].title}</p>
                    <div className="editor-tools">
                      <button
                        aria-label={"Move item " + (i + 1) + " up"}
                        disabled={!i}
                        onClick={() => swap(i, i - 1)}
                      >
                        <ArrowUp size={18} />
                      </button>
                      <button
                        aria-label={"Move item " + (i + 1) + " down"}
                        disabled={i === list.length - 1}
                        onClick={() => swap(i, i + 1)}
                      >
                        <ArrowDown size={18} />
                      </button>
                      <button
                        disabled={list.length >= 256}
                        onClick={() =>
                          set([
                            ...list.slice(0, i + 1),
                            id,
                            ...list.slice(i + 1),
                          ])
                        }
                      >
                        <RepeatLine size={18} />
                        Repeat
                      </button>
                      <button
                        aria-label={"Remove item " + (i + 1)}
                        onClick={() => set(list.filter((_, k) => k !== i))}
                      >
                        <X size={18} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </>
          ) : (
            <button className="song-link" onClick={() => switchTab(false)}>
              Choose from song
            </button>
          )
        ) : (
          groups.map(({ name, lines }) => {
            const ids = lines.map((l) => l.id);
            const full = ids.every((i) => list.includes(i));
            return (
              <section className="editor-group" key={name}>
                <header>
                  <h3>{name}</h3>
                  <button aria-label={"Only " + name} onClick={() => set(ids)}>
                    Only
                  </button>
                  {full && (
                    <button
                      aria-label={"Add " + name + " again"}
                      disabled={list.length + ids.length > 256}
                      onClick={() => set([...list, ...ids])}
                    >
                      + Again
                    </button>
                  )}
                  <button
                    className="editor-add"
                    aria-label={(full ? "Remove " : "Add ") + name}
                    aria-pressed={full}
                    onClick={() =>
                      set(
                        full
                          ? list.filter((i) => !ids.includes(i))
                          : [...list, ...ids.filter((i) => !list.includes(i))],
                      )
                    }
                  >
                    {full ? <Check size={18} /> : "+ Add"}
                  </button>
                </header>
                {lines.map((l) => {
                  const times = list.filter((i) => i === l.id).length;
                  return (
                    <button
                      className="editor-line"
                      key={l.id}
                      aria-pressed={!!times}
                      aria-label={lineLabel(song, l.id) + ", " + l.title}
                      onClick={() =>
                        set(
                          times
                            ? list.filter((i) => i !== l.id)
                            : [...list, l.id],
                        )
                      }
                    >
                      <small>{String(l.id + 1).padStart(2, "0")}</small>
                      <span>{l.title}</span>
                      {scores.has(l.id) && (
                        <b title="Latest score">{scores.get(l.id)}</b>
                      )}
                      <i aria-hidden="true">
                        {times > 1 ? (
                          "×" + times
                        ) : times ? (
                          <Check size={15} />
                        ) : null}
                      </i>
                    </button>
                  );
                })}
              </section>
            );
          })
        )}
      </div>
    </Sheet>
  );
}
export function RangeChooser({
  song,
  mix,
  range,
  apply,
  cancel,
  pending,
}: { range: VoiceRange; pending: boolean } & Props) {
  const [next, set] = useState(mix);
  const notes = lineRange(song, next.list, shiftBy(song, next));
  const outside = !fits(notes, range);
  return (
    <Sheet
      title="Vocal range"
      cancel={cancel}
      footer={
        <button className="song-main" onClick={() => apply(next)}>
          {pending
            ? outside
              ? "Sing in this range"
              : "Sing & score"
            : outside
              ? "Use this range for this song"
              : "Apply range"}
        </button>
      }
    >
      <div className="song-scroll">
        <p>
          Your training range is {rangeLabel(range)}. The backing follows your
          chosen key.
        </p>
        <div className="song-keys">
          {song.keys.map((k, i) => (
            <button
              aria-pressed={i === next.key}
              key={i}
              onClick={() => set({ ...next, key: i })}
            >
              <b>{k.title}</b>
              <small>
                {rangeLabel(
                  lineRange(song, next.list, k.shift + (next.octave ? 12 : 0)),
                )}
              </small>
            </button>
          ))}
        </div>
        <Toggle
          label="Sing an octave higher"
          checked={next.octave}
          help="Only the melody moves up."
          onChange={() => set({ ...next, octave: !next.octave })}
        />
        {outside && (
          <p className="outside-range">
            These lines go outside your training range. Try fewer lines or
            another key. Only sing what feels comfortable.
          </p>
        )}
      </div>
    </Sheet>
  );
}
