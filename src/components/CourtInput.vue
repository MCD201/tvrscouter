<template>
  <div>
    <div class="row items-center no-wrap text-caption">
      <div class="col ellipsis">{{ names[0] }}</div>
      <q-btn
        v-if="swappable"
        flat
        dense
        no-caps
        size="sm"
        color="primary"
        icon="swap_horiz"
        :label="t('scout.swapSides')"
        @click="$emit('swap')"
      />
      <div class="col ellipsis text-right">{{ names[1] }}</div>
    </div>
    <CourtMap
      interactive
      :flipped="flipped"
      :start="start"
      :end="end"
      @pick="(role, zone) => $emit('pick', role, zone)"
    />
    <div class="text-caption text-center">
      {{
        start || end
          ? t("scout.zones", { start: start ?? "–", end: end ?? "–" })
          : t(flipped ? "scout.zonesHintFlipped" : "scout.zonesHint")
      }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import CourtMap from "./CourtMap.vue";
import type { ZoneRole } from "@/domain/court";
import type { Match, Side, Zone } from "@/domain/types";

/** Eingabe der Zonen, mit beiden Teams auf derselben Seite wie im Video. */
const props = defineProps<{
  match: Match;
  /** Team, das aufschlägt oder angreift. */
  side: Side;
  homeRight: boolean;
  start?: Zone | undefined;
  end?: Zone | undefined;
  swappable?: boolean;
}>();
defineEmits<{ pick: [role: ZoneRole, zone: Zone]; swap: [] }>();
const { t } = useI18n();

const flipped = computed(() => (props.side === "home") === props.homeRight);
const names = computed(() => {
  const { home, away } = props.match.teams;
  return props.homeRight ? [away.name, home.name] : [home.name, away.name];
});
</script>
