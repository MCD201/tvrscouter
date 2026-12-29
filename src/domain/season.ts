import type { MatchState } from "./rally";
import {
  computeStats,
  percent,
  playerRates,
  playerTable,
  rotationRows,
  sideActions,
  type PlayerStats,
  type PlayerTableData,
  type RotationRow,
  type SideOutRates
} from "./stats";
import { competitionOf } from "./competitions";
import { disciplineOf, isBeach } from "./rules";
import type {
  Competition,
  Discipline,
  Match,
  Player,
  Side,
  Team
} from "./types";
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

/**
 * In der Halle läuft eine Saison vom 1. Juli bis 30. Juni, im Beach ist es das
 * Kalenderjahr, damit der Sommer zusammenbleibt. offset -1 ist die vorige.
 */
export function seasonOf(
  date: Date,
  offset = 0,
  discipline: Discipline = "indoor"
): Period {
  if (discipline === "beach") {
    const year = date.getFullYear() + offset;
    return { from: `${year}-01-01`, to: `${year}-12-31` };
  }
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

export function filterMatches(
  entries: readonly TeamMatch[],
  { from, to }: Period,
  /** Gewählte Kennungen, auch NO_COMPETITION; leer für alle. */
  chosen: readonly string[],
  competitions: readonly Competition[]
): TeamMatch[] {
  return entries.filter(
    ({ match }) =>
      (!from || match.date >= from) &&
      (!to || match.date <= to) &&
      (!chosen.length || chosen.includes(competitionOf(match, competitions)))
  );
}

export interface PlayedTeam {
  id: string;
  name: string;
  discipline: Discipline;
  matches: number;
}

/** Teams mit mindestens einem Spiel, das häufigste zuerst. */
export function playedTeams(
  matches: readonly Match[],
  teams: readonly Team[]
): PlayedTeam[] {
  const result = new Map<string, PlayedTeam>();
  const sorted = [...matches].sort((a, b) => a.date.localeCompare(b.date));
  for (const match of sorted) {
    for (const { id, name } of [match.teams.home, match.teams.away]) {
      const count = result.get(id)?.matches ?? 0;
      const discipline = disciplineOf(match);
      result.set(id, { id, name, discipline, matches: count + 1 });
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
 * Alle Spieler eines Teams. Namen und Nummern kommen aus dem aktuellen Kader,
 * für ausgeschiedene Spieler aus ihrem letzten Spiel.
 */
function latestPlayers(
  entries: readonly TeamMatch[],
  roster: readonly Player[]
): Player[] {
  const players = new Map<string, Player>();
  for (const { match, side } of entries) {
    for (const player of match.teams[side].players) {
      players.set(player.id, player);
    }
  }
  for (const player of roster) players.set(player.id, player);
  return [...players.values()];
}

/** Summierte Spielerstatistik. */
export function seasonTable(
  entries: readonly TeamMatch[],
  roster: readonly Player[]
): PlayerTableData {
  const table = playerTable(
    latestPlayers(entries, roster),
    entries.flatMap(actionsOf)
  );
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

export const partnerOf = (
  { match, side }: TeamMatch,
  personId: string
): Player | null =>
  match.teams[side].players.find(p => p.id !== personId) ?? null;

/** Spiele je Partner, der häufigste zuerst. */
function byPartner<T extends TeamMatch>(
  entries: readonly T[],
  personId: string
): { partner: Player; entries: T[] }[] {
  const groups = new Map<string, { partner: Player; entries: T[] }>();
  for (const entry of entries) {
    const partner = partnerOf(entry, personId);
    if (!partner) continue;
    const group = groups.get(partner.id) ?? { partner, entries: [] };
    group.entries.push(entry);
    groups.set(partner.id, group);
  }
  return [...groups.values()].sort(
    (a, b) => b.entries.length - a.entries.length
  );
}

export const partners = (entries: readonly TeamMatch[], personId: string) =>
  byPartner(entries, personId).map(group => group.partner);

/** Statistik einer Person, eine Zeile je Partner. */
export function partnerTable(
  entries: readonly TeamMatch[],
  personId: string
): PlayerTableData {
  const own = (entry: TeamMatch) =>
    actionsOf(entry).filter(a => a.playerId === personId);
  const played = (list: readonly TeamMatch[]) =>
    list.filter(entry => own(entry).length > 0).length;
  return {
    byPartner: true,
    rows: byPartner(entries, personId)
      .map(group => ({
        player: group.partner,
        stats: computeStats(group.entries.flatMap(own)),
        matches: played(group.entries)
      }))
      .filter(row => row.matches > 0),
    total: computeStats(entries.flatMap(own)),
    matches: played(entries)
  };
}

export type ComputedMatch = TeamMatch & { state: MatchState };

/** Beach: eine Zeile je Spieler, null für alle Ballwechsel zusammen. */
export interface PairRow extends SideOutRates {
  player: Player | null;
}
export type SideOutRow = RotationRow | PairRow;

const sumRates = (list: readonly SideOutRates[]): SideOutRates =>
  list.reduce(
    (sum, rates) => ({
      receiving: sum.receiving + rates.receiving,
      sideOuts: sum.sideOuts + rates.sideOuts,
      serving: sum.serving + rates.serving,
      breakPoints: sum.breakPoints + rates.breakPoints
    }),
    { receiving: 0, sideOuts: 0, serving: 0, breakPoints: 0 }
  );

/** Side-out und Breakpunkte, in der Halle je Läufer, im Beach je Spieler. */
export function sideOutRows(
  entries: readonly ComputedMatch[],
  set: number | null = null,
  roster: readonly Player[] = []
): SideOutRow[] {
  if (entries.some(e => isBeach(e.match))) {
    const players = [...latestPlayers(entries, roster)].sort(
      (a, b) => a.number - b.number
    );
    return [...players, null].map(player => ({
      player,
      ...sumRates(
        entries.map(({ state, side }) =>
          playerRates(state, side, set, player?.id ?? null)
        )
      )
    }));
  }
  const all = entries.map(({ state, side }) => rotationRows(state, side, set));
  return [1, 6, 5, 4, 3, 2].map((setterPosition, index) => ({
    setterPosition,
    ...sumRates(all.map(rows => rows[index]!))
  }));
}

/** Side-out und Breakpunkte einer Person je Partner, zuletzt zusammen. */
export function partnerSideOuts(
  entries: readonly ComputedMatch[],
  personId: string
): PairRow[] {
  const ratesOf = (list: readonly ComputedMatch[]) =>
    sumRates(
      list.map(({ state, side }) => playerRates(state, side, null, personId))
    );
  return [
    ...byPartner(entries, personId).map(group => ({
      player: group.partner,
      ...ratesOf(group.entries)
    })),
    { player: null, ...ratesOf(entries) }
  ];
}

export const hasSideOutData = (rows: readonly SideOutRow[]) =>
  rows.some(r => r.receiving + r.serving > 0);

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
