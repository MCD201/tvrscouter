import { splitCompetitions } from "./competitions";
import { RULES } from "./rules";
import type {
  Competition,
  Discipline,
  Match,
  Person,
  Playlist,
  Team
} from "./types";

export const BACKUP_VERSION = 1;

export interface Backup {
  app: "tvrscouter";
  version: number;
  exportedAt: string;
  teams: Team[];
  matches: Match[];
  /** Leer bei Sicherungen älterer Versionen. */
  competitions: Competition[];
  /** Leer bei Sicherungen älterer Versionen. */
  persons: Person[];
  /** Leer bei Sicherungen älterer Versionen. */
  playlists: Playlist[];
}

export type BackupContent = Pick<
  Backup,
  "teams" | "matches" | "competitions" | "persons" | "playlists"
>;

export function createBackup({
  teams,
  matches,
  competitions,
  persons,
  playlists
}: BackupContent): Backup {
  return {
    app: "tvrscouter",
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    teams,
    matches,
    competitions,
    persons,
    playlists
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

const isIdList = (v: unknown) =>
  v === undefined ||
  (Array.isArray(v) && v.every(id => typeof id === "string"));

function isPerson(v: unknown): v is Person {
  return (
    isObject(v) &&
    typeof v.id === "string" &&
    isVersion(v.updatedAt) &&
    typeof v.name === "string" &&
    isIdList(v.aliases) &&
    isIdList(v.distinct)
  );
}

function isPlaylist(v: unknown): v is Playlist {
  return (
    isObject(v) &&
    typeof v.id === "string" &&
    isVersion(v.updatedAt) &&
    (v.discipline === "indoor" || v.discipline === "beach") &&
    typeof v.name === "string" &&
    Array.isArray(v.clips) &&
    v.clips.every(
      c =>
        isObject(c) &&
        [c.id, c.matchId, c.eventId, c.note].every(
          x => typeof x === "string"
        ) &&
        Number.isFinite(c.before) &&
        Number.isFinite(c.after)
    )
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
    (v.setPoints === undefined || v.setPoints === 15 || v.setPoints === 21) &&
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
  if (isObject(data)) {
    data.competitions ??= [];
    data.persons ??= [];
    data.playlists ??= [];
  }
  if (
    !isObject(data) ||
    data.app !== "tvrscouter" ||
    data.version !== BACKUP_VERSION ||
    !Array.isArray(data.teams) ||
    !data.teams.every(isTeam) ||
    !Array.isArray(data.matches) ||
    !data.matches.every(isMatch) ||
    !Array.isArray(data.competitions) ||
    !data.competitions.every(isCompetition) ||
    !Array.isArray(data.persons) ||
    !data.persons.every(isPerson) ||
    !Array.isArray(data.playlists) ||
    !data.playlists.every(isPlaylist)
  ) {
    return null;
  }
  const backup = data as unknown as Backup;
  return {
    ...backup,
    ...splitCompetitions(backup.competitions, backup.matches)
  };
}
