<template>
  <p v-if="rows.length === 0" class="text-grey-8 q-pa-sm q-mb-none">
    {{ t("scout.emptyLog") }}
  </p>
  <q-list dense separator>
    <template v-for="{ event, context } in rows" :key="event.id">
      <q-item
        v-if="insertion?.afterId === event.id"
        class="bg-primary text-white"
      >
        <q-item-section>{{ t("scout.insertHere") }}</q-item-section>
      </q-item>
      <q-item
        :clickable="event.videoTime !== null"
        @click="event.videoTime !== null && $emit('seek', event.videoTime)"
      >
        <q-item-section side class="time">
          {{ event.videoTime === null ? "–" : formatTime(event.videoTime) }}
        </q-item-section>
        <q-item-section>
          <q-item-label>
            <span class="text-grey-8 q-mr-xs">{{
              match.teams[event.side].name
            }}</span>
            <template v-if="event.type === 'action'">
              {{ playerLabel(match, event.side, event.playerId) }} ·
              {{ t(`skill.${event.skill}`) }}
              <q-badge :color="qualityColor(event.skill, event.quality)">
                {{ qualityLabel(event.skill, event.quality) }}
              </q-badge>
              <span
                v-if="event.startZone || event.endZone"
                class="text-grey-8 q-ml-xs"
              >
                {{ event.startZone ?? "–" }}→{{ event.endZone ?? "–" }}
              </span>
            </template>
            <template v-else-if="event.type === 'point'">
              {{ t("scout.pointEvent") }}
            </template>
            <template v-else>
              {{ t("scout.substitution") }}:
              {{
                t("scout.subEvent", {
                  out: playerLabel(match, event.side, event.outId),
                  in: playerLabel(match, event.side, event.inId)
                })
              }}
            </template>
          </q-item-label>
        </q-item-section>
        <q-item-section side>
          {{ context?.scoreAfter.home }}:{{ context?.scoreAfter.away }}
        </q-item-section>
        <q-item-section side>
          <div class="row no-wrap">
            <q-btn
              flat
              round
              dense
              size="sm"
              icon="playlist_add"
              :aria-label="t('scout.insertAfter')"
              @click.stop="$emit('insert', event.id)"
            >
              <q-tooltip>{{ t("scout.insertAfter") }}</q-tooltip>
            </q-btn>
            <q-btn
              v-if="event.live && match.video"
              flat
              round
              dense
              size="sm"
              icon="link"
              :aria-label="t('scout.sync')"
              @click.stop="$emit('sync', event.id)"
            >
              <q-tooltip>{{ t("scout.sync") }}</q-tooltip>
            </q-btn>
            <q-btn
              v-if="event.type === 'action'"
              flat
              round
              dense
              size="sm"
              icon="edit"
              :aria-label="t('common.edit')"
              @click.stop="$emit('edit', event)"
            />
            <q-btn
              flat
              round
              dense
              size="sm"
              icon="delete"
              :aria-label="t('common.delete')"
              @click.stop="$emit('remove', event.id)"
            />
          </div>
        </q-item-section>
      </q-item>
    </template>
    <q-item
      v-if="insertion && !insertion.afterId"
      class="bg-primary text-white"
    >
      <q-item-section>{{ t("scout.insertHere") }}</q-item-section>
    </q-item>
    <q-item v-else clickable @click="$emit('insert', null)">
      <q-item-section class="text-primary">
        {{ t("scout.insertStart") }}
      </q-item-section>
    </q-item>
  </q-list>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { qualityColor, useLabels } from "@/composables/useLabels";
import type { InsertPoint } from "@/domain/insert";
import type { MatchState } from "@/domain/rally";
import type { ActionEvent, Match } from "@/domain/types";
import { formatTime } from "@/domain/video";

const props = defineProps<{
  match: Match;
  state: MatchState;
  set: number;
  /** Stelle in diesem Satz, an der gerade nachgetragen wird. */
  insertion: InsertPoint | null;
}>();
defineEmits<{
  seek: [time: number];
  sync: [id: string];
  edit: [action: ActionEvent];
  remove: [id: string];
  /** Eintrag davor, null für den Satzanfang. */
  insert: [afterId: string | null];
}>();
const { t, qualityLabel, playerLabel } = useLabels();

/** Neueste zuerst. */
const rows = computed(() =>
  props.match.events
    .filter(e => e.set === props.set)
    .map(event => ({ event, context: props.state.contexts.get(event.id) }))
    .reverse()
);
</script>

<style scoped>
.time {
  min-width: 52px;
  font-variant-numeric: tabular-nums;
}
</style>
