import type { ComputedMatch } from "./season";
import { computeStats, sideActions, type PlayerStats } from "./stats";
import type { ActionEvent, AttackType, Quality } from "./types";

export type AttackStats = PlayerStats["attack"];

/** Nach "=" ist der Ballwechsel vorbei, nach "/" ist der Gegner am Ball. */
const RECEPTIONS: readonly Quality[] = ["#", "+", "!", "-"];

const ATTACK_TYPES: readonly AttackType[] = [
  "hard",
  "roll",
  "tip",
  "cut",
  "line",
  "cross",
  "poke"
];

export interface AttackBreakdown {
  total: AttackStats;
  reception: AttackStats;
  /** Nur Annahmequalitäten mit mindestens einem Angriff. */
  byReception: { quality: Quality; stats: AttackStats }[];
  counter: AttackStats;
  /** Angriffe des annehmenden Teams ohne erfasste Annahme. */
  unassigned: AttackStats;
  /** Leer, solange keine Angriffsart erfasst ist; null steht für „ohne“. */
  byType: { type: AttackType | null; stats: AttackStats }[];
}

/** Angriffe nach Herkunft und Art; playerId null steht für das Team. */
export function attackBreakdown(
  entries: readonly ComputedMatch[],
  set: number | null = null,
  playerId: string | null = null
): AttackBreakdown {
  const attacks = entries.flatMap(({ match, side, state }) =>
    sideActions(match, side, set)
      .filter(
        a => a.skill === "attack" && (!playerId || a.playerId === playerId)
      )
      .map(action => ({
        action,
        origin: state.contexts.get(action.id)?.attackOrigin ?? null
      }))
  );
  type Attack = (typeof attacks)[number];
  const statsOf = (test: (attack: Attack) => boolean): AttackStats =>
    computeStats(attacks.filter(test).map((a): ActionEvent => a.action)).attack;
  const used = ({ stats }: { stats: AttackStats }) => stats.total > 0;

  const byType = ATTACK_TYPES.map(type => ({
    type: type as AttackType | null,
    stats: statsOf(a => a.action.attackType === type)
  })).filter(used);
  if (byType.length) {
    byType.push(
      ...[{ type: null, stats: statsOf(a => !a.action.attackType) }].filter(
        used
      )
    );
  }

  return {
    total: statsOf(() => true),
    reception: statsOf(a => a.origin?.kind === "reception"),
    byReception: RECEPTIONS.map(quality => ({
      quality,
      stats: statsOf(
        a => a.origin?.kind === "reception" && a.origin.quality === quality
      )
    })).filter(used),
    counter: statsOf(a => a.origin?.kind === "counter"),
    unassigned: statsOf(a => a.origin === null),
    byType
  };
}
