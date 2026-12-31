<template>
  <q-card flat bordered>
    <div class="row items-center q-gutter-sm q-pa-sm">
      <q-btn
        color="primary"
        no-caps
        :icon="active === null ? 'play_arrow' : 'stop'"
        :label="active === null ? t('analysis.playAll') : t('analysis.stop')"
        :disable="!clips.length"
        @click="active === null ? start(clips[0]?.id, true) : stop()"
      />
      <q-input
        v-model.number="before"
        class="seconds"
        dense
        outlined
        type="number"
        min="0"
        :label="t('analysis.before')"
      />
      <q-input
        v-model.number="after"
        class="seconds"
        dense
        outlined
        type="number"
        min="1"
        :label="t('analysis.after')"
      />
      <span>{{ t("analysis.clipCount", { n: clips.length }) }}</span>
      <q-space />
      <q-btn
        flat
        no-caps
        color="primary"
        icon="playlist_add"
        :disable="!actions.length"
        :label="t('playlists.addAll')"
        @click="add(actions)"
      />
    </div>
    <q-separator />
    <p v-if="!actions.length" class="q-pa-sm q-mb-none text-grey-8">
      {{ t("analysis.empty") }}
    </p>
    <q-list v-else dense separator class="clips">
      <q-item
        v-for="action in actions"
        :key="action.id"
        :clickable="!!match.video && action.videoTime !== null"
        :active="action.id === active"
        active-class="bg-primary-soft text-black"
        @click="start(action.id, false)"
      >
        <q-item-section side>
          {{
            action.videoTime === null
              ? t("analysis.noTime")
              : formatTime(action.videoTime)
          }}
        </q-item-section>
        <q-item-section>
          {{ playerLabel(match, action.side, action.playerId) }} ·
          {{ t(`skill.${action.skill}`) }}
        </q-item-section>
        <q-item-section side>
          <q-badge :color="qualityColor(action.skill, action.quality)">
            {{ qualityLabel(action.skill, action.quality) }}
          </q-badge>
        </q-item-section>
        <q-item-section side>
          {{ t("set.label", { n: action.set }) }}
        </q-item-section>
        <q-item-section side>
          <q-btn
            flat
            round
            dense
            size="sm"
            icon="playlist_add"
            :aria-label="t('playlists.addOne')"
            @click.stop="add([action])"
          />
        </q-item-section>
      </q-item>
    </q-list>
    <AddToPlaylistDialog
      v-model="adding"
      :match="match"
      :actions="toAdd"
      :before="seconds.before"
      :after="seconds.after"
    />
  </q-card>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import AddToPlaylistDialog from "./AddToPlaylistDialog.vue";
import {
  useClipPlayback,
  type ClipPlayer
} from "@/composables/useClipPlayback";
import { qualityColor, useLabels } from "@/composables/useLabels";
import { clipRange } from "@/domain/playlists";
import type { ActionEvent, Match } from "@/domain/types";
import { formatTime } from "@/domain/video";

const props = defineProps<{
  match: Match;
  actions: ActionEvent[];
  player: ClipPlayer | null;
}>();
const { t, qualityLabel, playerLabel } = useLabels();

const before = ref(3);
const after = ref(5);
/** Geleerte Felder liefern einen leeren Text. */
const seconds = computed(() => ({
  before: Math.max(0, Number(before.value) || 0),
  after: Math.max(1, Number(after.value) || 1)
}));

const clips = computed(() =>
  props.match.video
    ? props.actions.flatMap(a =>
        a.videoTime === null
          ? []
          : [
              {
                id: a.id,
                ...clipRange(
                  a.videoTime,
                  seconds.value.before,
                  seconds.value.after
                )
              }
            ]
      )
    : []
);
const { active, start, stop } = useClipPlayback(
  () => clips.value,
  () => props.player
);
watch(() => clips.value.map(c => c.id).join(), stop);

const adding = ref(false);
const toAdd = ref<ActionEvent[]>([]);
function add(actions: ActionEvent[]) {
  toAdd.value = actions;
  adding.value = true;
}
</script>

<style scoped>
.seconds {
  width: 100px;
}
.clips {
  max-height: 60vh;
  overflow-y: auto;
}
</style>
