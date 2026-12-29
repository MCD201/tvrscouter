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
      <section v-if="part.table.rows.length" class="part">
        <h2 class="text-subtitle1 q-my-xs">
          {{ match.teams[part.side].name }}
        </h2>
        <PlayerTable :data="part.table" />
      </section>
      <section v-if="part.table.total.attack.total" class="part">
        <h2 class="text-subtitle1 q-my-xs">
          {{ match.teams[part.side].name }} · {{ t("analysis.attack") }}
        </h2>
        <AttackTable :entries="part.entries" :set="set" />
      </section>
      <section
        v-if="hasSideOutData(sideOutRows(part.entries, set))"
        class="part"
      >
        <h2 class="text-subtitle1 q-my-xs">
          {{ match.teams[part.side].name }} · {{ t(sideOutTitle) }}
        </h2>
        <SideOutTable :entries="part.entries" :set="set" />
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import AttackTable from "./AttackTable.vue";
import PlayerTable from "./PlayerTable.vue";
import SideOutTable from "./SideOutTable.vue";
import { formatDate, useLabels } from "@/composables/useLabels";
import type { MatchState } from "@/domain/rally";
import { isBeach } from "@/domain/rules";
import { hasSideOutData, sideOutRows } from "@/domain/season";
import { matchTable } from "@/domain/stats";
import { SIDES } from "@/domain/types";
import type { Match } from "@/domain/types";

/** Druckansicht mit beiden Teams, soweit sie erfasst wurden. */
const props = defineProps<{
  match: Match;
  state: MatchState;
  set: number | null;
}>();
const { t } = useLabels();

const sideOutTitle = computed(() =>
  isBeach(props.match) ? "analysis.sideOut" : "analysis.rotation"
);
const parts = computed(() =>
  SIDES.map(side => ({
    side,
    entries: [{ match: props.match, side, state: props.state }],
    table: matchTable(props.match, side, props.set)
  }))
);
</script>

<style scoped>
.part {
  margin-bottom: 12px;
  break-inside: avoid;
}
</style>
