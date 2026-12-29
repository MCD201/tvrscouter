import { reactive } from "vue";
import type { MetricKey } from "@/domain/season";

/** Bleibt beim Wechsel in ein Spiel und zurück erhalten, bis zum Neuladen. */
export const seasonFilter = reactive({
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
