import type { DetailLevel, Quality, Side, Skill } from "./types";
import { opponent } from "./types";

export const SKILLS: readonly Skill[] = [
  "serve",
  "receive",
  "set",
  "attack",
  "block",
  "dig"
];

const QUALITIES: Record<Skill, readonly Quality[]> = {
  serve: ["#", "+", "!", "-", "/", "="],
  receive: ["#", "+", "!", "-", "/", "="],
  set: ["#", "+", "!", "-", "="],
  attack: ["#", "+", "!", "-", "/", "="],
  block: ["#", "+", "!", "-", "="],
  dig: ["#", "+", "!", "-", "="]
};

const SIMPLE_QUALITIES: readonly Quality[] = ["#", "!", "="];

export function skillsFor(level: DetailLevel): readonly Skill[] {
  return level === "detailed" ? SKILLS : SKILLS.filter(s => s !== "set");
}

export function qualitiesFor(
  skill: Skill,
  level: DetailLevel
): readonly Quality[] {
  return level === "simple" ? SIMPLE_QUALITIES : QUALITIES[skill];
}

/** Zonen und Schlagart gibt es nur bei Aufschlag und Angriff. */
export function hasZones(skill: Skill): boolean {
  return skill === "serve" || skill === "attack";
}

/** Wer durch diese Aktion den Ballwechsel gewinnt, null wenn er weiterläuft. */
export function rallyWinner(
  side: Side,
  skill: Skill,
  quality: Quality
): Side | null {
  if (quality === "=") return opponent(side);
  // Angriff "/" bedeutet: direkt zum Punkt geblockt.
  if (skill === "attack" && quality === "/") return opponent(side);
  if (
    quality === "#" &&
    (skill === "serve" || skill === "attack" || skill === "block")
  ) {
    return side;
  }
  return null;
}
