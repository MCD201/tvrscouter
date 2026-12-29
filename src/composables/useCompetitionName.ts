import { useI18n } from "vue-i18n";
import { useDataStore } from "@/stores/data";
import type { Match } from "@/domain/types";

/** Name des Wettbewerbs eines Spiels, auch wenn keiner zugeordnet ist. */
export function useCompetitionName() {
  const { t } = useI18n({ useScope: "global" });
  const data = useDataStore();
  return (match: Match) =>
    data.competitions.find(c => c.id === match.competition)?.name ??
    t("competitions.none");
}
