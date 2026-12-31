<template>
  <q-dialog v-model="open" persistent @before-show="reset">
    <q-card style="width: 480px; max-width: 95vw">
      <q-form @submit="save">
        <q-card-section class="text-h6">
          {{ t("playlists.editClip") }}
        </q-card-section>
        <q-card-section class="q-gutter-y-md q-pt-none">
          <q-input
            v-model="note"
            outlined
            autogrow
            autofocus
            :label="t('playlists.note')"
          />
          <div class="row q-gutter-x-md">
            <q-input
              v-model.number="before"
              class="col"
              outlined
              type="number"
              min="0"
              step="any"
              :label="t('analysis.before')"
            />
            <q-input
              v-model.number="after"
              class="col"
              outlined
              type="number"
              min="1"
              step="any"
              :label="t('analysis.after')"
            />
          </div>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn v-close-popup flat no-caps :label="t('common.cancel')" />
          <q-btn
            color="primary"
            no-caps
            type="submit"
            :label="t('common.save')"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import type { PlaylistClip } from "@/domain/types";

const props = defineProps<{ clip: PlaylistClip }>();
const emit = defineEmits<{ save: [clip: PlaylistClip] }>();
const open = defineModel<boolean>({ required: true });
const { t } = useI18n();

const note = ref("");
// Ein geleertes Zahlenfeld liefert einen leeren Text.
const before = ref<number | string>(0);
const after = ref<number | string>(0);

function reset() {
  note.value = props.clip.note;
  before.value = props.clip.before;
  after.value = props.clip.after;
}

function save() {
  emit("save", {
    ...props.clip,
    note: note.value.trim(),
    before: Math.max(0, Number(before.value) || 0),
    after: Math.max(1, Number(after.value) || 1)
  });
  open.value = false;
}
</script>
