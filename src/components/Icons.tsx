import type { ReactNode, SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };
/** Original Pitch Story control symbols, drawn on a 28-unit grid. */
function symbol(name: string, drawing: ReactNode) {
  function Icon({
    size = 24,
    strokeWidth = 1.9,
    "aria-label": label,
    ...props
  }: IconProps) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 28 28"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        focusable="false"
        aria-hidden={label ? undefined : true}
        role={label ? "img" : undefined}
        aria-label={label}
        data-pitch-story-icon={name}
        {...props}
      >
        {drawing}
      </svg>
    );
  }
  Icon.displayName = `PitchStory${name}`;
  return Icon;
}
export const ArrowRight = symbol("forward", <path d="M5 14h17m-6-6 6 6-6 6" />);
export const ArrowLeft = symbol("back", <path d="M23 14H6m6-6-6 6 6 6" />);
export const ArrowUp = symbol("higher", <path d="M14 23V6m-6 6 6-6 6 6" />);
export const ArrowDown = symbol("lower", <path d="M14 5v17m-6-6 6 6 6-6" />);
export const ArrowUpRight = symbol(
  "rising",
  <path d="m6 22 16-16M10 6h12v12" />,
);
export const ArrowDownRight = symbol(
  "falling",
  <path d="m6 6 16 16M10 22h12V10" />,
);
export const ChevronRight = symbol("next", <path d="m11 7 7 7-7 7" />);
export const PyramidSteps = symbol(
  "pyramids",
  <>
    <path d="M2 21h3.5M7 16h3.5M12 11h4m1.5 5H21m1.5 5H26" strokeWidth="3.1" />
    <path
      d="m15 1 .8 2.4L18 4.5l-2.2 1L15 8l-1-2.5-2.1-1L14 3.4Z"
      stroke="none"
      fill="currentColor"
    />
  </>,
);
export const ChevronDown = symbol("expand", <path d="m7 11 7 7 7-7" />);
export const X = symbol("close", <path d="m8 8 12 12M20 8 8 20" />);
export const Check = symbol(
  "complete",
  <path d="m5 14 6 6L23 7" strokeWidth="2.7" />,
);
export const Play = symbol(
  "play",
  <path
    d="M9 5.5c0-1 1-1.6 1.9-1l12 8.3c.9.6.9 1.8 0 2.4l-12 8.3c-.9.6-1.9 0-1.9-1Z"
    fill="currentColor"
    stroke="none"
  />,
);
export const Pause = symbol(
  "pause",
  <>
    <rect
      x="7"
      y="5"
      width="5"
      height="18"
      rx="2"
      fill="currentColor"
      stroke="none"
    />
    <rect
      x="16"
      y="5"
      width="5"
      height="18"
      rx="2"
      fill="currentColor"
      stroke="none"
    />
  </>,
);
export const Square = symbol(
  "stop",
  <rect
    x="6"
    y="6"
    width="16"
    height="16"
    rx="5"
    fill="currentColor"
    stroke="none"
  />,
);
export const Headphones = symbol(
  "headphones",
  <>
    <path d="M5 16v-3a9 9 0 0 1 18 0v3" />
    <path
      d="M5 14h2a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H5c-2 0-3-2-3-4s1-5 3-5Zm18 0h-2a2 2 0 0 0-2 2v5a2 2 0 0 0 2 2h2c2 0 3-2 3-4s-1-5-3-5Z"
      fill="currentColor"
      stroke="none"
    />
  </>,
);
export const Volume2 = symbol(
  "sound",
  <>
    <path d="m4 11 5-1 7-6v20l-7-6-5-1Z" fill="currentColor" stroke="none" />
    <path d="M20 10c2 2 2 6 0 8m3-12c5 4 5 12 0 16" />
  </>,
);
export const Mic = symbol(
  "voice",
  <>
    <rect
      x="10"
      y="3"
      width="8"
      height="15"
      rx="4"
      fill="currentColor"
      stroke="none"
    />
    <path d="M6 13v1a8 8 0 0 0 16 0v-1M14 22v3m-4 0h8" />
  </>,
);
export const RotateCcw = symbol(
  "again",
  <path d="M6 9a9 9 0 1 1-1 9M6 3v7h7" />,
);
export const RefreshCw = symbol(
  "update",
  <path d="M6 9a9 9 0 0 1 16-1l2 3m0-7v7h-7M22 19a9 9 0 0 1-16 1l-2-3m0 7v-7h7" />,
);
export const Clock3 = symbol(
  "time",
  <>
    <circle cx="14" cy="14" r="10" />
    <path d="M14 7v7l5 3" />
  </>,
);
export const CircleHelp = symbol(
  "help",
  <>
    <circle cx="14" cy="14" r="10" />
    <path d="M11 10c0-4 7-4 7 0 0 3-4 3-4 6" />
    <circle cx="14" cy="20" r="1" fill="currentColor" stroke="none" />
  </>,
);
export const LockKeyhole = symbol(
  "locked",
  <>
    <path d="M9 12V8a5 5 0 0 1 10 0v4" />
    <rect
      x="5"
      y="11"
      width="18"
      height="14"
      rx="5"
      fill="currentColor"
      stroke="none"
    />
    <path d="M14 16v4" stroke="var(--canvas, #181c2a)" strokeWidth="3" />
  </>,
);
export const Flag = symbol(
  "milestone",
  <>
    <path d="M6 25V5m0 0c7-5 10 4 17 0v12c-7 4-10-5-17 0" />
    <circle cx="6" cy="3" r="1" fill="currentColor" stroke="none" />
  </>,
);
export const Download = symbol(
  "save",
  <path d="M14 3v15m-5-5 5 5 5-5M4 20v2c0 2 2 3 4 3h12c2 0 4-1 4-3v-2" />,
);
export const Smartphone = symbol(
  "phone",
  <>
    <rect x="7" y="2" width="14" height="24" rx="4" />
    <path d="M12 22h4M11 3h6" />
  </>,
);
export const Trash2 = symbol(
  "delete",
  <path d="m7 10 1 12c0 2 2 3 4 3h4c2 0 4-1 4-3l1-12M4 7h20M10 7V4h8v3m-6 6v7m4-7v7" />,
);
export const ShieldCheck = symbol(
  "private",
  <>
    <path d="M14 3 4 7v6c0 6 4 10 10 13 6-3 10-7 10-13V7Z" />
    <path d="m9 14 3 3 7-7" />
  </>,
);
export const SlidersHorizontal = symbol(
  "settings",
  <>
    <path d="M4 8h20M4 20h20" opacity=".55" />
    <rect
      x="8"
      y="4"
      width="5"
      height="8"
      rx="2.5"
      fill="currentColor"
      stroke="none"
    />
    <rect
      x="17"
      y="16"
      width="5"
      height="8"
      rx="2.5"
      fill="currentColor"
      stroke="none"
    />
  </>,
);
export const Sun = symbol(
  "today",
  <>
    <path d="M14 3v2M5 6l2 2m16-2-2 2M2 14h3m18 0h3" />
    <path
      d="M6 20v-4a8 8 0 0 1 16 0v4Z"
      fill="currentColor"
      stroke="none"
      opacity=".28"
    />
    <path d="M5 20h18M8 24h12m-9-9 2 2 5-5" />
  </>,
);
export const Route = symbol(
  "path",
  <>
    <path d="M7 23h10a5 5 0 0 0 0-10h-6a5 5 0 0 1 0-10h8" />
    <ellipse cx="7" cy="23" rx="3.5" ry="3" fill="currentColor" stroke="none" />
    <path d="m22 2 3 3-3 3-3-3Z" fill="currentColor" stroke="none" />
  </>,
);
export const Music2 = symbol(
  "practice",
  <>
    <rect
      x="3"
      y="5"
      width="6"
      height="19"
      rx="3"
      fill="currentColor"
      stroke="none"
      opacity=".45"
    />
    <rect
      x="11"
      y="8"
      width="6"
      height="16"
      rx="3"
      fill="currentColor"
      stroke="none"
      opacity=".7"
    />
    <path d="M20 8V3h5v5" />
    <ellipse cx="22" cy="20" rx="3" ry="4" fill="currentColor" stroke="none" />
    <path d="M25 20V3" />
  </>,
);
export const ChartNoAxesCombined = symbol(
  "progress",
  <>
    <path d="M5 23V6m0 17h19" opacity=".45" />
    <path d="m7 19 6-7 5 3 7-9" />
    <circle cx="13" cy="12" r="2.4" fill="currentColor" stroke="none" />
    <circle cx="25" cy="6" r="2.4" fill="currentColor" stroke="none" />
  </>,
);

export const Songbook = symbol(
  "songbook",
  <>
    <path d="M10 19.5V6.8L23 4v12.7M10 10.1 23 7.3" />
    <ellipse
      cx="6.9"
      cy="19.9"
      rx="3.5"
      ry="2.7"
      transform="rotate(-18 6.9 19.9)"
      fill="currentColor"
    />
    <ellipse
      cx="19.9"
      cy="17.1"
      rx="3.5"
      ry="2.7"
      transform="rotate(-18 19.9 17.1)"
      fill="currentColor"
    />
  </>,
);
export const RepeatMix = symbol(
  "loop",
  <path d="M4 13v-2a5 5 0 0 1 5-5h14m-4-4 4 4-4 4M24 15v2a5 5 0 0 1-5 5H5m4 4-4-4 4-4" />,
);
export const RepeatLine = symbol(
  "copy-line",
  <>
    <rect x="9" y="9" width="15" height="15" rx="3" />
    <path d="M4 18V7a3 3 0 0 1 3-3h11M13 16.5h7m-3.5-3.5v7" />
  </>,
);
