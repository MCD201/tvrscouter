import { reactive } from "vue";
import type { MetricKey } from "@/domain/season";

const create = () => ({
  /** Nur Beach: eine Person über alle Partner oder ein festes Team. */
  mode: "person" as "person" | "team",
  personId: null as string | null,
  partnerId: null as string | null,
  teamId: null as string | null,
  period: "current" as "current" | "previous" | "all" | "custom",
  from: "",
  to: "",
  /** Kennungen, auch NO_COMPETITION; leer für alle. */
  competitions: [] as string[],
  /** Einzeln abgewählte Spiele. */
  excluded: [] as string[],
  playerId: null as string | null,
  metric: "efficiency" as MetricKey
});

/** Bleibt beim Wechsel des Bereichs und in ein Spiel bis zum Neuladen. */
export const seasonFilters = reactive({ indoor: create(), beach: create() });
