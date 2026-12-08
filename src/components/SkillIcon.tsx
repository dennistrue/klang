import type { SkillFamily } from "../core/curriculum";
import { brandAsset } from "./Brand";
import { GAME_IDS } from "../core/games";
import type { GameId } from "../core/games";
export const skillColors: Record<SkillFamily | "support", string> = {
  match: "#b59be9",
  hold: "#8ab8e8",
  attack: "#eea080",
  interval: "#79cbb6",
  melody: "#dba1c4",
  support: "#e4be75",
};
// Keep target blocks distinct from the mint live-voice trace.
export const skillLaneColors: Record<SkillFamily | "support", string> = {
  match: "#8971d5",
  hold: "#4888c5",
  attack: "#dc8160",
  interval: "#29998d",
  melody: "#be729d",
  support: "#b38a38",
};
const cells: Record<SkillFamily | "support", [number, number]> = {
  match: [0, 0],
  hold: [50, 0],
  attack: [100, 0],
  interval: [0, 100],
  melody: [50, 100],
  support: [100, 100],
};
/** Six Imagegen illustrations. One shared atlas keeps offline downloads small.
 * Family art stays consistent as the live level badge changes on the path. */
export function SkillIcon({
  family,
  exerciseId,
  size = 32,
}: {
  family: SkillFamily | "support";
  exerciseId?: string;
  size?: number;
}) {
  const game = exerciseId?.replace(/^game-/, "") as GameId;
  if (GAME_IDS.includes(game)) return <GameArt game={game} size={size} />;
  const [x, y] = cells[exerciseId?.startsWith("guided-") ? "support" : family];
  return (
    <span
      aria-hidden="true"
      className="skill-glyph generated-skill"
      data-pitch-story-glyph={exerciseId || family}
      data-art-source="imagegen"
      style={{
        width: size,
        height: size,
        backgroundImage: `url("${brandAsset("art/pitch-story-skills.webp")}")`,
        backgroundSize: "300% 200%",
        backgroundPosition: `${x}% ${y}%`,
      }}
    />
  );
}
export function GameArt({ game, size = 80 }: { game: GameId; size?: number }) {
  const cell = GAME_IDS.indexOf(game);
  return (
    <span
      aria-hidden="true"
      className={`game-art art-${game}`}
      data-art-source="imagegen"
      style={{
        width: size,
        height: size,
        backgroundImage: `url("${brandAsset("art/pitch-story-games.webp")}")`,
        backgroundSize: "400% 200%",
        backgroundPosition: `${((cell % 4) * 100) / 3}% ${cell < 4 ? 0 : 100}%`,
      }}
    />
  );
}
