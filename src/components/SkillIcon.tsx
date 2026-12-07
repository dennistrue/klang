import {
  Crosshair,
  Waves,
  Zap,
  MoveUpRight,
  Music2,
  Piano,
} from "lucide-react";
import type { SkillFamily } from "../core/curriculum";
export const skillColors: Record<SkillFamily, string> = {
  match: "#8971d5",
  hold: "#4888c5",
  attack: "#dc8160",
  interval: "#29998d",
  melody: "#be729d",
  support: "#b38a38",
};
export function SkillIcon({
  family,
  size = 26,
}: {
  family: SkillFamily;
  size?: number;
}) {
  const Icon = {
    match: Crosshair,
    hold: Waves,
    attack: Zap,
    interval: MoveUpRight,
    melody: Music2,
    support: Piano,
  }[family];
  return <Icon size={size} strokeWidth={2.2} aria-hidden="true" />;
}
