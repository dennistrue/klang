export const BRAND_NAME = "Sonra";
export function BrandMark({
  size = 36,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={`sonra-mark ${className}`}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M48 6H28C16 6 8 13 8 24C8 34 16 40 28 40H36L43 29H28C22 29 19 27 19 23C19 19 22 17 28 17H42Z"
        fill="currentColor"
      />
      <path
        d="M16 58H36C48 58 56 51 56 40C56 30 48 24 36 24H29L22 35H36C42 35 45 37 45 41C45 45 42 47 36 47H22Z"
        fill="var(--brand-paper, #f3efe9)"
      />
    </svg>
  );
}
export function Brand() {
  return (
    <a className="brand" href="#traening" aria-label={`${BRAND_NAME} – i dag`}>
      <BrandMark />
      <svg
        className="sonra-wordmark"
        width="123"
        height="34"
        viewBox="0 0 170 46"
        aria-hidden="true"
        focusable="false"
        fill="none"
        stroke="currentColor"
        strokeWidth="6.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M25 17c-4-4-17-5-18 2-1 8 20 3 20 13 0 8-14 10-21 4" />
        <ellipse cx="49" cy="26" rx="11.5" ry="13" />
        <path d="M75 39V14m0 13c0-18 23-19 23-3v15M113 39V14m0 12c0-9 6-15 14-12" />
        <ellipse cx="147" cy="26" rx="11" ry="13" />
        <path d="M158 14v25" />
      </svg>
    </a>
  );
}
/** Reference and voice approach the same note: the brand's two ribbons. */
export function DailyArtwork() {
  return (
    <svg
      className="daily-art"
      viewBox="0 0 420 140"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M0 37h420M0 70h420M0 103h420"
        stroke="#e8dfff"
        strokeOpacity=".08"
      />
      <path
        d="M-15 111C39 111 33 47 85 47S139 96 186 96 236 35 285 35 323 70 359 70"
        stroke="#b79ce9"
        strokeWidth="16"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M-12 129C46 129 39 69 84 69S135 118 186 118 247 57 285 57 326 70 359 70"
        stroke="#a5d6c6"
        strokeWidth="6"
        strokeLinecap="round"
        fill="none"
      />
      <ellipse
        cx="85"
        cy="47"
        rx="11"
        ry="9"
        fill="#e2d6f7"
        transform="rotate(-20 85 47)"
      />
      <ellipse
        cx="186"
        cy="96"
        rx="11"
        ry="9"
        fill="#e2d6f7"
        transform="rotate(-20 186 96)"
      />
      <ellipse
        cx="285"
        cy="35"
        rx="11"
        ry="9"
        fill="#e2d6f7"
        transform="rotate(-20 285 35)"
      />
      <circle
        cx="359"
        cy="70"
        r="32"
        stroke="#e8dfff"
        strokeOpacity=".18"
        fill="#302b46"
      />
      <ellipse
        cx="359"
        cy="70"
        rx="18"
        ry="14"
        transform="rotate(-22 359 70)"
        fill="#f3efe9"
      />
      <ellipse
        cx="359"
        cy="70"
        rx="6"
        ry="4.5"
        transform="rotate(-22 359 70)"
        fill="#51426c"
      />
    </svg>
  );
}
