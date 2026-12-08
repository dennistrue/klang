export const BRAND_NAME = "Pitch Story";
export const brandAsset = (path: string) =>
  `${import.meta.env.BASE_URL}${path}`;
export function BrandMark({
  size = 40,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <img
      src={brandAsset("pitch-story-mark.svg")}
      width={size}
      height={size}
      className={`pitch-story-mark ${className}`}
      alt=""
      aria-hidden="true"
    />
  );
}
export function Brand() {
  return (
    <a className="brand" href="#traening" aria-label={`${BRAND_NAME} – today`}>
      <BrandMark />
      <span className="pitch-story-wordmark" aria-hidden="true">
        Pitch Story
        <svg viewBox="0 0 180 12" focusable="false">
          <path
            d="M3 9C54-7 116 18 174 3"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      </span>
    </a>
  );
}
/** Imagegen's singing-journey concept, exported as an offline-cached web asset. */
export function DailyArtwork() {
  return (
    <img
      className="daily-art story-illustration"
      src={brandAsset("art/pitch-story-journey.webp")}
      width="2172"
      height="724"
      alt=""
      aria-hidden="true"
      fetchPriority="high"
    />
  );
}
