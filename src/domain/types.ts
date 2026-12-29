export type Side = "home" | "away";
export type DetailLevel = "simple" | "medium" | "detailed";
export const COMPETITIONS = [
  "league",
  "cup",
  "tournament",
  "friendly"
] as const;
export type Competition = (typeof COMPETITIONS)[number];

export type Position = "S" | "OH" | "MB" | "OP" | "L";

export type Skill = "serve" | "receive" | "set" | "attack" | "block" | "dig";

/** Bewertung einer Aktion, Zeichen wie in der Volleyball-Statistik üblich. */
export type Quality = "#" | "+" | "!" | "-" | "/" | "=";

export type AttackType = "hard" | "roll" | "tip";

/** Feldzone 1-9, immer aus Sicht des Teams, dessen Feldhälfte gemeint ist. */
export type Zone = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export interface Player {
  id: string;
  number: number;
  name: string;
  position: Position | null;
}

export interface Team {
  id: string;
  /** Letzte Änderung (ms seit 1970); fehlt bei Daten älterer Versionen. */
  updatedAt?: number;
  name: string;
  players: Player[];
}

export type VideoSource =
  | { kind: "file"; name: string }
  | { kind: "youtube"; videoId: string };

/** Spieler-IDs auf Position 1 bis 6 (Index 0 = Position 1). */
export type Lineup = (string | null)[];

export interface SideSetup {
  lineup: Lineup;
  setterId: string | null;
}

export interface SetSetup {
  number: number;
  firstServe: Side;
  home: SideSetup;
  away: SideSetup;
}

interface EventBase {
  id: string;
  set: number;
  /** Zeitpunkt der Eingabe (ms seit 1970), Grundlage der Video-Synchronisation. */
  at: number;
  /** Position im Video in Sekunden, null solange kein Video verknüpft ist. */
  videoTime: number | null;
  /** Ohne Video erfasst; die Videozeit darf nachträglich berechnet werden. */
  live: boolean;
}

export interface ActionEvent extends EventBase {
  type: "action";
  side: Side;
  playerId: string | null;
  skill: Skill;
  quality: Quality;
  attackType?: AttackType;
  startZone?: Zone;
  endZone?: Zone;
}

/** Punkt ohne zugeordnete Aktion, z. B. Fehler des nicht gescouteten Gegners. */
export interface PointEvent extends EventBase {
  type: "point";
  side: Side;
}

export interface SubstitutionEvent extends EventBase {
  type: "substitution";
  side: Side;
  outId: string;
  inId: string;
}

export type MatchEvent = ActionEvent | PointEvent | SubstitutionEvent;

export interface Match {
  id: string;
  /** Wie bei Team. */
  updatedAt?: number;
  date: string;
  /** Kopie der Kader, damit alte Spiele von Kaderänderungen unberührt bleiben. */
  teams: Record<Side, Team>;
  /** Fehlt bei Spielen älterer Versionen, bis es nachgetragen wird. */
  competition?: Competition | null;
  bestOf: 3 | 5;
  detailLevel: DetailLevel;
  scouted: Side | "both";
  video: VideoSource | null;
  sets: SetSetup[];
  events: MatchEvent[];
}

export const SIDES: readonly Side[] = ["home", "away"];

export function opponent(side: Side): Side {
  return side === "home" ? "away" : "home";
}
