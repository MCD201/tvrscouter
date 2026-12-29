import type { MatchState } from "./rally";
import {
  computeStats,
  percent,
  playerTable,
  rotationRows,
  sideActions,
  type PlayerStats,
  type PlayerTableData,
  type RotationRow
} from "./stats";
import type { Competition, Match, Player, Side, Team } from "./types";
import { opponent } from "./types";

/** Ein Spiel aus Sicht des ausgewerteten Teams. */
export interface TeamMatch {
  match: Match;
  side: Side;
}

export interface Period {
  /** JJJJ-MM-TT einschließlich, leer für unbegrenzt. */
  from: string;
  to: string;
}

/** Eine Saison läuft vom 1. Juli bis 30. Juni; offset -1 ist die vorige. */
export function seasonOf(date: Date, offset = 0): Period {
  const start = date.getFullYear() - (date.getMonth() < 6 ? 1 : 0) + offset;
  return { from: `${start}-07-01`, to: `${start + 1}-06-30` };
}

/** Alle Spiele eines Teams, das älteste zuerst. */
export function teamMatches(
  matches: readonly Match[],
  teamId: string
): TeamMatch[] {
  return matches
    .flatMap((match): TeamMatch[] => {
      if (match.teams.home.id === teamId) return [{ match, side: "home" }];
      if (match.teams.away.id === teamId) return [{ match, side: "away" }];
      return [];
    })
    .sort((a, b) => a.match.date.localeCompare(b.match.date));
}

/** "none" steht für Spiele, bei denen der Wettbewerb noch fehlt. */
export type CompetitionFilter = Competition | "none";

export function filterMatches(
  entries: readonly TeamMatch[],
  { from, to }: Period,
  competitions: readonly CompetitionFilter[]
): TeamMatch[] {
  return entries.filter(
    ({ match }) =>
      (!from || match.date >= from) &&
      (!to || match.date <= to) &&
      (!competitions.length ||
        competitions.includes(match.competition ?? "none"))
  );
}

/** Teams mit mindestens einem Spiel, das häufigste zuerst. */
export function playedTeams(
  matches: readonly Match[],
  teams: readonly Team[]
): { id: string; name: string; matches: number }[] {
  const result = new Map<
    string,
    { id: string; name: string; matches: number }
  >();
  const sorted = [...matches].sort((a, b) => a.date.localeCompare(b.date));
  for (const { teams: played } of sorted) {
    for (const { id, name } of [played.home, played.away]) {
      const count = result.get(id)?.matches ?? 0;
      result.set(id, { id, name, matches: count + 1 });
    }
  }
  for (const { id, name } of teams) {
    const entry = result.get(id);
    if (entry) entry.name = name;
  }
  return [...result.values()].sort((a, b) => b.matches - a.matches);
}

const actionsOf = ({ match, side }: TeamMatch) => sideActions(match, side);

export const hasActions = (entry: TeamMatch) => actionsOf(entry).length > 0;

/**
 * Summierte Spielerstatistik. Namen und Nummern kommen aus dem aktuellen
 * Kader, für ausgeschiedene Spieler aus ihrem letzten Spiel.
 */
export function seasonTable(
  entries: readonly TeamMatch[],
  roster: readonly Player[]
): PlayerTableData {
  const players = new Map<string, Player>();
  for (const { match, side } of entries) {
    for (const player of match.teams[side].players) {
      players.set(player.id, player);
    }
  }
  for (const player of roster) players.set(player.id, player);

  const table = playerTable([...players.values()], entries.flatMap(actionsOf));
  const played = (id: string | null) =>
    entries.filter(entry => actionsOf(entry).some(a => a.playerId === id))
      .length;
  return {
    rows: table.rows.map(row => ({
      ...row,
      matches: played(row.player?.id ?? null)
    })),
    total: table.total,
    matches: entries.filter(hasActions).length
  };
}

export function seasonRotation(
  entries: readonly (TeamMatch & { state: MatchState })[]
): RotationRow[] {
  const all = entries.map(({ state, side }) => rotationRows(state, side, null));
  const sum = (index: number, key: keyof RotationRow) =>
    all.reduce((total, rows) => total + rows[index]![key], 0);
  return [1, 6, 5, 4, 3, 2].map((setterPosition, index) => ({
    setterPosition,
    receiving: sum(index, "receiving"),
    sideOuts: sum(index, "sideOuts"),
    serving: sum(index, "serving"),
    breakPoints: sum(index, "breakPoints")
  }));
}

/** Einfache Spiele kennen nur drei Bewertungen, ihre Quoten weichen ab. */
export function hasMixedLevels(entries: readonly TeamMatch[]): boolean {
  const simple = entries
    .filter(hasActions)
    .map(({ match }) => match.detailLevel === "simple");
  return simple.includes(true) && simple.includes(false);
}

interface Metric {
  value: (stats: PlayerStats) => number | null;
  /** Grundgesamtheit; nur bei Quoten in Prozent. */
  attempts?: (stats: PlayerStats) => number;
}

export const METRICS = {
  efficiency: {
    value: s => s.attack.efficiency,
    attempts: s => s.attack.total
  },
  killRate: { value: s => s.attack.killRate, attempts: s => s.attack.total },
  positive: {
    value: s => s.receive.positive,
    attempts: s => s.receive.total
  },
  perfect: { value: s => s.receive.perfect, attempts: s => s.receive.total },
  serveErrors: {
    value: s => percent(s.serve.errors, s.serve.total),
    attempts: s => s.serve.total
  },
  aces: { value: s => s.serve.aces },
  blocks: { value: s => s.blocks },
  points: { value: s => s.points },
  errors: { value: s => s.errors }
} satisfies Record<string, Metric>;

export type MetricKey = keyof typeof METRICS;
export const METRIC_KEYS = Object.keys(METRICS) as MetricKey[];

export interface TrendPoint {
  entry: TeamMatch;
  /** null, wenn es in diesem Spiel keine passende Aktion gab. */
  value: number | null;
  /** Anzahl der Versuche bei Quoten, sonst null. */
  attempts: number | null;
}

/** Eine Kennzahl von Spiel zu Spiel; playerId null steht für das Team. */
export function trend(
  entries: readonly TeamMatch[],
  playerId: string | null,
  key: MetricKey
): TrendPoint[] {
  const metric: Metric = METRICS[key];
  return entries.map(entry => {
    const actions = actionsOf(entry).filter(
      a => !playerId || a.playerId === playerId
    );
    const stats = computeStats(actions);
    return {
      entry,
      value: actions.length ? metric.value(stats) : null,
      attempts: metric.attempts?.(stats) ?? null
    };
  });
}

/** Sätze aus Sicht des Teams: eigene zuerst. */
export const setsFor = (state: MatchState, side: Side) =>
  [state.setsWon[side], state.setsWon[opponent(side)]] as const;
