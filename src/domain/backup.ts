import { splitCompetitions } from "./competitions";
import { RULES } from "./rules";
import type { Competition, Discipline, Match, Team } from "./types";

export const BACKUP_VERSION = 1;

export interface Backup {
  app: "tvrscouter";
  version: number;
  exportedAt: string;
  teams: Team[];
  matches: Match[];
  /** Leer bei Sicherungen älterer Versionen. */
  competitions: Competition[];
}

export type BackupContent = Pick<Backup, "teams" | "matches" | "competitions">;

export function createBackup({
  teams,
  matches,
  competitions
}: BackupContent): Backup {
  return {
    app: "tvrscouter",
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    teams,
    matches,
    competitions
  };
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null;

const isVersion = (v: unknown) => v === undefined || typeof v === "number";

const isDiscipline = (v: unknown): v is Discipline | undefined =>
  v === undefined || v === "indoor" || v === "beach";

function isTeam(v: unknown): v is Team {
  return (
    isObject(v) &&
    typeof v.id === "string" &&
    isVersion(v.updatedAt) &&
    isDiscipline(v.discipline) &&
    typeof v.name === "string" &&
    Array.isArray(v.players) &&
    v.players.every(
      p =>
        isObject(p) && typeof p.id === "string" && typeof p.number === "number"
    )
  );
}

function isCompetition(v: unknown): v is Competition {
  return (
    isObject(v) &&
    typeof v.id === "string" &&
    isVersion(v.updatedAt) &&
    isDiscipline(v.discipline) &&
    typeof v.name === "string"
  );
}

function isSideSetup(v: unknown, size: number): boolean {
  return isObject(v) && Array.isArray(v.lineup) && v.lineup.length === size;
}

function isMatch(v: unknown): v is Match {
  if (!isObject(v) || !isDiscipline(v.discipline)) return false;
  const size = RULES[v.discipline ?? "indoor"].players;
  return (
    typeof v.id === "string" &&
    isVersion(v.updatedAt) &&
    typeof v.date === "string" &&
    (v.competition === undefined ||
      v.competition === null ||
      typeof v.competition === "string") &&
    (v.bestOf === 1 || v.bestOf === 3 || v.bestOf === 5) &&
    isObject(v.teams) &&
    isTeam(v.teams.home) &&
    isTeam(v.teams.away) &&
    Array.isArray(v.sets) &&
    // Beach-Sätze haben zwei Plätze in der Aufstellung, Hallensätze sechs.
    v.sets.every(
      s =>
        isObject(s) &&
        typeof s.number === "number" &&
        isSideSetup(s.home, size) &&
        isSideSetup(s.away, size)
    ) &&
    Array.isArray(v.events) &&
    v.events.every(
      e => isObject(e) && typeof e.id === "string" && typeof e.set === "number"
    )
  );
}

/** Prüft eine Sicherungsdatei; null, wenn sie nicht lesbar ist. */
export function parseBackup(text: string): Backup | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (isObject(data)) data.competitions ??= [];
  if (
    !isObject(data) ||
    data.app !== "tvrscouter" ||
    data.version !== BACKUP_VERSION ||
    !Array.isArray(data.teams) ||
    !data.teams.every(isTeam) ||
    !Array.isArray(data.matches) ||
    !data.matches.every(isMatch) ||
    !Array.isArray(data.competitions) ||
    !data.competitions.every(isCompetition)
  ) {
    return null;
  }
  const backup = data as unknown as Backup;
  return {
    ...backup,
    ...splitCompetitions(backup.competitions, backup.matches)
  };
}
