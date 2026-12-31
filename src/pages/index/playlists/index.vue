<template>
  <q-page padding class="page">
    <div class="row items-center q-mb-md">
      <h1 class="text-h5 q-my-none">{{ t("playlists.title") }}</h1>
      <q-space />
      <q-btn
        color="primary"
        no-caps
        icon="add"
        :label="t('playlists.create')"
        @click="edit(null)"
      />
    </div>

    <p v-if="!lists.length" class="text-grey-8">{{ t("playlists.empty") }}</p>
    <q-list v-else bordered separator>
      <q-item
        v-for="playlist in lists"
        :key="playlist.id"
        :to="`/playlists/${playlist.id}`"
      >
        <q-item-section>
          <q-item-label class="text-subtitle1">{{
            playlist.name
          }}</q-item-label>
          <q-item-label caption>
            {{ t("analysis.clipCount", { n: playlist.clips.length }) }}
          </q-item-label>
        </q-item-section>
        <q-item-section side>
          <div class="row q-gutter-xs">
            <q-btn
              flat
              round
              icon="edit"
              :aria-label="t('playlists.rename')"
              @click.stop.prevent="edit(playlist)"
            />
            <q-btn
              flat
              round
              icon="delete"
              :aria-label="t('common.delete')"
              @click.stop.prevent="remove(playlist)"
            />
          </div>
        </q-item-section>
      </q-item>
    </q-list>
  </q-page>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { uid, useQuasar } from "quasar";
import { discipline } from "@/composables/discipline";
import { useDataStore } from "@/stores/data";
import type { Playlist } from "@/domain/types";

const { t } = useI18n();
const $q = useQuasar();
const data = useDataStore();

const lists = computed(() => data.playlistsFor(discipline.value));

function edit(playlist: Playlist | null) {
  $q.dialog({
    title: t(playlist ? "playlists.rename" : "playlists.create"),
    prompt: {
      model: playlist?.name ?? "",
      label: t("playlists.name"),
      isValid: value => !!value.trim()
    },
    cancel: true
  }).onOk((value: string) => {
    const base = playlist ?? {
      id: uid(),
      discipline: discipline.value,
      clips: []
    };
    void data.savePlaylist({ ...base, name: value.trim() });
  });
}

function remove(playlist: Playlist) {
  $q.dialog({
    message: t("playlists.deleteConfirm", { name: playlist.name }),
    cancel: true
  }).onOk(() => void data.deletePlaylist(playlist.id));
}
</script>
