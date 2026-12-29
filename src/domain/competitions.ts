import { disciplineOf, isBeach } from "./rules";
import type { Competition, Discipline, Match } from "./types";

/**
 * Startwerte einer neuen Datenbank. Die Kennungen sind überall gleich, damit
 * ein Import von einem anderen Gerät sie nicht doppelt anlegt.
 */
export const DEFAULT_COMPETITIONS: readonly Competition[] = (
  ["indoor", "beach"] as const
).flatMap(discipline =>
  [
    { id: "league", name: "Liga" },
    { id: "cup", name: "Pokal" },
    { id: "tournament", name: "Turnier" },
    { id: "friendly", name: "Test" }
  ].map(({ id, name }) => ({
    id: competitionId(id, discipline),
    name,
    discipline
  }))
);

/** Feste Kennung des Gegenstücks, damit alle Geräte gleich aufteilen. */
export function competitionId(id: string, discipline: Discipline): string {
  return discipline === "beach" ? `${id}-beach` : id;
}

/**
 * Teilt die gemeinsame Liste älterer Versionen auf Halle und Beach auf. Jeder
 * Wettbewerb kommt dorthin, wo Spiele ihn benutzen, unbenutzte in die Halle.
 * Bereits aufgeteilte Daten bleiben unverändert.
 */
export function splitCompetitions(
  competitions: readonly Competition[],
  matches: readonly Match[]
): { competitions: Competition[]; matches: Match[] } {
  const byId = new Map(competitions.map(c => [c.id, c]));
  const usedIndoor = new Set<string>();
  const usedBeach = new Set<string>();

  const nextMatches = matches.map(match => {
    const current = byId.get(match.competition ?? "");
    if (!current) return match;
    if (!isBeach(match)) {
      usedIndoor.add(current.id);
      return match;
    }
    if (isBeach(current)) return match;
    usedBeach.add(current.id);
    return { ...match, competition: competitionId(current.id, "beach") };
  });

  const nextCompetitions = competitions.flatMap((current): Competition[] => {
    const { id } = current;
    const result: Competition[] = [];
    const onlyBeach = usedBeach.has(id) && !usedIndoor.has(id);
    if (current.discipline || !onlyBeach) {
      result.push({ ...current, discipline: disciplineOf(current) });
    }
    const beachId = competitionId(id, "beach");
    if (usedBeach.has(id) && !byId.has(beachId)) {
      result.push({ ...current, id: beachId, discipline: "beach" });
    }
    return result;
  });
  return { competitions: nextCompetitions, matches: nextMatches };
}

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
