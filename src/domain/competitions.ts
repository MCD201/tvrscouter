import type { Competition, Match } from "./types";

/**
 * Startwerte einer neuen Datenbank. Die Kennungen sind überall gleich, damit
 * ein Import von einem anderen Gerät sie nicht doppelt anlegt.
 */
export const DEFAULT_COMPETITIONS: readonly Competition[] = [
  { id: "league", name: "Liga" },
  { id: "cup", name: "Pokal" },
  { id: "tournament", name: "Turnier" },
  { id: "friendly", name: "Test" }
];

/** Steht für Spiele ohne oder mit gelöschtem Wettbewerb. */
export const NO_COMPETITION = "none";

export function competitionOf(
  match: Match,
  competitions: readonly Competition[]
): string {
  return (
    competitions.find(c => c.id === match.competition)?.id ?? NO_COMPETITION
  );
}

/** Namen müssen ausgefüllt und eindeutig sein, Großschreibung zählt nicht. */
export function validNames(competitions: readonly Competition[]): boolean {
  const names = competitions.map(c => c.name.trim().toLowerCase());
  return names.every(Boolean) && new Set(names).size === names.length;
}
