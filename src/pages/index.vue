<template>
  <q-layout view="hHh lpR fFf">
    <q-header elevated class="print-hide">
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
          <q-route-tab
            to="/season"
            icon="trending_up"
            :label="t('nav.season')"
          />
        </q-tabs>
        <q-space />
        <BackupMenu />
      </q-toolbar>
    </q-header>

    <q-page-container>
      <BackupBanner />
      <router-view v-if="ready" />
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useQuasar } from "quasar";
import BackupBanner from "@/components/BackupBanner.vue";
import BackupMenu from "@/components/BackupMenu.vue";
import { useBackupStore } from "@/stores/backup";
import { useDataStore } from "@/stores/data";
import { onUpdateAvailable } from "@/composables/appUpdate";

const { t } = useI18n();
const $q = useQuasar();
const data = useDataStore();
const backup = useBackupStore();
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

onMounted(async () => {
  await data.load();
  ready.value = true;
  await backup.init();
  // Ohne Zusage darf der Browser lokale Daten bei Platzmangel löschen.
  await navigator.storage?.persist?.();
});
</script>
