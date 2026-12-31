export type Side = "home" | "away";
export type DetailLevel = "simple" | "medium" | "detailed";
export type Discipline = "indoor" | "beach";
/** BL und DF (Block, Abwehr) gibt es nur im Beach. */
export type Position = "S" | "OH" | "MB" | "OP" | "L" | "BL" | "DF";

export type Skill = "serve" | "receive" | "set" | "attack" | "block" | "dig";

/** Bewertung einer Aktion, Zeichen wie in der Volleyball-Statistik üblich. */
export type Quality = "#" | "+" | "!" | "-" | "/" | "=";

/** Hart gibt es überall, roll und tip nur in der Halle, den Rest im Beach. */
export type AttackType =
  | "hard"
  | "roll"
  | "tip"
  | "cut"
  | "line"
  | "cross"
  | "poke";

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
  /** Wie bei Match. Ein Beach-Team besteht aus genau zwei Spielern. */
  discipline?: Discipline;
  name: string;
  players: Player[];
}

/**
 * Beach: jemand, der mit verschiedenen Partnern spielt. Die Kennung ist die des
 * Spielers in Teams und Spielen; weitere stehen in `aliases`.
 */
export interface Person {
  id: string;
  /** Wie bei Team. */
  updatedAt?: number;
  name: string;
  aliases?: string[];
  /** Gleichnamige, die ausdrücklich jemand anderes sind. */
  distinct?: string[];
}

export interface Competition {
  id: string;
  /** Wie bei Team. */
  updatedAt?: number;
  /** Fehlt bei älteren Versionen, die nur eine gemeinsame Liste kannten. */
  discipline?: Discipline;
  name: string;
}

/**
 * Verweist auf eine Aktion. Zeit und Bewertung stehen nur im Spiel, damit
 * Korrekturen dort auch für die Playlist gelten.
 */
export interface PlaylistClip {
  id: string;
  matchId: string;
  eventId: string;
  note: string;
  /** Sekunden vor und nach der Aktion. */
  before: number;
  after: number;
}

export interface Playlist {
  id: string;
  /** Wie bei Team. */
  updatedAt?: number;
  discipline: Discipline;
  name: string;
  clips: PlaylistClip[];
}

export type VideoSource =
  | { kind: "file"; name: string }
  | { kind: "youtube"; videoId: string };

/**
 * Halle: Spieler-IDs auf Position 1 bis 6 (Index 0 = Position 1).
 * Beach: die beiden Spieler in der Reihenfolge ihrer Aufschläge.
 */
export type Lineup = (string | null)[];

export interface SideSetup {
  lineup: Lineup;
  setterId: string | null;
}

export interface SetSetup {
  number: number;
  firstServe: Side;
  /** Das Heimteam beginnt den Satz im Video rechts; fehlt bei älteren Spielen. */
  homeRight?: boolean;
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
  /** Kennung des Wettbewerbs; fehlt bei Spielen älterer Versionen. */
  competition?: string | null;
  /** Fehlt bei Hallenspielen älterer Versionen. */
  discipline?: Discipline;
  bestOf: 1 | 3 | 5;
  /** Nur Beach: Punkte je Satz; fehlt bei Spielen älterer Versionen (21). */
  setPoints?: 15 | 21;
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
