interface Entry {
  id: string;
  updatedAt?: number;
}

export interface ImportPlan<T> {
  /** Fehlen hier und werden immer übernommen. */
  added: T[];
  /** In der Sicherung nachweislich neuer als hier. */
  newer: T[];
  /** Hier neuer, oder das Alter ist unbekannt: nur auf Wunsch ersetzen. */
  conflicts: T[];
}

const content = (entry: Entry) =>
  JSON.stringify({ ...entry, updatedAt: undefined });

/** Vergleicht eine Sicherung mit dem Bestand; Gleiches entfällt. */
export function planImport<T extends Entry>(
  local: readonly T[],
  incoming: readonly T[]
): ImportPlan<T> {
  const plan: ImportPlan<T> = { added: [], newer: [], conflicts: [] };
  const known = new Map(local.map(entry => [entry.id, entry]));
  for (const entry of incoming) {
    const current = known.get(entry.id);
    if (!current) plan.added.push(entry);
    else if (content(current) === content(entry)) continue;
    // Einträge ohne Zeitstempel stammen aus einer älteren App-Version.
    else if ((entry.updatedAt ?? 0) > (current.updatedAt ?? 0)) {
      plan.newer.push(entry);
    } else plan.conflicts.push(entry);
  }
  return plan;
}
