<template>
  <q-btn-dropdown flat no-caps :icon="icon" :label="label">
    <q-list style="min-width: 300px">
      <q-item>
        <q-item-section>
          <q-item-label>
            {{
              backup.folder
                ? t("backup.autoOn", { folder: backup.folder })
                : t("backup.autoOff")
            }}
          </q-item-label>
          <q-item-label caption>{{ lastText }}</q-item-label>
          <q-item-label v-if="!backup.supported" caption>
            {{ t("backup.unsupported") }}
          </q-item-label>
        </q-item-section>
      </q-item>
      <q-separator />
      <template v-if="backup.supported">
        <q-item v-close-popup clickable @click="chooseFolder">
          <q-item-section>
            {{ t(backup.folder ? "backup.changeFolder" : "backup.setup") }}
          </q-item-section>
        </q-item>
        <q-item
          v-if="backup.folder"
          v-close-popup
          clickable
          @click="backup.disable()"
        >
          <q-item-section>{{ t("backup.disable") }}</q-item-section>
        </q-item>
        <q-separator />
      </template>
      <q-item v-close-popup clickable @click="backup.exportManually()">
        <q-item-section>{{ t("backup.export") }}</q-item-section>
      </q-item>
      <q-item v-close-popup clickable @click="input?.click()">
        <q-item-section>{{ t("backup.import") }}</q-item-section>
      </q-item>
    </q-list>
  </q-btn-dropdown>
  <input
    ref="input"
    type="file"
    accept=".json,application/json"
    hidden
    @change="importBackup"
  />
</template>

<script setup lang="ts">
import { computed, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import { date, useQuasar } from "quasar";
import { useBackupActions } from "@/composables/useBackupActions";
import { useBackupStore } from "@/stores/backup";
import { useDataStore } from "@/stores/data";
import { parseBackup } from "@/domain/backup";
import { planImport, type ImportPlan } from "@/domain/importPlan";

const { t } = useI18n();
const $q = useQuasar();
const data = useDataStore();
const backup = useBackupStore();
const { chooseFolder } = useBackupActions();
const input = useTemplateRef<HTMLInputElement>("input");

const icon = computed(() => {
  if (backup.status === "off") return "save";
  return backup.status === "ok" ? "check_circle" : "warning";
});
const label = computed(() => {
  if (backup.status === "off") return t("backup.menu");
  return backup.status === "ok" ? t("backup.active") : t("backup.paused");
});

const lastText = computed(() => {
  if (backup.lastAt === null) return t("backup.never");
  const time = date.formatDate(backup.lastAt, "HH:mm");
  const today = date.isSameDate(backup.lastAt, Date.now(), "day");
  return t("backup.last", {
    time: today
      ? t("backup.today", { time })
      : `${date.formatDate(backup.lastAt, "DD.MM.YYYY")}, ${time}`
  });
});

async function importBackup() {
  const file = input.value?.files?.[0];
  if (!file || !input.value) return;
  const content = parseBackup(await file.text());
  input.value.value = "";
  if (!content) {
    $q.notify({ type: "negative", message: t("backup.invalid") });
    return;
  }
  const teams = planImport(data.teams, content.teams);
  const matches = planImport(data.matches, content.matches);
  const competitions = planImport(data.competitions, content.competitions);
  const persons = planImport(data.persons, content.persons);
  const playlists = planImport(data.playlists, content.playlists);
  type Key = "added" | "newer" | "conflicts";
  const count = (key: Key) => ({
    teams: teams[key].length,
    matches: matches[key].length,
    competitions: competitions[key].length,
    persons: persons[key].length,
    playlists: playlists[key].length
  });
  const total = (key: Key) =>
    teams[key].length +
    matches[key].length +
    competitions[key].length +
    persons[key].length +
    playlists[key].length;
  if (!total("added") && !total("newer") && !total("conflicts")) {
    $q.notify({ type: "positive", message: t("backup.upToDate") });
    return;
  }

  const apply = async (replace: boolean) => {
    const pick = <T>(plan: ImportPlan<T>) => [
      ...plan.added,
      ...plan.newer,
      ...(replace ? plan.conflicts : [])
    ];
    const overwrites =
      total("newer") > 0 || (replace && total("conflicts") > 0);
    // Ohne Ordner landet der bisherige Stand als Datei bei den Downloads.
    const safe =
      (await backup.snapshot()) ||
      !overwrites ||
      (await backup.exportManually());
    if (!safe) {
      $q.notify({ type: "negative", message: t("backup.snapshotFailed") });
      return;
    }
    const done = await data.importEntries({
      teams: pick(teams),
      matches: pick(matches),
      competitions: pick(competitions),
      persons: pick(persons),
      playlists: pick(playlists)
    });
    if (done) {
      $q.notify({ type: "positive", message: t("backup.done") });
    }
  };

  const lines = (["added", "newer", "conflicts"] as const)
    .filter(key => total(key) > 0)
    .map(key => t(`backup.plan.${key}`, count(key)));
  $q.dialog({
    title: t("backup.import"),
    message: lines.join(" "),
    cancel: true,
    ...(total("conflicts")
      ? {
          options: {
            type: "radio" as const,
            model: "keep",
            items: [
              { label: t("backup.keep"), value: "keep" },
              { label: t("backup.replace"), value: "replace" }
            ]
          }
        }
      : {})
  }).onOk((choice?: string) => void apply(choice === "replace"));
}
</script>
