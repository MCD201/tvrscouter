import { Notify } from "quasar";
import { defineStore } from "pinia";
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { db } from "@/db";
import { ConflictError, syncedTable } from "@/db/syncedTable";
import type { BackupContent } from "@/domain/backup";
import { disciplineOf } from "@/domain/rules";
import type { Competition, Discipline, Match, Team } from "@/domain/types";

interface Change {
  table: "teams" | "matches" | "competitions" | "all";
  id?: string;
}

export const useDataStore = defineStore("data", () => {
  const { t } = useI18n({ useScope: "global" });
  const teams = ref<Team[]>([]);
  const matches = ref<Match[]>([]);
  const competitions = ref<Competition[]>([]);
  const competitionsFor = (discipline: Discipline) =>
    competitions.value
      .filter(c => disciplineOf(c) === discipline)
      .sort((a, b) => a.name.localeCompare(b.name, "de"));
  /** Steigt mit jeder gespeicherten Änderung, Auslöser der Sicherung. */
  const revision = ref(0);
  const tables = {
    teams: syncedTable(db.teams, teams),
    matches: syncedTable(db.matches, matches),
    competitions: syncedTable(db.competitions, competitions)
  };
  let loading: Promise<unknown> | null = null;

  const reload = () =>
    Promise.all(Object.values(tables).map(table => table.load()));

  // Hält andere Tabs aktuell, damit Konflikte gar nicht erst entstehen.
  const channel = new BroadcastChannel("tvrscouter");
  channel.addEventListener("message", (message: MessageEvent<Change>) => {
    const { table, id } = message.data;
    const update =
      table === "all" || !id ? reload() : tables[table].refresh(id);
    update.catch(console.error);
  });

  async function load(): Promise<void> {
    loading ??= reload();
    await loading;
  }

  async function persist(
    change: Change,
    write: () => Promise<unknown>
  ): Promise<boolean> {
    try {
      await write();
      revision.value++;
      channel.postMessage(change);
      return true;
    } catch (error) {
      if (error instanceof ConflictError) {
        Notify.create({
          type: "warning",
          message: t("common.conflict"),
          timeout: 8000,
          group: "conflict"
        });
      } else {
        console.error(error);
        Notify.create({ type: "negative", message: t("common.saveFailed") });
      }
      return false;
    }
  }

  const saveTeam = (team: Team) =>
    persist({ table: "teams", id: team.id }, () => tables.teams.save(team));

  const saveMatch = (match: Match) =>
    persist({ table: "matches", id: match.id }, () =>
      tables.matches.save(match)
    );

  const saveCompetition = (competition: Competition) =>
    persist({ table: "competitions", id: competition.id }, () =>
      tables.competitions.save(competition)
    );

  /** Betroffene Spiele behalten die Kennung und gelten als ohne Wettbewerb. */
  const deleteCompetition = (id: string) =>
    persist({ table: "competitions", id }, () =>
      tables.competitions.remove(id)
    );

  const deleteTeam = (id: string) =>
    persist({ table: "teams", id }, () => tables.teams.remove(id));

  const deleteMatch = (id: string) =>
    persist({ table: "matches", id }, async () => {
      await tables.matches.remove(id);
      await db.videoHandles.delete(id);
    });

  /** Schreibt genau diese Einträge, ohne nach neueren Ständen zu fragen. */
  const importEntries = (content: BackupContent) =>
    persist({ table: "all" }, async () => {
      // Ohne Zeitstempel (ältere Version) bliebe der Austausch unbemerkt.
      const now = Date.now();
      for (const entry of [
        ...content.teams,
        ...content.matches,
        ...content.competitions
      ])
        entry.updatedAt ??= now;
      await db.transaction(
        "rw",
        db.teams,
        db.matches,
        db.competitions,
        async () => {
          await db.teams.bulkPut(content.teams);
          await db.matches.bulkPut(content.matches);
          await db.competitions.bulkPut(content.competitions);
        }
      );
      await reload();
    });

  return {
    teams,
    matches,
    competitions,
    competitionsFor,
    revision,
    load,
    saveTeam,
    saveMatch,
    saveCompetition,
    deleteCompetition,
    deleteTeam,
    deleteMatch,
    importEntries
  };
});
