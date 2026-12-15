import { LEVELS, levelProgress } from "../core/levels";
import { useEffect, useRef, useState } from "react";
import { LessonGoal } from "./LessonGoal";
import { LockKeyhole, ArrowRight, X, Check, Play, Headphones } from "./Icons";
import {
  countsForChapter,
  isFirstMatch,
  stepRequirement,
  lessonLabel,
  pathProgress,
} from "../core/curriculum";
import { starterHelp } from "../core/feedback";
import type { SkillStep } from "../core/curriculum";
import type { Attempt } from "../core/storage";
import type { VoiceRange } from "../core/exercises";
import { SkillIcon, skillColors } from "./SkillIcon";
import { brandAsset, DailyArtwork } from "./Brand";

type Path = ReturnType<typeof pathProgress>;

// Sample the centre of each painted path at regular heights. The number of
// lessons and the height of each chapter come from the live curriculum.
const pathCentres = [
  [49, 44, 58, 79, 74, 62, 67, 55, 24, 18, 24, 20, 19, 40, 54, 51, 42],
  [51, 65, 78, 70, 60, 53, 24, 14, 18, 17, 18, 39, 62, 70, 65, 50, 45],
  [60, 71, 76, 65, 30, 20, 23, 16, 29, 59, 70, 77, 67, 47, 39, 30, 31],
];
function pathX(world: number, index: number, count: number) {
  const values = pathCentres[world];
  const pos = (values.length - 1) * ((index + 0.41) / count);
  const a = Math.floor(pos);
  return values[a] + ((values[a + 1] ?? values[a]) - values[a]) * (pos - a);
}

function showStep(id: string) {
  document.getElementById(`trin-${id}`)?.scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
    block: "center",
  });
}

export function NextLesson({
  path,
  onStart,
  onDaily,
}: {
  path: Path;
  onStart: (step: SkillStep) => void;
  onDaily: () => void;
}) {
  const node = path.focus;
  const step = node?.step;
  const first = step && isFirstMatch(step);
  const chapter = step && path.chapters[step.chapter];
  const played = path.starterTurns.length > 0;
  const help = starterHelp(path.starterTurns);
  return (
    <section className="next-lesson">
      <DailyArtwork />
      <div className="next-lesson-copy">
        <span className="eyebrow">
          {chapter
            ? `CHAPTER ${chapter.id + 1} · ${first ? "Match pitch" : chapter.title}`
            : "ALL AVAILABLE CHAPTERS COMPLETE"}
        </span>
        <h1>
          {first
            ? played
              ? "Find your note"
              : "Your first note"
            : step
              ? `${step.title} ${step.tier}`
              : "Keep singing"}
        </h1>
        <p>
          {help
            ? help.message
            : first
              ? "Five tries. Match one note for 1 second to unlock the next chapter."
              : step
                ? step.description
                : "You’ve reached every chapter goal in your range. Revisit any open step."}
        </p>
        <button
          className="primary"
          onClick={() => (step ? onStart(step) : onDaily())}
        >
          <Play size={19} fill="currentColor" />
          {first
            ? played
              ? "Try five more notes"
              : "Start first lesson"
            : step
              ? "Continue your path"
              : "Plan a practice"}
        </button>
        {help && (
          <a className="starter-help" href={help.href}>
            {help.label} <ArrowRight size={16} />
          </a>
        )}
      </div>
    </section>
  );
}

