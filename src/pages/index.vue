<template>
  <q-layout view="hHh lpR fFf">
    <q-header elevated class="print-hide">
      <q-toolbar>
        <q-toolbar-title shrink>TVRScouter</q-toolbar-title>
        <q-btn-toggle
          v-if="ready"
          :model-value="discipline"
          class="q-mr-md"
          dense
          no-caps
          unelevated
          padding="4px 14px"
          color="primary-deep"
          text-color="white"
          toggle-color="white"
          toggle-text-color="primary"
          :options="
            DISCIPLINES.map(value => ({
              value,
              label: t(`discipline.${value}`)
            }))
          "
          @update:model-value="selectDiscipline"
        />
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
          <q-route-tab
            to="/playlists"
            icon="playlist_play"
            :label="t('nav.playlists')"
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
import { computed, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { useQuasar } from "quasar";
import BackupBanner from "@/components/BackupBanner.vue";
import BackupMenu from "@/components/BackupMenu.vue";
import { useBackupStore } from "@/stores/backup";
import { useDataStore } from "@/stores/data";
import { onUpdateAvailable } from "@/composables/appUpdate";
import {
  discipline,
  initDiscipline,
  setDiscipline
} from "@/composables/discipline";
import { disciplineOf, RULES } from "@/domain/rules";
import type { Discipline } from "@/domain/types";

const { t } = useI18n();
const $q = useQuasar();
const data = useDataStore();
const backup = useBackupStore();
const ready = ref(false);
const route = useRoute();
const router = useRouter();

const DISCIPLINES = Object.keys(RULES) as Discipline[];

/** Spiel oder Playlist der offenen Seite, null auf den Übersichten. */
const openEntry = computed(() => {
  const id = "id" in route.params ? route.params.id : null;
  return (
    data.matches.find(m => m.id === id) ??
    data.playlists.find(p => p.id === id) ??
    null
  );
});

// Ein direkt geöffneter Eintrag bestimmt den Bereich.
watch(
  () => (ready.value ? openEntry.value?.id : undefined),
  () => {
    if (ready.value && openEntry.value) {
      setDiscipline(disciplineOf(openEntry.value));
    }
  }
);

async function selectDiscipline(value: Discipline) {
  // Der offene Eintrag gehört zum anderen Bereich.
  if (route.path.startsWith("/matches/")) await router.push("/");
  if (route.path.startsWith("/playlists/")) await router.push("/playlists");
  setDiscipline(value);
}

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
  initDiscipline(data.matches);
  ready.value = true;
  await backup.init();
  // Ohne Zusage darf der Browser lokale Daten bei Platzmangel löschen.
  await navigator.storage?.persist?.();
});
</script>
