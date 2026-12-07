import { useEffect, useRef, useState } from "react";
import { Check, LockKeyhole, ArrowRight, X, Flag } from "./Icons";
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
import { LEVELS, levelProgress } from "../core/levels";
const xs = [
  50, 73, 64, 33, 26, 48, 74, 63, 29, 25, 54, 76, 66, 34, 25, 46, 74, 55,
];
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
  const height = SKILL_STEPS.length * 150;
  let path = `M ${xs[0] * 3.6} 60`;
  for (let i = 1; i < xs.length; i++)
    path += ` C ${xs[i - 1] * 3.6} ${60 + (i - 1) * 150 + 80},${xs[i] * 3.6} ${60 + i * 150 - 80},${xs[i] * 3.6} ${60 + i * 150}`;
  return (
    <section className="trail-page page-enter">
      <div className="trail-heading">
        <span className="eyebrow">DIN LÆRINGSSTI</span>
        <h1>
          Små skridt.
          <br />
          Større sikkerhed.
        </h1>
        <p>
          {passed} af {SKILL_STEPS.length} trin mestret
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
        Til dit næste skridt <ArrowRight size={16} />
      </a>
      <div className="trail-map" style={{ height }}>
        <svg
          className="trail-ribbon"
          viewBox={`0 0 360 ${height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d={path} />
          <path d={path} className="trail-center" />
        </svg>
        <span className="trail-landmark landmark-one" aria-hidden="true">
          ♪
        </span>
        <span className="trail-landmark landmark-two" aria-hidden="true">
          ♫
        </span>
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
                  top: 150 * i,
                  "--skill-color": skillColors[s.family],
                } as React.CSSProperties
              }
            >
              {isCurrent && <span className="trail-you">DU ER HER</span>}
              <button
                className="trail-node"
                aria-label={`${s.title}, niveau ${s.tier}, ${p.completed} af 3 godkendt${open ? "" : ", låst"}`}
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
                    size={54}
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
              {s.optional && <small>Med hovedtelefoner</small>}
            </div>
          );
        })}
      </div>
      <div className="trail-end">
        <Flag size={24} />
        <p>
          Færdigheden vokser med dig.
          <br />
          Træn alle trin igen, når du vil.
        </p>
      </div>
      <details className="help-details">
        <summary>Sådan kommer du videre</summary>
        <p>
          Få tre godkendte, forskellige forløb blandt dine seneste fem på et
          trin. Beståede trin forbliver beståede. Dagens træning og fri træning
          tæller også, når niveau og register er det samme. Klavertrinene kræver
          hovedtelefoner og låses op via de foregående klaverniveauer. Du kan
          begynde både med og uden klaver.
        </p>
        <p>
          På højere niveauer udvides registeret, tonerne bliver længere,
          springene større eller melodierne hurtigere. Kravene til præcision
          stiger også.
        </p>
      </details>
      {legacy && (
        <details className="help-details">
          <summary>Dine tidligere niveauer</summary>
          <p>
            Din tidligere historik er bevaret. Den nye sti har andre opgaver og
            krav og begynder derfor med nye målinger.
          </p>
          {LEVELS.map((l) => (
            <p key={l.id}>
              {l.title}:{" "}
              {levelProgress(l, history, range).passed
                ? "bestået"
                : "ikke bestået"}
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
              aria-label="Luk trin"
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
            <span className="eyebrow">NIVEAU {selected.tier}</span>
            <h2>{selected.title}</h2>
            <p>{selected.description}</p>
            <div className="step-stats">
              <strong>{progress!.completed}/3 godkendte</strong>
              <span>Bedste af de seneste fem: {progress!.best ?? "—"}</span>
            </div>
            <p className="small">
              {stepRequirement(selected)} Tre forskellige forløb blandt de
              seneste fem.
            </p>
            {unlocked ? (
              <button className="primary" onClick={() => onStart(selected)}>
                {progress!.passed ? "Træn igen" : "Start fem forløb"}
                <ArrowRight size={18} />
              </button>
            ) : (
              <p className="locked-explanation">
                <LockKeyhole size={16} />
                {selected.family === "support"
                  ? "Bestå de tidligere klaverniveauer for at åbne dette trin."
                  : "Gennemfør de tidligere trin uden klaver for at åbne dette trin."}{" "}
                Alle øvelsestyper er tilgængelige i fri træning.
              </p>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
