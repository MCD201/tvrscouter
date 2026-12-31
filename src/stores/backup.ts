import { defineStore } from "pinia";
import { computed, ref, watch } from "vue";
import { exportFile, uid } from "quasar";
import { db } from "@/db";
import {
  backupFileName,
  expiredBackups,
  needsReminder
} from "@/domain/autoBackup";
import { createBackup } from "@/domain/backup";
import { useDataStore } from "./data";

/** Zeit zwischen erster Änderung und Schreiben, bündelt schnelle Eingaben. */
const DELAY = 10_000;

type PermissionHandle = FileSystemDirectoryHandle & {
  queryPermission(o: { mode: "readwrite" }): Promise<PermissionState>;
  requestPermission(o: { mode: "readwrite" }): Promise<PermissionState>;
};
interface PickerWindow {
  showDirectoryPicker?: (options: {
    id: string;
    mode: "readwrite";
    startIn: "documents";
  }) => Promise<PermissionHandle>;
}

/**
 * off: kein Ordner gewählt, permission: Browser verlangt eine neue Erlaubnis,
 * error: letzter Versuch fehlgeschlagen, z. B. weil der Ordner fehlt.
 */
type Status = "off" | "ok" | "permission" | "error";

export const useBackupStore = defineStore("backup", () => {
  const data = useDataStore();
  const supported = "showDirectoryPicker" in window;

  const status = ref<Status>("off");
  const folder = ref<string | null>(null);
  /** Letzte Sicherung, automatisch oder von Hand (ms seit 1970). */
  const lastAt = ref<number | null>(null);

  let handle: PermissionHandle | null = null;
  let deviceId = "";
  let timer: ReturnType<typeof setTimeout> | undefined;
  let queue: Promise<unknown> = Promise.resolve();

  const reminderDue = computed(
    () =>
      status.value === "off" &&
      data.matches.some(m => m.events.length > 0) &&
      needsReminder(lastAt.value, Date.now())
  );

  async function setLastAt() {
    lastAt.value = Date.now();
    await db.settings.put({ key: "lastBackupAt", value: lastAt.value });
  }

  /** Liest aus der Datenbank: Der Speicher eines zweiten Tabs kann alt sein. */
  async function write(target: PermissionHandle, snapshot: boolean) {
    const [teams, matches, competitions, persons, playlists] =
      await db.transaction(
        "r",
        db.teams,
        db.matches,
        db.competitions,
        db.persons,
        db.playlists,
        () =>
          Promise.all([
            db.teams.toArray(),
            db.matches.toArray(),
            db.competitions.toArray(),
            db.persons.toArray(),
            db.playlists.toArray()
          ])
      );
    if (!teams.length && !matches.length) return;

    const name = backupFileName(deviceId, new Date(), snapshot);
    const file = await target.getFileHandle(name, { create: true });
    // Ersetzt die Datei erst beim Schließen, ein Abbruch lässt die alte stehen.
    const stream = await file.createWritable();
    await stream.write(
      JSON.stringify(
        createBackup({ teams, matches, competitions, persons, playlists })
      )
    );
    await stream.close();
    await setLastAt();

    const names: string[] = [];
    for await (const entry of target.keys()) names.push(entry);
    for (const old of expiredBackups(names, deviceId)) {
      await target.removeEntry(old);
    }
  }

  function run(snapshot = false): Promise<boolean> {
    clearTimeout(timer);
    timer = undefined;
    const result = queue.then(async () => {
      if (!handle) return false;
      try {
        if (
          (await handle.queryPermission({ mode: "readwrite" })) !== "granted"
        ) {
          status.value = "permission";
          return false;
        }
        await write(handle, snapshot);
        status.value = "ok";
        return true;
      } catch (error) {
        console.error(error);
        status.value = "error";
        return false;
      }
    });
    queue = result;
    return result;
  }

  async function init() {
    const settings = await db.settings.toArray();
    const get = (key: string) => settings.find(s => s.key === key)?.value;
    lastAt.value = (get("lastBackupAt") as number | undefined) ?? null;
    deviceId = (get("deviceId") as string | undefined) ?? "";
    if (!deviceId) {
      deviceId = uid().slice(0, 4);
      await db.settings.put({ key: "deviceId", value: deviceId });
    }
    handle = (get("backupFolder") as PermissionHandle | undefined) ?? null;
    folder.value = handle?.name ?? null;

    watch(
      () => data.revision,
      () => {
        if (handle) timer ??= setTimeout(() => void run(), DELAY);
      }
    );
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden" && timer) void run();
    });
    // Holt nach, was beim letzten Schließen offen geblieben sein könnte.
    if (handle) await run();
  }

  /** Muss direkt aus einem Klick aufgerufen werden. */
  async function chooseFolder(): Promise<boolean> {
    const picker = (window as PickerWindow).showDirectoryPicker;
    if (!picker) return false;
    let picked: PermissionHandle;
    try {
      picked = await picker({
        id: "tvrscouter",
        mode: "readwrite",
        startIn: "documents"
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return false;
      }
      throw error;
    }
    handle = picked;
    folder.value = picked.name;
    status.value = "ok";
    await db.settings.put({ key: "backupFolder", value: picked });
    return run();
  }

  /** Erneuert die Erlaubnis; muss direkt aus einem Klick kommen. */
  async function resume(): Promise<boolean> {
    if (!handle) return false;
    try {
      await handle.requestPermission({ mode: "readwrite" });
    } catch (error) {
      console.error(error);
    }
    return run();
  }

  async function disable() {
    clearTimeout(timer);
    timer = undefined;
    handle = null;
    folder.value = null;
    status.value = "off";
    await db.settings.delete("backupFolder");
  }

  /** Eigener Stand vor dem Löschen, den die Tagessicherung nicht ersetzt. */
  async function snapshot(): Promise<boolean> {
    return handle ? run(true) : false;
  }

  async function exportManually(): Promise<boolean> {
    const backup = createBackup(data);
    const ok = exportFile(
      `tvrscouter-${backup.exportedAt.slice(0, 10)}.json`,
      JSON.stringify(backup),
      "application/json"
    );
    if (ok !== true) return false;
    await setLastAt();
    return true;
  }

  return {
    supported,
    status,
    folder,
    lastAt,
    reminderDue,
    init,
    run,
    chooseFolder,
    resume,
    disable,
    snapshot,
    exportManually
  };
});
