import { useI18n } from "vue-i18n";
import type { Match, Quality, Side, Skill } from "@/domain/types";

const QUALITY_KEYS = {
  "#": "perfect",
  "+": "good",
  "!": "ok",
  "-": "poor",
  "/": "slash",
  "=": "error"
} as const;

export function useLabels() {
  const { t } = useI18n({ useScope: "global" });

  const qualityLabel = (skill: Skill, quality: Quality) =>
    t(`quality.${skill}.${QUALITY_KEYS[quality]}`);

  function playerLabel(match: Match, side: Side, id: string | null): string {
    const player = match.teams[side].players.find(p => p.id === id);
    return player
      ? `${player.number} ${player.name}`.trim()
      : t("common.unknownPlayer");
  }

  return { t, qualityLabel, playerLabel };
}

export function qualityColor(skill: Skill, quality: Quality): string {
  // Überspielt die Annahme den Ball, ist das für den Aufschlag ein Erfolg.
  if (skill === "serve" && quality === "/") return "positive";
  if (quality === "#" || quality === "+") return "positive";
  if (quality === "=" || quality === "/") return "negative";
  return "blue-grey-6";
}

export const percentLabel = (value: number | null) =>
  value === null ? "–" : `${value} %`;

/** Aus JJJJ-MM-TT wird TT.MM.JJJJ. */
export const formatDate = (date: string) => date.split("-").reverse().join(".");
