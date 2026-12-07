import type { SkillFamily } from "../core/curriculum";
export const skillColors: Record<SkillFamily, string> = {
  match: "#b59be9",
  hold: "#8ab8e8",
  attack: "#eea080",
  interval: "#79cbb6",
  melody: "#dba1c4",
  support: "#e4be75",
};
// Darker stage colors preserve separation between target blocks and the live
// mint voice trace. The brighter illustration palette is for icons and halos.
export const skillLaneColors: Record<SkillFamily, string> = {
  match: "#8971d5",
  hold: "#4888c5",
  attack: "#dc8160",
  interval: "#29998d",
  melody: "#be729d",
  support: "#b38a38",
};
const familyGlyph: Record<SkillFamily, string> = {
  match: "match",
  hold: "hold",
  attack: "attack",
  interval: "small",
  melody: "melody",
  support: "guided-hold",
};
const paper = "var(--glyph-paper, #f3efe9)";
function Note({
  x,
  y,
  r = 9,
  light = false,
}: {
  x: number;
  y: number;
  r?: number;
  light?: boolean;
}) {
  return (
    <ellipse
      cx={x}
      cy={y}
      rx={r * 1.16}
      ry={r * 0.84}
      transform={`rotate(-24 ${x} ${y})`}
      fill={light ? paper : "currentColor"}
    />
  );
}
function Piano({ count }: { count: number }) {
  const xs =
    count === 1
      ? [32]
      : count === 2
        ? [21, 43]
        : count === 3
          ? [16, 32, 48]
          : [10, 21, 32, 43, 54];
  return (
    <>
      <path
        d="M10 27h44c3 0 5 3 5 6v16c0 5-3 8-8 8H13c-5 0-8-3-8-8V33c0-3 2-6 5-6Z"
        fill="currentColor"
      />
      <path
        d="M15 29v23m11-23v23m12-23v23m11-23v23"
        stroke="#272739"
        strokeWidth="2.5"
      />
      <path
        d="M16 28v13m11-13v13m22-13v13"
        stroke="#272739"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M11 51h42"
        stroke={paper}
        strokeOpacity=".42"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {xs.map((x, i) => (
        <Note
          key={x}
          x={x}
          y={count === 1 ? 14 : 18 - (i % 3) * 5}
          r={count > 3 ? 3.5 : 5}
          light
        />
      ))}
    </>
  );
}
function Drawing({ glyph }: { glyph: string }) {
  if (glyph.startsWith("guided"))
    return (
      <Piano
        count={
          (
            {
              "guided-hold": 1,
              "guided-small": 2,
              "guided-three": 3,
              "guided-melody": 5,
            } as Record<string, number>
          )[glyph] || 1
        }
      />
    );
  switch (glyph) {
    case "follow":
      return (
        <>
          <path
            d="M9 38c10-25 16-25 25-3s16 22 22-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M9 51c10-25 16-25 25-3s16 22 22-4"
            fill="none"
            stroke={paper}
            strokeWidth="3"
            strokeLinecap="round"
          />
          <Note x={49} y={15} r={7} light />
        </>
      );
    case "match":
      return (
        <>
          <path
            d="M8 23h47M8 43h47"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            opacity=".3"
          />
          <ellipse
            cx="37"
            cy="30"
            rx="18"
            ry="14"
            transform="rotate(-24 37 30)"
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
          />
          <Note x={29} y={35} r={13} light />
          <ellipse
            cx="29"
            cy="35"
            rx="4.5"
            ry="3.5"
            transform="rotate(-24 29 35)"
            fill="#50416f"
          />
        </>
      );
    case "hold":
      return (
        <>
          <path d="M10 25h42c4 0 7 3 7 7s-3 7-7 7H10Z" fill="currentColor" />
          <path
            d="M22 17h27M22 47h27"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            opacity=".4"
          />
          <Note x={18} y={32} r={10} light />
          <path
            d="M28 32h20"
            stroke="#3d5974"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </>
      );
    case "attack":
      return (
        <>
          <path
            d="M8 50c15 0 9-30 27-30h14"
            stroke="currentColor"
            strokeWidth="9"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M49 10v35"
            stroke={paper}
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity=".65"
          />
          <Note x={45} y={22} r={11} light />
          <path
            d="m29 7 2 5M15 17l5 3"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </>
      );
    case "small":
    case "large": {
      const big = glyph === "large",
        top = big ? 15 : 24;
      return (
        <>
          <path
            d={`M15 46C15 ${big ? 9 : 27} 48 ${big ? 48 : 46} 48 ${top}`}
            stroke="currentColor"
            strokeWidth="5"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d={`M14 46h13M35 ${top}h14`}
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            opacity=".45"
          />
          <Note x={15} y={46} r={9} />
          <Note x={48} y={top} r={10} light />
          {big && (
            <path
              d="M9 28h7m-3-3v6"
              stroke={paper}
              strokeWidth="2"
              strokeLinecap="round"
              opacity=".7"
            />
          )}
        </>
      );
    }
    case "three":
      return (
        <>
          <path
            d="M11 43C19 43 20 19 32 19S45 40 53 40"
            stroke="currentColor"
            strokeWidth="5"
            fill="none"
            strokeLinecap="round"
          />
          <Note x={11} y={43} r={7} />
          <Note x={32} y={19} r={8} light />
          <Note x={53} y={40} r={7} />
        </>
      );
    default:
      return (
        <>
          <path
            d="M7 44C13 44 14 27 20 27S26 37 32 37 38 17 44 17 51 24 57 24"
            stroke="currentColor"
            strokeWidth="5"
            fill="none"
            strokeLinecap="round"
          />
          <Note x={7} y={44} r={4.5} />
          <Note x={20} y={27} r={5} light />
          <Note x={32} y={37} r={4.5} />
          <Note x={44} y={17} r={5} light />
          <Note x={57} y={24} r={4.5} />
        </>
      );
  }
}
/** Original exercise illustrations, optically balanced on a 64-unit canvas.
 * Variant drawings preserve each exercise's identity at every difficulty. */
export function SkillIcon({
  family,
  exerciseId,
  size = 32,
}: {
  family: SkillFamily;
  exerciseId?: string;
  size?: number;
}) {
  const glyph = exerciseId || familyGlyph[family];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
      className="skill-glyph"
      data-sonra-glyph={glyph}
      style={{ color: skillColors[family] }}
    >
      <Drawing glyph={glyph} />
    </svg>
  );
}
