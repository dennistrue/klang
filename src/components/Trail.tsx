import { LEVELS, levelProgress } from "../core/levels";
import { useEffect, useRef, useState } from "react";
import { LockKeyhole, ArrowRight, X } from "./Icons";
import {
  SKILL_STEPS,
  CHAPTERS,
  currentStep,
  skillProgress,
  stepUnlocked,
  stepFitsRange,
  stepRequirement,
  chapterProgress,
  chapterUnlocked,
  lessonLabel,
} from "../core/curriculum";
import type { SkillStep } from "../core/curriculum";
import type { Attempt } from "../core/storage";
import type { VoiceRange } from "../core/exercises";
import { SkillIcon, skillColors } from "./SkillIcon";
import { brandAsset } from "./Brand";
const xs = [
  46, 78, 64, 33, 20, 50, 66, 62, 18, 19, 63, 59, 71, 34, 22, 38, 78, 49, 24,
  62, 46,
];
const stopY = (i: number) => 120 + i * 180 + Math.floor(i / 7) * 125;
export function Trail({
  history,
  range,
  onStart,
  onHistory,
}: {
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
  const current = currentStep(history, range);
  const passed = SKILL_STEPS.filter(
    (s) => skillProgress(s, history, range).passed,
  ).length;
  const progress = selected ? skillProgress(selected, history, range) : null;
  const unlocked = selected && stepUnlocked(selected, history, range);
  return (
    <section className="trail-page page-enter" aria-label="Your learning path">
      <div className="trail-heading">
        <h2>Your path</h2>
        <p>
          {passed} of {SKILL_STEPS.length} steps at bronze or better
        </p>
      </div>
      <a
        className="trail-current-link"
        href={`#trin-${current.id}`}
        onClick={(e) => {
          e.preventDefault();
          document.getElementById(`trin-${current.id}`)?.scrollIntoView({
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "instant"
              : "smooth",
            block: "center",
          });
        }}
      >
        Go to your next step <ArrowRight size={16} />
      </a>
      <div
        className="trail-map"
        style={{ height: stopY(SKILL_STEPS.length - 1) + 175 }}
      >
        {CHAPTERS.map((c) => (
          <div
            key={c.id}
            className="story-world"
            aria-hidden="true"
            data-art-source="imagegen"
            style={{
              top: stopY(c.id * 7) - 5,
              height: 1260,
              backgroundImage: `url("${brandAsset("art/pitch-story-worlds.webp")}")`,
              backgroundPosition: `${(c.id % 3) * 50}% center`,
            }}
          />
        ))}
        {CHAPTERS.map((c) => {
          const p = chapterProgress(c.id, history, range),
            open = chapterUnlocked(c.id, history, range),
            retained =
              !open &&
              SKILL_STEPS.some(
                (s) => s.chapter === c.id && stepUnlocked(s, history, range),
              );
          return (
            <div
              key={c.id}
              className="story-chapter"
              style={{ top: stopY(c.id * 7) - 120 }}
            >
              <div>
                <span className="eyebrow">
                  CHAPTER {c.id + 1}
                  {open ? "" : retained ? " · PARTLY OPEN" : " · LOCKED"}
                </span>
                <h2>{c.title}</h2>
                <p>
                  {open
                    ? `${p.completed}/${p.required} required bronze medals`
                    : retained
                      ? "Your earlier lessons stay open. Earn the previous chapter’s bronze medals to open the rest."
                      : "Earn bronze on the previous chapter’s required steps."}
                </p>
              </div>
            </div>
          );
        })}
        {SKILL_STEPS.map((s, i) => {
          const p = skillProgress(s, history, range),
            open = stepUnlocked(s, history, range),
            isCurrent = s.id === current.id;
          return (
            <div
              className={`trail-stop ${open ? "" : "locked"} ${isCurrent ? "current" : ""}`}
              id={`trin-${s.id}`}
              key={s.id}
              style={
                {
                  left: `${xs[i % xs.length]}%`,
                  top: stopY(i),
                  "--skill-color": skillColors[s.family],
                } as React.CSSProperties
              }
            >
              {isCurrent && <span className="trail-you">YOU ARE HERE</span>}
              <button
                className={`trail-node medal-${p.medal}`}
                aria-label={`${lessonLabel(s)}, ${p.medal === "none" ? `${p.towardNext} of ${p.needed} towards bronze` : `${p.medal} medal`}${open ? "" : ", locked"}`}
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
              <strong>
                {s.title} {s.tier}
              </strong>
              <small>
                {s.aids.piano !== "none"
                  ? "Support · Optional"
                  : s.aids.selfCheck
                    ? "By ear · Optional"
                    : s.format
                      ? "New game · Required"
                      : "Required"}
              </small>
            </div>
          );
        })}
      </div>
      <div className="trail-end">
        <p>
          Your skills grow with you.
          <br />
          Revisit any open step whenever you like.
        </p>
      </div>
      <details className="help-details">
        <summary>Medals and chapters</summary>
        <p>
          Bronze: 3 of your latest 5 different sequences at 80+. Silver: 4 at
          90+. Gold: all 5 at 95+. Each attempt also needs enough measured voice
          and the accuracy required by that level.
        </p>
        <p>
          Bronze on each required step that fits your training range opens the
          next chapter. Wider lessons wait. Supported and By-ear steps are
          optional. Earned medals stay earned. Automatic practice and lessons
          started here count equally.
        </p>
        <p>
          Results are compared within the same lesson, aids and vocal range.
          Your earlier measurements are kept; equivalent results retain bronze.
          Silver and gold use the current lesson protocol.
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
      {selected && (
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
            <span className="skill-emblem">
              <SkillIcon
                exerciseId={selected.exerciseId}
                family={selected.family}
                size={42}
              />
            </span>
            <span className="eyebrow">
              LEVEL {selected.tier} ·{" "}
              {selected.optional ? "OPTIONAL" : "REQUIRED"}
            </span>
            <h2>{selected.title}</h2>
            <p>{selected.description}</p>
            {!stepFitsRange(selected, range) && (
              <p className="notice">
                This lesson needs a wider training range. Keep singing
                comfortably in your available steps; there is no need to extend
                your range to continue.
              </p>
            )}
            {selected.aids.piano !== "none" && (
              <p className="headphones-requirement">Headphones required</p>
            )}
            {selected.aids.selfCheck && (
              <p className="aid-description">
                By ear · Pitch feedback appears after singing.
              </p>
            )}
            <div className="step-stats">
              <strong className={`medal-text ${progress!.medal}`}>
                {progress!.medal === "none"
                  ? "Your first bronze"
                  : `${progress!.medal} earned`}
              </strong>
              <span>Best of your latest five: {progress!.best ?? "—"}</span>
            </div>
            {progress!.medal !== "gold" && (
              <p className="small">
                {progress!.towardNext}/{progress!.needed} towards{" "}
                {progress!.nextMedal}.{" "}
                {stepRequirement(selected, progress!.nextMedal)}
              </p>
            )}
            {progress!.medal === "gold" && (
              <p className="small">
                Gold earned. Come back to keep this skill fresh.
              </p>
            )}
            {unlocked ? (
              <button className="primary" onClick={() => onStart(selected)}>
                {progress!.passed ? "Practise again" : "Start five sequences"}
                <ArrowRight size={18} />
              </button>
            ) : (
              <p className="locked-explanation">
                <LockKeyhole size={16} />
                Earn bronze on all required steps in the previous chapters to
                open this chapter.
              </p>
            )}
            <button className="text-button" onClick={() => onHistory(selected)}>
              Scores &amp; measurements <ArrowRight size={16} />
            </button>
          </section>
        </div>
      )}
    </section>
  );
}
