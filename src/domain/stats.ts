import type {
  ActionEvent,
  AttackType,
  Match,
  Player,
  Quality,
  Side,
  Skill,
  Zone
} from "./types";
import type { MatchState, Rally } from "./rally";

export interface ActionFilter {
  set?: number | null;
  side?: Side | null;
  playerId?: string | null;
  skill?: Skill | null;
  quality?: Quality | null;
  setterPosition?: number | null;
  attackType?: AttackType | null;
}

export function filterActions(
  match: Match,
  state: MatchState,
  filter: ActionFilter
): ActionEvent[] {
  return match.events.filter((e): e is ActionEvent => {
    if (e.type !== "action") return false;
    if (filter.set && e.set !== filter.set) return false;
    if (filter.side && e.side !== filter.side) return false;
    if (filter.playerId && e.playerId !== filter.playerId) return false;
    if (filter.skill && e.skill !== filter.skill) return false;
    if (filter.quality && e.quality !== filter.quality) return false;
    if (filter.attackType && e.attackType !== filter.attackType) return false;
    if (
      filter.setterPosition &&
      state.contexts.get(e.id)?.setterPosition[e.side] !== filter.setterPosition
    ) {
      return false;
    }
    return true;
  });
}

/** Anteil in Prozent, null ohne Grundgesamtheit. */
export function percent(part: number, total: number): number | null {
  return total === 0 ? null : Math.round((part / total) * 100);
}

export interface PlayerStats {
  points: number;
  errors: number;
  serve: { total: number; aces: number; errors: number };
  receive: {
    total: number;
    errors: number;
    /** Anteil "#" und "+". */
    positive: number | null;
    /** Anteil "#". */
    perfect: number | null;
  };
  attack: {
    total: number;
    kills: number;
    errors: number;
    blocked: number;
    killRate: number | null;
    /** (Punkte - Fehler - geblockt) / Versuche. */
    efficiency: number | null;
  };
  blocks: number;
  digs: number;
}

export function computeStats(actions: ActionEvent[]): PlayerStats {
  const count = (skill: Skill, ...qualities: Quality[]) =>
    actions.filter(
      a =>
        a.skill === skill &&
        (qualities.length === 0 || qualities.includes(a.quality))
    ).length;

  const aces = count("serve", "#");
  const kills = count("attack", "#");
  const blocks = count("block", "#");
  const attacks = count("attack");
  const attackErrors = count("attack", "=");
  const blocked = count("attack", "/");
  const receptions = count("receive");

  return {
    points: aces + kills + blocks,
    errors: actions.filter(a => a.quality === "=").length + blocked,
    serve: { total: count("serve"), aces, errors: count("serve", "=") },
    receive: {
      total: receptions,
      errors: count("receive", "="),
      positive: percent(count("receive", "#", "+"), receptions),
      perfect: percent(count("receive", "#"), receptions)
    },
    attack: {
      total: attacks,
      kills,
      errors: attackErrors,
      blocked,
      killRate: percent(kills, attacks),
      efficiency: percent(kills - attackErrors - blocked, attacks)
    },
    blocks,
    digs: count("dig") - count("dig", "=")
  };
}

export interface PlayerRow {
  /** null steht für Aktionen ohne zugeordneten Spieler. */
  player: Player | null;
  stats: PlayerStats;
  /** Anzahl der Spiele, nur bei mehreren. */
  matches?: number;
}

export interface PlayerTableData {
  rows: PlayerRow[];
  total: PlayerStats;
  matches?: number;
  /** Beach: Die Zeilen sind Partner derselben Person. */
  byPartner?: true;
}

export function sideActions(
  match: Match,
  side: Side,
  set: number | null = null
): ActionEvent[] {
  return match.events.filter(
    (e): e is ActionEvent =>
      e.type === "action" && e.side === side && (!set || e.set === set)
  );
}

/** Eine Zeile je Spieler mit Aktionen, nach Nummer, und die Summe. */
export function playerTable(
  players: readonly Player[],
  actions: ActionEvent[]
): PlayerTableData {
  const byPlayer = new Map<string | null, ActionEvent[]>();
  for (const action of actions) {
    const list = byPlayer.get(action.playerId) ?? [];
    list.push(action);
    byPlayer.set(action.playerId, list);
  }
  const rows: PlayerRow[] = [...players]
    .sort((a, b) => a.number - b.number)
    .filter(p => byPlayer.has(p.id))
    .map(player => ({
      player,
      stats: computeStats(byPlayer.get(player.id) ?? [])
    }));
  const unassigned = byPlayer.get(null);
  if (unassigned) {
    rows.push({ player: null, stats: computeStats(unassigned) });
  }
  return { rows, total: computeStats(actions) };
}

export const matchTable = (match: Match, side: Side, set: number | null) =>
  playerTable(match.teams[side].players, sideActions(match, side, set));

export interface SideOutRates {
  /** Annahme-Ballwechsel und davon gewonnene (Side-out). */
  receiving: number;
  sideOuts: number;
  /** Aufschlag-Ballwechsel und davon gewonnene (Breakpunkte). */
  serving: number;
  breakPoints: number;
}

export interface RotationRow extends SideOutRates {
  setterPosition: number;
}

function ratesOf(rallies: readonly Rally[], side: Side): SideOutRates {
  const receiving = rallies.filter(r => r.serving !== side);
  const serving = rallies.filter(r => r.serving === side);
  return {
    receiving: receiving.length,
    sideOuts: receiving.filter(r => r.winner === side).length,
    serving: serving.length,
    breakPoints: serving.filter(r => r.winner === side).length
  };
}

const ralliesOf = (state: MatchState, set: number | null) =>
  state.sets.filter(s => !set || s.number === set).flatMap(s => s.rallies);

/**
 * Side-out nach Annahme und Breakpunkte nach Aufschlag eines Spielers; null
 * zählt alle Ballwechsel, auch solche ohne Annahme wie Aufschlagfehler.
 */
export function playerRates(
  state: MatchState,
  side: Side,
  set: number | null,
  playerId: string | null
): SideOutRates {
  const rallies = ralliesOf(state, set).filter(
    r =>
      playerId === null ||
      (r.serving === side ? r.serverId : r.receiverId) === playerId
  );
  return ratesOf(rallies, side);
}

/** Side-out und Breakpunkte je Läuferposition des eigenen Zuspielers. */
export function rotationRows(
  state: MatchState,
  side: Side,
  set: number | null
): RotationRow[] {
  const rallies = ralliesOf(state, set);
  // Rotationsreihenfolge: 1, 6, 5, 4, 3, 2.
  return [1, 6, 5, 4, 3, 2].map(setterPosition => ({
    setterPosition,
    ...ratesOf(
      rallies.filter(r => r.setterPosition[side] === setterPosition),
      side
    )
  }));
}

export interface Direction {
  start: Zone;
  end: Zone;
  count: number;
}

export function directions(actions: ActionEvent[]): Direction[] {
  const result = new Map<string, Direction>();
  for (const { startZone, endZone } of actions) {
    if (!startZone || !endZone) continue;
    const key = `${startZone}-${endZone}`;
    const entry = result.get(key) ?? {
      start: startZone,
      end: endZone,
      count: 0
    };
    entry.count++;
    result.set(key, entry);
  }
  return [...result.values()].sort((a, b) => a.count - b.count);
}
