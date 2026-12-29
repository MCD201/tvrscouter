import { readonly, ref, watch } from "vue";
import { disciplineOf } from "@/domain/rules";
import type { Discipline, Match } from "@/domain/types";

const KEY = "tvrscouter.discipline";

function storedDiscipline(): Discipline | null {
  const value = localStorage.getItem(KEY);
  return value === "indoor" || value === "beach" ? value : null;
}

const current = ref<Discipline>(storedDiscipline() ?? "indoor");

/** Gewählter Bereich. Listen, Saison und Neues gelten nur für ihn. */
export const discipline = readonly(current);

/** Färbt die App je Bereich (app.scss), installiert auch die Titelleiste. */
watch(
  current,
  value => {
    const root = document.documentElement;
    root.dataset.discipline = value;
    let meta = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]'
    );
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.append(meta);
    }
    meta.content = getComputedStyle(root)
      .getPropertyValue("--q-primary")
      .trim();
  },
  { immediate: true }
);

export function setDiscipline(value: Discipline): void {
  current.value = value;
  localStorage.setItem(KEY, value);
}

/** Zuletzt benutzter Bereich; beim ersten Mal der des neuesten Spiels. */
export function initDiscipline(matches: readonly Match[]): void {
  if (storedDiscipline()) return;
  const [latest] = [...matches].sort((a, b) => b.date.localeCompare(a.date));
  current.value = disciplineOf(latest ?? {});
}
