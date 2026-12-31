import type { Zone } from "./types";

/** Zonen der linken Feldhälfte (Netz rechts), zeilenweise von oben. */
const LEFT: readonly (readonly Zone[])[] = [
  [5, 7, 4],
  [6, 8, 3],
  [1, 9, 2]
];

/** Woher der Ball kommt oder wohin er geht. */
export type ZoneRole = "start" | "end";

export interface Cell {
  zone: Zone;
  /** Spalte 0-5 über beide Hälften, Zeile 0-2. */
  col: number;
  row: number;
}

export const LEFT_CELLS: readonly Cell[] = LEFT.flatMap((zones, row) =>
  zones.map((zone, col) => ({ zone, col, row }))
);

/** Die rechte Hälfte ist die linke um 180 Grad gedreht. */
export const RIGHT_CELLS: readonly Cell[] = LEFT_CELLS.map(c => ({
  zone: c.zone,
  col: 5 - c.col,
  row: 2 - c.row
}));

export function cellOf(zone: Zone, half: "left" | "right"): Cell {
  const cells = half === "left" ? LEFT_CELLS : RIGHT_CELLS;
  return cells.find(c => c.zone === zone)!;
}
