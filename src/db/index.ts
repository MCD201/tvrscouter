import Dexie, { type Table } from "dexie";
import { DEFAULT_COMPETITIONS } from "@/domain/competitions";
import type { Competition, Match, Team } from "@/domain/types";

interface VideoHandle {
  matchId: string;
  handle: FileSystemFileHandle;
}

interface Setting {
  key: "backupFolder" | "deviceId" | "lastBackupAt";
  value: unknown;
}

class ScouterDb extends Dexie {
  teams!: Table<Team, string>;
  matches!: Table<Match, string>;
  /** Verweise auf lokale Videodateien, nicht die Videos selbst. */
  videoHandles!: Table<VideoHandle, string>;

  settings!: Table<Setting, string>;
  competitions!: Table<Competition, string>;

  constructor() {
    super("tvrscouter");
    this.version(1).stores({
      teams: "id",
      matches: "id",
      videoHandles: "matchId"
    });
    this.version(2).stores({ settings: "key" });
    this.version(3)
      .stores({ competitions: "id" })
      .upgrade(tx =>
        tx.table("competitions").bulkAdd([...DEFAULT_COMPETITIONS])
      );
    // Eine neue Datenbank durchläuft keine Upgrades.
    this.on("populate", tx =>
      tx.table("competitions").bulkAdd([...DEFAULT_COMPETITIONS])
    );
  }
}

export const db = new ScouterDb();
