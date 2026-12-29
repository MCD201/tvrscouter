import type { Table } from "dexie";
import type { Ref } from "vue";

interface Entry {
  id: string;
  updatedAt?: number;
}

/** Der Eintrag wurde anderswo geändert; die eigene Änderung ist verworfen. */
export class ConflictError extends Error {}

/** Entfernt Vue-Proxys, die IndexedDB nicht speichern kann. */
const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/**
 * Hält eine Liste im Speicher mit einer Tabelle gleich, die auch andere Tabs
 * beschreiben. Geschrieben wird nur, wenn in der Datenbank noch der Stand
 * liegt, auf dem die Änderung beruht.
 */
export function syncedTable<T extends Entry>(
  table: Table<T, string>,
  list: Ref<T[]>
) {
  /** Zuletzt gesehener Stand in der Datenbank; 0 ohne Zeitstempel. */
  const known = new Map<string, number>();
  /** Steigt, wenn ein fremder Stand die Fassung im Speicher ersetzt. */
  const epochs = new Map<string, number>();
  let queue: Promise<unknown> = Promise.resolve();

  const versionOf = (entry: T | undefined) =>
    entry ? (entry.updatedAt ?? 0) : undefined;
  const epochOf = (id: string) => epochs.get(id) ?? 0;

  /** Nacheinander, damit schnelle Eingaben sich nicht selbst widersprechen. */
  function enqueue<R>(task: () => Promise<R>): Promise<R> {
    const result = queue.then(task);
    queue = result.catch(() => undefined);
    return result;
  }

  function accept(id: string, stored: T | undefined) {
    if (versionOf(stored) === known.get(id)) return;
    epochs.set(id, epochOf(id) + 1);
    const index = list.value.findIndex(x => x.id === id);
    if (!stored) {
      known.delete(id);
      if (index >= 0) list.value.splice(index, 1);
      return;
    }
    known.set(id, stored.updatedAt ?? 0);
    if (index < 0) list.value.push(stored);
    else list.value[index] = stored;
  }

  function load(): Promise<void> {
    return enqueue(async () => {
      const stored = await table.toArray();
      const ids = new Set([...known.keys(), ...stored.map(x => x.id)]);
      for (const id of ids) {
        accept(
          id,
          stored.find(x => x.id === id)
        );
      }
    });
  }

  function refresh(id: string): Promise<void> {
    return enqueue(async () => accept(id, await table.get(id)));
  }

  async function save(entry: T): Promise<void> {
    const { id } = entry;
    const index = list.value.findIndex(x => x.id === id);
    const current = list.value[index];
    // Etwa ein Dialog, der noch auf dem Stand vor der fremden Änderung beruht.
    if (current && versionOf(current) !== versionOf(entry)) {
      throw new ConflictError();
    }
    entry.updatedAt = Math.max(Date.now(), (entry.updatedAt ?? 0) + 1);
    if (!current) list.value.push(entry);
    else if (current !== entry) list.value[index] = entry;

    const copy = plain(entry);
    const epoch = epochOf(id);
    await enqueue(async () => {
      if (epoch !== epochOf(id)) throw new ConflictError();
      const stored = await table.db.transaction("rw", table, async () => {
        const found = await table.get(id);
        if (versionOf(found) !== known.get(id)) return { found };
        await table.put(copy);
        return null;
      });
      if (stored) {
        accept(id, stored.found);
        throw new ConflictError();
      }
      known.set(id, copy.updatedAt ?? 0);
    });
  }

  function remove(id: string): Promise<void> {
    return enqueue(async () => {
      await table.delete(id);
      accept(id, undefined);
    });
  }

  return { load, refresh, save, remove };
}
