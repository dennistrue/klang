import { useEffect, useRef, useState } from "react";
import { Check, LockKeyhole, ArrowRight, X } from "./Icons";
import {
  SKILL_STEPS,
  currentStep,
  skillProgress,
  stepUnlocked,
  stepRequirement,
} from "../core/curriculum";
import type { SkillStep } from "../core/curriculum";
import type { Attempt } from "../core/storage";
import type { VoiceRange } from "../core/exercises";
import { SkillIcon, skillColors } from "./SkillIcon";
import { brandAsset } from "./Brand";
import { LEVELS, levelProgress } from "../core/levels";
const xs = [
  46, 78, 64, 33, 20, 50, 66, 62, 18, 19, 63, 59, 71, 34, 22, 38, 78, 49,
];
const chapters = [
  { start: 0, title: "First notes", subtitle: "Get to know your voice." },
  {
    start: 6,
    title: "Notes in motion",
    subtitle: "Find your way from note to note.",
  },
  {
    start: 12,
    title: "Your own melody",
    subtitle: "More confidence. Bigger leaps.",
  },
];
const stopY = (i: number) => 120 + i * 180 + Math.floor(i / 6) * 125;
export function Trail({
  history,
  range,
  headphones = false,
  onStart,
}: {
  history: Attempt[];
  range: VoiceRange;
  headphones?: boolean;
  onStart: (step: SkillStep) => void;
}) {
  const [selected, setSelected] = useState<SkillStep | null>(null);
  const sheet = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!selected) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
      if (event.key !== "Tab") return;
      const buttons = Array.from(
        sheet.current?.querySelectorAll<HTMLButtonElement>(
          "button:not(:disabled)",
        ) || [],
      );
      const first = buttons[0],
        last = buttons.at(-1);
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
    };
  }, [selected]);
  const current = currentStep(history, range, headphones),
    passed = SKILL_STEPS.filter(
      (s) => skillProgress(s, history, range).passed,
    ).length;
  const progress = selected ? skillProgress(selected, history, range) : null;
  const unlocked = selected && stepUnlocked(selected, history, range);
  const legacy = history.some((a) => a.practice?.level);
  const height = stopY(SKILL_STEPS.length - 1) + 175;
  return (
    <section className="trail-page page-enter">
      <div className="trail-heading">
        <span className="eyebrow">YOUR LEARNING PATH</span>
        <h1>Your pitch story.</h1>
        <p>
          {passed} of {SKILL_STEPS.length} steps mastered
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
      <div className="trail-map" style={{ height }}>
        {chapters.map((chapter, i) => (
          <div
            key={chapter.start}
            className="story-world"
            aria-hidden="true"
            data-art-source="imagegen"
            style={{
              top: stopY(chapter.start) - 5,
              height: 1080,
              backgroundImage: `url("${brandAsset("art/pitch-story-worlds.webp")}")`,
              backgroundPosition: `${i * 50}% center`,
            }}
          />
        ))}
        {chapters.map((chapter, i) => (
          <div
            key={chapter.start}
            className="story-chapter"
            style={{ top: stopY(chapter.start) - 120 }}
          >
            <div>
              <span className="eyebrow">CHAPTER {i + 1}</span>
              <h2>{chapter.title}</h2>
              <p>{chapter.subtitle}</p>
            </div>
          </div>
        ))}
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
                  left: `${xs[i]}%`,
                  top: stopY(i),
                  "--skill-color": skillColors[s.family],
                } as React.CSSProperties
              }
            >
              {isCurrent && <span className="trail-you">YOU ARE HERE</span>}
              <button
                className="trail-node"
                aria-label={`${s.title}, level ${s.tier}, ${p.completed} of 3 passed${open ? "" : ", locked"}`}
                onClick={() => setSelected(s)}
              >
                <svg
                  className="node-halo"
                  viewBox="0 0 104 104"
                  aria-hidden="true"
                >
                  {[0, 1, 2].map((n) => (
                    <circle
                      key={n}
                      cx="52"
                      cy="52"
                      r="47"
                      fill="none"
                      strokeWidth="5"
                      pathLength="300"
                      strokeDasharray="86 214"
                      strokeDashoffset={-n * 100}
                      transform="rotate(-87 52 52)"
                      className={p.completed > n ? "filled" : ""}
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
                <span className="node-badge">
                  {p.passed ? (
                    <Check size={13} />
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
              {s.optional && <small>With headphones</small>}
            </div>
          );
        })}
      </div>
      <div className="trail-end">
        <p>
          Your skills grow with you.
          <br />
          Revisit any step whenever you like.
        </p>
      </div>
      <details className="help-details">
        <summary>How to move forward</summary>
        <p>
          Pass three different sequences among your latest five attempts at a
          step. Completed steps stay complete. Daily and free practice count too
          when the level and range match. Piano steps require headphones and
          unlock through earlier piano levels. You can start with or without
          piano.
        </p>
        <p>
          Higher levels expand the range, lengthen notes, increase leaps or
          speed up melodies. Accuracy requirements rise too.
        </p>
      </details>
      {legacy && (
        <details className="help-details">
          <summary>Your earlier levels</summary>
          <p>
            Your previous history is kept. The new path has different tasks and
            requirements, so it starts with new measurements.
          </p>
          {LEVELS.map((l) => (
            <p key={l.id}>
              {l.title}:{" "}
              {levelProgress(l, history, range).passed
                ? "passed"
                : "not passed"}
            </p>
          ))}
        </details>
      )}
      {selected && (
        <div className="step-sheet-backdrop" onClick={() => setSelected(null)}>
          <section
            ref={sheet}
            role="dialog"
            aria-modal="true"
            aria-label={`${selected.title} niveau ${selected.tier}`}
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
                size={34}
              />
            </span>
            <span className="eyebrow">LEVEL {selected.tier}</span>
            <h2>{selected.title}</h2>
            <p>{selected.description}</p>
            <div className="step-stats">
              <strong>{progress!.completed}/3 passed</strong>
              <span>Best of your latest five: {progress!.best ?? "—"}</span>
            </div>
            <p className="small">
              {stepRequirement(selected)} Three different sequences among the
              latest five.
            </p>
            {unlocked ? (
              <button className="primary" onClick={() => onStart(selected)}>
                {progress!.passed ? "Practise again" : "Start five sequences"}
                <ArrowRight size={18} />
              </button>
            ) : (
              <p className="locked-explanation">
                <LockKeyhole size={16} />
                {selected.family === "support"
                  ? "Pass the earlier piano levels to unlock this step."
                  : "Complete the earlier steps without piano to unlock this step."}{" "}
                Every exercise type is available in free practice.
              </p>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
