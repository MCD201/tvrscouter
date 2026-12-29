<template>
  <q-layout view="hHh lpR fFf">
    <q-header elevated>
      <q-toolbar>
        <q-toolbar-title shrink>TVRScouter</q-toolbar-title>
        <q-tabs no-caps shrink inline-label>
          <q-route-tab
            to="/"
            exact
            icon="sports_volleyball"
            :label="t('nav.matches')"
          />
          <q-route-tab to="/teams" icon="groups" :label="t('nav.teams')" />
        </q-tabs>
        <q-space />
        <q-btn-dropdown flat no-caps icon="save" :label="t('backup.menu')">
          <q-list>
            <q-item v-close-popup clickable @click="exportBackup">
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
      </q-toolbar>
    </q-header>

    <q-page-container>
      <router-view v-if="ready" />
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import { exportFile, useQuasar } from "quasar";
import { useDataStore } from "@/stores/data";
import { onUpdateAvailable } from "@/composables/appUpdate";
import { createBackup, parseBackup } from "@/domain/backup";

const { t } = useI18n();
const $q = useQuasar();
const data = useDataStore();
const ready = ref(false);
onUpdateAvailable(apply => {
  $q.notify({
    message: t("update.available"),
    timeout: 0,
    position: "top",
    actions: [
      {
        label: t("update.reload"),
        color: "yellow",
        noCaps: true,
        handler: apply
      },
      { label: t("update.later"), color: "white", noCaps: true }
    ]
  });
});

const input = useTemplateRef<HTMLInputElement>("input");

onMounted(async () => {
  await data.load();
  ready.value = true;
  // Ohne Zusage darf der Browser lokale Daten bei Platzmangel löschen.
  await navigator.storage?.persist?.();
});

function exportBackup() {
  const backup = createBackup(data.teams, data.matches);
  exportFile(
    `tvrscouter-${backup.exportedAt.slice(0, 10)}.json`,
    JSON.stringify(backup),
    "application/json"
  );
}

async function importBackup() {
  const file = input.value?.files?.[0];
  if (!file || !input.value) return;
  const backup = parseBackup(await file.text());
  input.value.value = "";
  if (!backup) {
    $q.notify({ type: "negative", message: t("backup.invalid") });
    return;
  }
  $q.dialog({
    title: t("backup.import"),
    message: t("backup.confirm", {
      teams: backup.teams.length,
      matches: backup.matches.length
    }),
    cancel: true
  }).onOk(async () => {
    if (await data.importBackup(backup)) {
      $q.notify({ type: "positive", message: t("backup.done") });
    }
  });
}
</script>
