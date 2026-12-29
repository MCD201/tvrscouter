<template>
  <q-card flat bordered>
    <div class="row items-center q-gutter-sm q-pa-sm">
      <q-btn
        color="primary"
        no-caps
        :icon="active === null ? 'play_arrow' : 'stop'"
        :label="active === null ? t('analysis.playAll') : t('analysis.stop')"
        :disable="!clips.length || !match.video"
        @click="active === null ? start(0, true) : stop()"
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
    </div>
    <q-separator />
    <p v-if="!actions.length" class="q-pa-sm q-mb-none text-grey-8">
      {{ t("analysis.empty") }}
    </p>
    <q-list v-else dense separator class="clips">
      <q-item
        v-for="action in actions"
        :key="action.id"
        :clickable="action.videoTime !== null"
        :active="action.id === active"
        active-class="bg-primary-soft text-black"
        @click="startAction(action)"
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
      </q-item>
    </q-list>
  </q-card>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { qualityColor, useLabels } from "@/composables/useLabels";
import type { ActionEvent, Match } from "@/domain/types";
import { formatTime } from "@/domain/video";

const props = defineProps<{
  match: Match;
  actions: ActionEvent[];
  player: {
    getTime(): number | null;
    hasEnded(): boolean;
    seek(time: number): void;
    play(): void;
    pause(): void;
  } | null;
}>();
const { t, qualityLabel, playerLabel } = useLabels();

const before = ref(3);
const after = ref(5);
const active = ref<string | null>(null);
let timer: ReturnType<typeof setInterval> | undefined;

const clips = computed(() =>
  props.actions.flatMap(a =>
    a.videoTime === null ? [] : [{ id: a.id, time: a.videoTime }]
  )
);

watch(() => clips.value.map(c => c.id).join(), stop);
onBeforeUnmount(() => clearInterval(timer));

function startAction(action: ActionEvent) {
  const index = clips.value.findIndex(c => c.id === action.id);
  if (index >= 0) start(index, false);
}

function start(index: number, continuous: boolean) {
  clearInterval(timer);
  const clip = clips.value[index];
  if (!clip || !props.player || props.player.getTime() === null) {
    stop();
    return;
  }
  active.value = clip.id;
  const from = Math.max(0, clip.time - (before.value || 0));
  const until = clip.time + (after.value || 1);
  props.player.seek(from);
  props.player.play();

  let arrived = false;
  timer = setInterval(() => {
    const time = props.player?.getTime() ?? null;
    if (time === null) return;
    // Direkt nach dem Springen kann noch die alte Position gemeldet werden.
    arrived ||= time >= from - 1 && time < until;
    if (arrived && (time >= until || props.player?.hasEnded())) {
      if (continuous && index + 1 < clips.value.length) {
        start(index + 1, true);
      } else {
        props.player?.pause();
        stop();
      }
    }
  }, 200);
}

function stop() {
  clearInterval(timer);
  if (active.value !== null) props.player?.pause();
  active.value = null;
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
