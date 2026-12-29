import { Notify } from "quasar";
import { defineStore } from "pinia";
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { db } from "@/db";
import type { Backup } from "@/domain/backup";
import type { Match, Team } from "@/domain/types";

/** Entfernt Vue-Proxys, die IndexedDB nicht speichern kann. */
const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export const useDataStore = defineStore("data", () => {
  const { t } = useI18n({ useScope: "global" });
  const teams = ref<Team[]>([]);
  const matches = ref<Match[]>([]);
  /** Steigt mit jeder gespeicherten Änderung, Auslöser der Sicherung. */
  const revision = ref(0);
  let loading: Promise<void> | null = null;

  function load(): Promise<void> {
    loading ??= (async () => {
      teams.value = await db.teams.toArray();
      matches.value = await db.matches.toArray();
    })();
    return loading;
  }

  async function persist(write: () => Promise<unknown>): Promise<boolean> {
    try {
      await write();
      revision.value++;
      return true;
    } catch (error) {
      console.error(error);
      Notify.create({ type: "negative", message: t("common.saveFailed") });
      return false;
    }
  }

  function upsert<T extends { id: string }>(list: T[], item: T) {
    const index = list.findIndex(x => x.id === item.id);
    if (index < 0) list.push(item);
    else if (list[index] !== item) list[index] = item;
  }

  function saveTeam(team: Team) {
    upsert(teams.value, team);
    return persist(() => db.teams.put(plain(team)));
  }

  function saveMatch(match: Match) {
    upsert(matches.value, match);
    return persist(() => db.matches.put(plain(match)));
  }

  function deleteTeam(id: string) {
    teams.value = teams.value.filter(x => x.id !== id);
    return persist(() => db.teams.delete(id));
  }

  function deleteMatch(id: string) {
    matches.value = matches.value.filter(x => x.id !== id);
    return persist(async () => {
      await db.matches.delete(id);
      await db.videoHandles.delete(id);
    });
  }

  async function importBackup(backup: Backup): Promise<boolean> {
    const ok = await persist(() =>
      db.transaction("rw", db.teams, db.matches, async () => {
        await db.teams.bulkPut(backup.teams);
        await db.matches.bulkPut(backup.matches);
      })
    );
    if (ok) {
      loading = null;
      await load();
    }
    return ok;
  }

  return {
    teams,
    matches,
    revision,
    load,
    saveTeam,
    saveMatch,
    deleteTeam,
    deleteMatch,
    importBackup
  };
});