export function Trail({
  path,
  history,
  range,
  onStart,
  onHistory,
}: {
  path: Path;
  history: Attempt[];
  range: VoiceRange;
  onStart: (step: SkillStep) => void;
  onHistory: (step: SkillStep) => void;
}) {
  const [selected, setSelected] = useState<SkillStep | null>(null);
  const sheet = useRef<HTMLElement>(null),
    trigger = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!selected) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
      if (event.key !== "Tab") return;
      const controls = Array.from(
        sheet.current?.querySelectorAll<HTMLElement>(
          "button:not(:disabled), a[href], summary, select:not(:disabled)",
        ) || [],
      );
      const first = controls[0],
        last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      }
      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", keydown);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", keydown);
      trigger.current?.focus({ preventScroll: true });
    };
  }, [selected]);
  const current = path.focus?.step;
  const passed = path.steps.filter((x) => x.progress.passed).length;
  const choice = path.steps.find((x) => x.step === selected);
  const progress = choice?.progress;

  return (
    <section className="trail-page page-enter" aria-label="Your learning path">
      <div className="trail-heading">
        <div>
          <h2>Your path</h2>
          {passed > 0 && (
            <p>
              {passed} of {path.steps.length} steps at bronze or better
            </p>
          )}
        </div>
        {current && (
          <button
            className="trail-current-link"
            onClick={() => showStep(current.id)}
          >
            Find my step <ArrowRight size={16} />
          </button>
        )}
      </div>
      <div className="trail-map">
        {path.chapters.map((c) => {
          const world = c.id % pathCentres.length;
          const retained = !c.open && c.nodes.some((x) => x.open);
          const complete = c.open && c.passed && c.required > 0;
          return (
            <section
              key={c.id}
              className="trail-chapter"
              data-chapter={c.id + 1}
              aria-labelledby={`chapter-${c.id}`}
            >
              <div className="story-chapter">
                <div>
                  <span className="eyebrow">
                    CHAPTER {c.id + 1}
                    {complete
                      ? " · COMPLETE"
                      : c.open
                        ? ""
                        : retained
                          ? " · PARTLY OPEN"
                          : " · LOCKED"}
                  </span>
                  <h2 id={`chapter-${c.id}`}>{c.title}</h2>
                  <p>
                    {!c.open
                      ? retained
                        ? "Previously earned steps stay open."
                        : `Reach the goal in Chapter ${c.id} to unlock.`
                      : !c.required
                        ? "These steps need a wider range. You can move on."
                        : complete
                          ? `${c.completed} ${c.completed === 1 ? "step" : "steps"} at bronze or better`
                          : c.id === 0
                            ? "Earn bronze on any one step."
                            : `Earn bronze on ${c.required === 1 ? "one core step" : `any ${c.required} core steps`}.`}
                  </p>
                </div>
                {c.open && c.required > 0 && (
                  <span
                    className={`chapter-count ${complete ? "achieved" : ""}`}
                  >
                    {complete ? (
                      <Check size={19} aria-label="Chapter complete" />
                    ) : (
                      `${c.completed}/${c.required}`
                    )}
                  </span>
                )}
              </div>
              <div className="chapter-landscape">
                <div
                  className="story-world"
                  aria-hidden="true"
                  data-art-source="imagegen"
                  style={{
                    backgroundImage: `url("${brandAsset("art/pitch-story-worlds.webp")}")`,
                    backgroundPosition: `${world * 50}% center`,
                  }}
                />
                {c.nodes.map(({ step: s, progress: p, open, fits }, i) => {
                  const isCurrent = current?.id === s.id;
                  return (
                    <div
                      className={`trail-stop ${open ? "" : "locked"} ${isCurrent ? "current" : ""}`}
                      id={`trin-${s.id}`}
                      key={s.id}
                      style={
                        {
                          "--trail-x": `${pathX(world, i, c.nodes.length)}%`,
                          "--skill-color": skillColors[s.family],
                        } as React.CSSProperties
                      }
                    >
                      {isCurrent && (
                        <span className="trail-you">
                          {passed ? "NEXT UP" : "START HERE"}
                        </span>
                      )}
                      <button
                        className={`trail-node medal-${p.medal}`}
                        aria-current={isCurrent ? "step" : undefined}
                        aria-label={`${lessonLabel(s)}, ${p.medal === "none" ? `${p.towardNext} of ${p.needed} towards bronze` : `${p.medal} medal`}${open ? "" : fits ? ", locked" : ", needs a wider range"}`}
                        onClick={(e) => {
                          trigger.current = e.currentTarget;
                          setSelected(s);
                        }}
                      >
                        <svg
                          className="node-halo"
                          viewBox="0 0 104 104"
                          aria-hidden="true"
                        >
                          {Array.from({ length: p.needed }, (_, n) => (
                            <circle
                              key={n}
                              cx="52"
                              cy="52"
                              r="47"
                              fill="none"
                              strokeWidth="5"
                              pathLength="300"
                              strokeDasharray={`${300 / p.needed - 12} ${300 - (300 / p.needed - 12)}`}
                              strokeDashoffset={(-n * 300) / p.needed}
                              transform="rotate(-87 52 52)"
                              className={p.towardNext > n ? "filled" : ""}
                            />
                          ))}
                        </svg>
                        <span className="node-face">
                          <SkillIcon
                            family={s.family}
                            exerciseId={s.exerciseId}
                            size={64}
                          />
                        </span>
                        <span className={`node-badge medal-${p.medal}`}>
                          {p.medal !== "none" ? (
                            p.medal[0].toUpperCase()
                          ) : !open ? (
                            <LockKeyhole size={12} />
                          ) : (
                            s.tier
                          )}
                        </span>
                      </button>
                      <span className="stop-caption">
                        <strong>
                          {s.title} {s.tier}
                        </strong>
                        <small>
                          {!fits
                            ? "Wider range"
                            : s.aids.piano !== "none"
                              ? c.id === 0
                                ? "With support"
                                : "Support · Extra"
                              : s.aids.selfCheck
                                ? "By ear · Extra"
                                : "Core"}
                        </small>
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      <details className="help-details">
        <summary>Medals and chapters</summary>
        <p>
          The first chapter opens the next with one bronze on any step. After
          that, collect the number of core medals shown beside each chapter.
          Extra steps are always optional.
        </p>
        <p>
          For Match pitch 1, spend one second within half a semitone of the note
          in a single turn. Older attempts can count with 50+ points, at least
          60% voice coverage and no more than 45 cents of average error.
        </p>
        <p>
          Other bronze goals rise with the level. Tap a step for its targets.
          Silver needs four turns at 90+ and gold needs five at 95+, with
          accurate pitch and at least 95% voice coverage.
        </p>
        <p>
          Your last five different sequences count, within the same lesson and
          range. If there are too few different notes, separate turns on each
          available note count. Earned medals stay earned. Daily practice counts
          here too.
        </p>
      </details>
      {history.some((a) => a.practice?.level) && (
        <details className="help-details">
          <summary>Your earlier levels</summary>
          <p>Your earlier achievements and measurements are kept.</p>
          {LEVELS.map((level) => (
            <p key={level.id}>
              {level.title}:{" "}
              {levelProgress(level, history, range).passed
                ? "passed"
                : "not passed"}
            </p>
          ))}
          <a href="#udvikling">View earlier measurements</a>
        </details>
      )}
      {selected && choice && progress && (
        <div className="step-sheet-backdrop" onClick={() => setSelected(null)}>
          <section
            ref={sheet}
            role="dialog"
            aria-modal="true"
            aria-label={lessonLabel(selected)}
            className="step-sheet"
            onClick={(e) => e.stopPropagation()}
            style={
              {
                "--skill-color": skillColors[selected.family],
              } as React.CSSProperties
            }
          >
            <button
              className="icon-button sheet-close"
              autoFocus
              aria-label="Close step"
              onClick={() => setSelected(null)}
            >
              <X size={21} />
            </button>
            <div className="step-about">
              <div className="step-heading">
                <span className="skill-emblem">
                  <SkillIcon
                    exerciseId={selected.exerciseId}
                    family={selected.family}
                    size={46}
                  />
                </span>
                <span className="eyebrow">
                  LEVEL {selected.tier} ·{" "}
                  {countsForChapter(selected) ? "CORE" : "EXTRA"}
                  {selected.aids.selfCheck && " · BY EAR"}
                </span>
                <h2>{selected.title}</h2>
              </div>
              <p>{selected.description}</p>
              {!choice.fits && (
                <p className="notice">
                  This lesson needs a wider training range. You can continue
                  within your range.
                </p>
              )}
              {selected.aids.piano !== "none" && (
                <p className="headphones-requirement">
                  <Headphones size={16} /> Headphones required
                </p>
              )}
            </div>
            <div className="step-actions">
              {choice.open ? (
                <>
                  <div className="step-stats">
                    {progress.passed && (
                      <strong>
                        <span className={`medal-text ${progress.medal}`}>
                          {progress.medal}
                        </span>{" "}
                        earned
                      </strong>
                    )}
                    {isFirstMatch(selected) && !progress.passed ? (
                      <>
                        <strong>Bronze goal</strong>
                        <p>{stepRequirement(selected, "bronze", range)}</p>
                      </>
                    ) : (
                      <LessonGoal
                        step={selected}
                        progress={progress}
                        range={range}
                      />
                    )}
                    {progress.best !== null && (
                      <small>
                        Best of your latest five · {progress.best}/100
                      </small>
                    )}
                  </div>
                  <button className="primary" onClick={() => onStart(selected)}>
                    {progress.passed ? "Practise again" : "Open lesson"}
                    <ArrowRight size={18} />
                  </button>
                </>
              ) : (
                choice.fits &&
                current && (
                  <>
                    <p className="locked-explanation">
                      <LockKeyhole size={16} />
                      Reach the bronze goal in Chapter {current.chapter + 1} to
                      keep going.
                    </p>
                    <button
                      className="secondary"
                      onClick={() => {
                        setSelected(null);
                        showStep(current.id);
                      }}
                    >
                      Find my next step <ArrowRight size={17} />
                    </button>
                  </>
                )
              )}
              <button
                className="text-button"
                onClick={() => onHistory(selected)}
              >
                Scores &amp; measurements <ArrowRight size={16} />
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
