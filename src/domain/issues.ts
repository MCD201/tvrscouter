import type { MatchState, Score } from "./rally";

/** Unstimmigkeit in einem Satz, meist nach einer späteren Korrektur. */
export type SetIssue =
  /** Einträge, nachdem der Satz bei `score` schon beendet war. */
  | { kind: "overrun"; set: number; score: Score; count: number }
  /** Kein Sieger, obwohl es schon einen weiteren Satz gibt. */
  | { kind: "unfinished"; set: number; score: Score }
  /** Das Spiel war vor diesem Satz schon entschieden. */
  | { kind: "surplus"; set: number };

export function setIssues(
  { sets }: Pick<MatchState, "sets">,
  bestOf: number
): SetIssue[] {
  const needed = Math.ceil(bestOf / 2);
  const won = { home: 0, away: 0 };
  return sets.flatMap((state, index): SetIssue[] => {
    const set = state.number;
    const issues: SetIssue[] = [];
    if (won.home >= needed || won.away >= needed) {
      issues.push({ kind: "surplus", set });
    }
    if (state.overrun) {
      issues.push({ kind: "overrun", set, ...state.overrun });
    } else if (!state.winner && index < sets.length - 1) {
      issues.push({ kind: "unfinished", set, score: state.score });
    }
    if (state.winner) won[state.winner]++;
    return issues;
  });
}
