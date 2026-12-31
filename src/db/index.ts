import Dexie, { type Table } from "dexie";
import { DEFAULT_COMPETITIONS, splitCompetitions } from "@/domain/competitions";
import { isBeach } from "@/domain/rules";
import type {
  Competition,
  Match,
  Person,
  Playlist,
  Team
} from "@/domain/types";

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
  /** Nur Beach; Halle führt Spieler allein im Kader. */
  persons!: Table<Person, string>;
  playlists!: Table<Playlist, string>;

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
    // Halle und Beach haben ab hier eigene Wettbewerbe.
    this.version(4).upgrade(async tx => {
      const competitions = tx.table<Competition, string>("competitions");
      const matches = tx.table<Match, string>("matches");
      const before = await competitions.toArray();
      const split = splitCompetitions(before, await matches.toArray());
      // Ohne Beach-Spiele wäre die Liste dort leer.
      if (before.length && !split.competitions.some(isBeach)) {
        split.competitions.push(...DEFAULT_COMPETITIONS.filter(isBeach));
      }
      await competitions.clear();
      await competitions.bulkPut(split.competitions);
      await matches.bulkPut(split.matches);
    });
    this.version(5).stores({ persons: "id" });
    this.version(6).stores({ playlists: "id" });
    // Eine neue Datenbank durchläuft keine Upgrades.
    this.on("populate", tx =>
      tx.table("competitions").bulkAdd([...DEFAULT_COMPETITIONS])
    );
  }
}

export const db = new ScouterDb();
