import { computed } from "vue";
import { useLabels } from "./useLabels";
import type { MatchState } from "@/domain/rally";
import {
  computeStats,
  filterActions,
  playerRows,
  type PlayerStats
} from "@/domain/stats";
import type { Match, Side, Skill } from "@/domain/types";

interface Column {
  /** Aktion, unter der die Spalte steht; null für die ersten Spalten. */
  skill: Skill | null;
  label: string;
  percent?: boolean;
  value: (stats: PlayerStats) => number | null;
}

const COLUMNS: readonly Column[] = [
  { skill: null, label: "points", value: s => s.points },
  { skill: null, label: "errors", value: s => s.errors },
  { skill: "serve", label: "total", value: s => s.serve.total },
  { skill: "serve", label: "aces", value: s => s.serve.aces },
  { skill: "serve", label: "errors", value: s => s.serve.errors },
  { skill: "receive", label: "total", value: s => s.receive.total },
  { skill: "receive", label: "errors", value: s => s.receive.errors },
  {
    skill: "receive",
    label: "positive",
    percent: true,
    value: s => s.receive.positive
  },
  {
    skill: "receive",
    label: "perfect",
    percent: true,
    value: s => s.receive.perfect
  },
  { skill: "attack", label: "total", value: s => s.attack.total },
  { skill: "attack", label: "kills", value: s => s.attack.kills },
  { skill: "attack", label: "errors", value: s => s.attack.errors },
  { skill: "attack", label: "blocked", value: s => s.attack.blocked },
  {
    skill: "attack",
    label: "killRate",
    percent: true,
    value: s => s.attack.killRate
  },
  {
    skill: "attack",
    label: "efficiency",
    percent: true,
    value: s => s.attack.efficiency
  },
  { skill: "block", label: "points", value: s => s.blocks },
  { skill: "dig", label: "total", value: s => s.digs }
];

export interface StatTableSource {
  match: Match;
  state: MatchState;
  side: Side;
  /** null für alle Sätze. */
  set: number | null;
}

/** Spielerstatistik als Tabelle, für Bildschirm, Druck und CSV. */
export function useStatTable(source: () => StatTableSource) {
  const { t } = useLabels();

  const columns = computed(() =>
    COLUMNS.map((column, index) => ({
      ...column,
      key: `${column.skill}-${column.label}`,
      text: t(`analysis.${column.label}`),
      first: !!column.skill && column.skill !== COLUMNS[index - 1]?.skill
    }))
  );

  const groups = computed(() =>
    columns.value
      .filter(column => column.first)
      .map(({ skill }) => ({
        skill: skill!,
        text: t(`skill.${skill}`),
        span: COLUMNS.filter(c => c.skill === skill).length
      }))
  );

  /** Eine Zeile je Spieler und zuletzt die Summe; leer ohne Aktionen. */
  const rows = computed(() => {
    const { match, state, side, set } = source();
    const players = playerRows(match, side, set);
    if (!players.length) return [];
    const row = (
      key: string,
      playerId: string | null,
      label: string,
      stats: PlayerStats
    ) => ({
      key,
      playerId,
      label,
      total: key === "total",
      values: COLUMNS.map(column => column.value(stats))
    });
    return [
      ...players.map(({ player, stats }) =>
        row(
          player?.id ?? "none",
          player?.id ?? null,
          player
            ? `${player.number} ${player.name}`.trim()
            : t("common.unknownPlayer"),
          stats
        )
      ),
      row(
        "total",
        null,
        t("analysis.sum"),
        computeStats(filterActions(match, state, { side, set }))
      )
    ];
  });

  const csvRows = () => [
    [
      t("scout.player"),
      ...columns.value.map(({ skill, text, percent }) =>
        [skill && t(`skill.${skill}`), text, percent && "(%)"]
          .filter(Boolean)
          .join(" ")
      )
    ],
    ...rows.value.map(row => [row.label, ...row.values])
  ];

  return { columns, groups, rows, csvRows };
}
