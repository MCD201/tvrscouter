import type { AttackType, Discipline, Match, Player, Position } from "./types";

interface Rules {
  players: 2 | 6;
  bestOf: readonly Match["bestOf"][];
  defaultBestOf: Match["bestOf"];
  /** Punkte für einen Satz; der Entscheidungssatz geht immer bis 15. */
  points: number;
  positions: readonly Position[];
  attackTypes: readonly AttackType[];
}

export const RULES: Record<Discipline, Rules> = {
  indoor: {
    players: 6,
    bestOf: [3, 5],
    defaultBestOf: 5,
    points: 25,
    positions: ["S", "OH", "MB", "OP", "L"],
    attackTypes: ["hard", "roll", "tip"]
  },
  beach: {
    players: 2,
    bestOf: [1, 3],
    defaultBestOf: 3,
    points: 21,
    positions: ["BL", "DF"],
    attackTypes: ["hard", "cut", "line", "cross", "poke"]
  }
};

/** Daten älterer Versionen kennen das Feld nicht, dort gab es nur Halle. */
export const disciplineOf = (entry: { discipline?: Discipline }): Discipline =>
  entry.discipline ?? "indoor";

export const isBeach = (entry: { discipline?: Discipline }): boolean =>
  disciplineOf(entry) === "beach";

/** Beach-Teams heißen ohne eigenen Namen wie ihre beiden Spieler. */
export const pairName = (players: readonly Player[]): string =>
  players.map(p => p.name.trim()).join(" / ");

export function targetScore(
  set: number,
  bestOf: Match["bestOf"],
  discipline: Discipline
): number {
  // Ein einzelner Satz ist kein Entscheidungssatz.
  return bestOf > 1 && set === bestOf ? 15 : RULES[discipline].points;
}

/** Leere Sätze lassen sich nur am Ende des Spiels entfernen. */
export const canRemoveSet = (match: Match, number: number): boolean =>
  number > 0 &&
  number === match.sets.length &&
  !match.events.some(e => e.set === number);
