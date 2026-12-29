import { readonly, ref } from "vue";
import { disciplineOf } from "@/domain/rules";
import type { Discipline, Match } from "@/domain/types";

const KEY = "tvrscouter.discipline";
const current = ref<Discipline>("indoor");

/** Gewählter Bereich. Listen, Saison und Neues gelten nur für ihn. */
export const discipline = readonly(current);

export function setDiscipline(value: Discipline): void {
  current.value = value;
  localStorage.setItem(KEY, value);
}

/** Zuletzt benutzter Bereich; beim ersten Mal der des neuesten Spiels. */
export function initDiscipline(matches: readonly Match[]): void {
  const stored = localStorage.getItem(KEY);
  if (stored === "indoor" || stored === "beach") {
    current.value = stored;
    return;
  }
  const [latest] = [...matches].sort((a, b) => b.date.localeCompare(a.date));
  current.value = disciplineOf(latest ?? {});
}
