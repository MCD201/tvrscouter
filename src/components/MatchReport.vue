<template>
  <div>
    <h1 class="text-h6 q-my-none">
      {{ match.teams.home.name }} {{ state.setsWon.home }} :
      {{ state.setsWon.away }} {{ match.teams.away.name }}
    </h1>
    <p>
      {{ formatDate(match.date) }} ·
      {{ state.sets.map(s => `${s.score.home}:${s.score.away}`).join(", ") }}
      <template v-if="set"> · {{ t("set.label", { n: set }) }}</template>
    </p>
    <template v-for="part in parts" :key="part.side">
      <section v-if="part.hasPlayers" class="part">
        <h2 class="text-subtitle1 q-my-xs">
          {{ match.teams[part.side].name }}
        </h2>
        <PlayerTable
          :match="match"
          :state="state"
          :side="part.side"
          :set="set"
        />
      </section>
      <section v-if="part.hasRotation" class="part">
        <h2 class="text-subtitle1 q-my-xs">
          {{ match.teams[part.side].name }} · {{ t("analysis.rotation") }}
        </h2>
        <RotationTable :rows="part.rotation" />
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import PlayerTable from "./PlayerTable.vue";
import RotationTable from "./RotationTable.vue";
import { formatDate, useLabels } from "@/composables/useLabels";
import type { MatchState } from "@/domain/rally";
import { playerRows, rotationRows } from "@/domain/stats";
import { SIDES } from "@/domain/types";
import type { Match } from "@/domain/types";

/** Druckansicht mit beiden Teams, soweit sie erfasst wurden. */
const props = defineProps<{
  match: Match;
  state: MatchState;
  set: number | null;
}>();
const { t } = useLabels();

const parts = computed(() =>
  SIDES.map(side => {
    const rotation = rotationRows(props.state, side, props.set);
    return {
      side,
      rotation,
      hasPlayers: playerRows(props.match, side, props.set).length > 0,
      hasRotation: rotation.some(r => r.receiving + r.serving > 0)
    };
  })
);
</script>

<style scoped>
.part {
  margin-bottom: 12px;
  break-inside: avoid;
}
</style>
