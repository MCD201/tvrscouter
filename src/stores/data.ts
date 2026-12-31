import { Notify } from "quasar";
import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { db } from "@/db";
import { ConflictError, syncedTable } from "@/db/syncedTable";
import type { BackupContent } from "@/domain/backup";
import { disciplineOf, isBeach, pairName } from "@/domain/rules";
import { listPeople, personEntry, type PersonInfo } from "@/domain/people";
import type {
  Competition,
  Discipline,
  Match,
  Person,
  Playlist,
  Team
} from "@/domain/types";

interface Change {
  table: "teams" | "matches" | "competitions" | "persons" | "playlists" | "all";
  id?: string;
}

export const useDataStore = defineStore("data", () => {
  const { t } = useI18n({ useScope: "global" });
  const teams = ref<Team[]>([]);
  const matches = ref<Match[]>([]);
  const competitions = ref<Competition[]>([]);
  const persons = ref<Person[]>([]);
  const playlists = ref<Playlist[]>([]);
  /** Personen im Beach, über alle Paarungen hinweg. */
  const people = computed(() =>
    listPeople(persons.value, teams.value, matches.value)
  );
  const competitionsFor = (discipline: Discipline) =>
    competitions.value
      .filter(c => disciplineOf(c) === discipline)
      .sort((a, b) => a.name.localeCompare(b.name, "de"));
  const playlistsFor = (discipline: Discipline) =>
    playlists.value
      .filter(p => p.discipline === discipline)
      .sort((a, b) => a.name.localeCompare(b.name, "de"));
  /** Steigt mit jeder gespeicherten Änderung, Auslöser der Sicherung. */
  const revision = ref(0);
  const tables = {
    teams: syncedTable(db.teams, teams),
    matches: syncedTable(db.matches, matches),
    competitions: syncedTable(db.competitions, competitions),
    persons: syncedTable(db.persons, persons),
    playlists: syncedTable(db.playlists, playlists)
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

  const savePerson = (person: Person) =>
    persist({ table: "persons", id: person.id }, () =>
      tables.persons.save(person)
    );

  const savePlaylist = (playlist: Playlist) =>
    persist({ table: "playlists", id: playlist.id }, () =>
      tables.playlists.save(playlist)
    );

  const deletePlaylist = (id: string) =>
    persist({ table: "playlists", id }, () => tables.playlists.remove(id));

  /** Benennt eine Person um, auch in ihren Teams. Spiele behalten ihre Kopie. */
  async function renamePerson(info: PersonInfo, name: string) {
    if (!(await savePerson({ ...personEntry(info), name }))) return false;
    for (const team of teams.value.filter(isBeach)) {
      if (!team.players.some(p => info.ids.includes(p.id) && p.name !== name)) {
        continue;
      }
      const players = team.players.map(p =>
        info.ids.includes(p.id) ? { ...p, name } : p
      );
      const automatic = team.name === pairName(team.players);
      const next = {
        ...team,
        players,
        name: automatic ? pairName(players) : team.name
      };
      if (!(await saveTeam(next))) return false;
    }
    return true;
  }

  async function deletePerson(info: PersonInfo) {
    for (const id of info.ids) {
      if (!persons.value.some(p => p.id === id)) continue;
      const done = await persist({ table: "persons", id }, () =>
        tables.persons.remove(id)
      );
      if (!done) return;
    }
  }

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
        ...content.competitions,
        ...content.persons,
        ...content.playlists
      ])
        entry.updatedAt ??= now;
      await db.transaction(
        "rw",
        db.teams,
        db.matches,
        db.competitions,
        db.persons,
        db.playlists,
        async () => {
          await db.teams.bulkPut(content.teams);
          await db.matches.bulkPut(content.matches);
          await db.competitions.bulkPut(content.competitions);
          await db.persons.bulkPut(content.persons);
          await db.playlists.bulkPut(content.playlists);
        }
      );
      await reload();
    });

  return {
    teams,
    matches,
    competitions,
    persons,
    people,
    playlists,
    competitionsFor,
    playlistsFor,
    revision,
    load,
    saveTeam,
    saveMatch,
    saveCompetition,
    deleteCompetition,
    savePerson,
    savePlaylist,
    deletePlaylist,
    renamePerson,
    deletePerson,
    deleteTeam,
    deleteMatch,
    importEntries
  };
});
