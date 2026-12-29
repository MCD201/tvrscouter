import { COMPETITIONS } from "./types";
import type { Match, Team } from "./types";

export const BACKUP_VERSION = 1;

export interface Backup {
  app: "tvrscouter";
  version: number;
  exportedAt: string;
  teams: Team[];
  matches: Match[];
}

export function createBackup(teams: Team[], matches: Match[]): Backup {
  return {
    app: "tvrscouter",
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    teams,
    matches
  };
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null;

const isVersion = (v: unknown) => v === undefined || typeof v === "number";

function isTeam(v: unknown): v is Team {
  return (
    isObject(v) &&
    typeof v.id === "string" &&
    isVersion(v.updatedAt) &&
    typeof v.name === "string" &&
    Array.isArray(v.players) &&
    v.players.every(
      p =>
        isObject(p) && typeof p.id === "string" && typeof p.number === "number"
    )
  );
}

function isSideSetup(v: unknown): boolean {
  return isObject(v) && Array.isArray(v.lineup) && v.lineup.length === 6;
}

function isMatch(v: unknown): v is Match {
  return (
    isObject(v) &&
    typeof v.id === "string" &&
    isVersion(v.updatedAt) &&
    typeof v.date === "string" &&
    (v.competition === undefined ||
      v.competition === null ||
      COMPETITIONS.some(c => c === v.competition)) &&
    (v.bestOf === 3 || v.bestOf === 5) &&
    isObject(v.teams) &&
    isTeam(v.teams.home) &&
    isTeam(v.teams.away) &&
    Array.isArray(v.sets) &&
    v.sets.every(
      s =>
        isObject(s) &&
        typeof s.number === "number" &&
        isSideSetup(s.home) &&
        isSideSetup(s.away)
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
  if (
    !isObject(data) ||
    data.app !== "tvrscouter" ||
    data.version !== BACKUP_VERSION ||
    !Array.isArray(data.teams) ||
    !data.teams.every(isTeam) ||
    !Array.isArray(data.matches) ||
    !data.matches.every(isMatch)
  ) {
    return null;
  }
  return data as unknown as Backup;
}
