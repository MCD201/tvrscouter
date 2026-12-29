import Dexie, { type Table } from "dexie";
import type { Match, Team } from "@/domain/types";

interface VideoHandle {
  matchId: string;
  handle: FileSystemFileHandle;
}

class ScouterDb extends Dexie {
  teams!: Table<Team, string>;
  matches!: Table<Match, string>;
  /** Verweise auf lokale Videodateien, nicht die Videos selbst. */
  videoHandles!: Table<VideoHandle, string>;

  constructor() {
    super("tvrscouter");
    this.version(1).stores({
      teams: "id",
      matches: "id",
      videoHandles: "matchId"
    });
  }
}

export const db = new ScouterDb();
