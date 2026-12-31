<template>
  <q-dialog v-model="open" @before-show="reset">
    <q-card style="width: 480px; max-width: 95vw">
      <q-form @submit="save">
        <q-card-section class="text-h6">
          {{ t("playlists.addTitle", { n: actions.length }) }}
        </q-card-section>
        <q-card-section class="q-gutter-y-md q-pt-none">
          <q-select
            v-if="lists.length"
            v-model="target"
            outlined
            emit-value
            map-options
            :options="options"
            :label="t('playlists.playlist')"
          />
          <q-input
            v-if="target === null"
            v-model="name"
            outlined
            autofocus
            :label="t('playlists.newName')"
          />
          <q-input
            v-if="actions.length === 1"
            v-model="note"
            outlined
            autogrow
            :label="t('playlists.note')"
          />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn v-close-popup flat no-caps :label="t('common.cancel')" />
          <q-btn
            color="primary"
            no-caps
            type="submit"
            :disable="target === null && !name.trim()"
            :label="t('playlists.add')"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { uid, useQuasar } from "quasar";
import { useDataStore } from "@/stores/data";
import { addClips } from "@/domain/playlists";
import { disciplineOf } from "@/domain/rules";
import type { ActionEvent, Match, Playlist } from "@/domain/types";

const props = defineProps<{
  match: Match;
  actions: readonly ActionEvent[];
  before: number;
  after: number;
}>();
const open = defineModel<boolean>({ required: true });
const { t } = useI18n();
const $q = useQuasar();
const data = useDataStore();

/** Ziel, null für eine neue Playlist. Bleibt für den nächsten Clip gewählt. */
const target = ref<string | null>(null);
const name = ref("");
const note = ref("");

const lists = computed(() => data.playlistsFor(disciplineOf(props.match)));
const options = computed(() => [
  ...lists.value.map(p => ({ label: p.name, value: p.id as string | null })),
  { label: t("playlists.new"), value: null }
]);

function reset() {
  name.value = "";
  note.value = "";
  if (!lists.value.some(p => p.id === target.value)) {
    target.value = lists.value[0]?.id ?? null;
  }
}

async function save() {
  const playlist: Playlist = lists.value.find(p => p.id === target.value) ?? {
    id: uid(),
    discipline: disciplineOf(props.match),
    name: name.value.trim(),
    clips: []
  };
  const next = addClips(
    playlist,
    props.actions.map(action => ({
      id: uid(),
      matchId: props.match.id,
      eventId: action.id,
      note: props.actions.length === 1 ? note.value.trim() : "",
      before: props.before,
      after: props.after
    }))
  );
  const added = next.clips.length - playlist.clips.length;
  if (added && !(await data.savePlaylist(next))) return;
  if (added) target.value = next.id;
  open.value = false;
  const skipped = props.actions.length - added;
  $q.notify({
    type: added ? "positive" : "info",
    message: [
      ...(added ? [t("playlists.added", { n: added, name: next.name })] : []),
      ...(skipped ? [t("playlists.skipped", { n: skipped })] : [])
    ].join(" ")
  });
}
</script>
