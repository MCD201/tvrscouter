<template>
  <p v-if="!hasSideOutData(rows)" class="text-grey-8">
    {{ t(beach ? "analysis.noSideOut" : "analysis.noRotation") }}
  </p>
  <div v-else>
    <q-markup-table flat bordered class="rates">
      <thead>
        <tr>
          <th class="text-left">
            {{
              t(
                personId
                  ? "season.partner"
                  : beach
                    ? "scout.player"
                    : "analysis.setterPosition"
              )
            }}
          </th>
          <th class="text-left">{{ t("analysis.sideOut") }}</th>
          <th class="text-left">{{ t("analysis.breakPoint") }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="labelOf(row)">
          <td :class="{ 'text-weight-bold': beach && !isPlayer(row) }">
            {{ labelOf(row) }}
          </td>
          <td v-for="cell in rateCells(row)" :key="cell.key">
            <div class="rate">
              <div class="rate__track">
                <div
                  class="rate__bar"
                  :style="{ width: `${cell.value ?? 0}%` }"
                />
              </div>
              <span class="rate__value">{{ percentLabel(cell.value) }}</span>
              <span class="text-grey-8">
                {{
                  t("analysis.ofTotal", { part: cell.part, total: cell.total })
                }}
              </span>
            </div>
          </td>
        </tr>
      </tbody>
    </q-markup-table>
    <p v-if="beach" class="text-caption text-grey-8 q-mt-sm">
      {{ t(personId ? "season.personSideOut" : "analysis.sideOutHint") }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { percentLabel, useLabels } from "@/composables/useLabels";
import { isBeach } from "@/domain/rules";
import {
  hasSideOutData,
  partnerSideOuts,
  sideOutRows,
  type ComputedMatch,
  type SideOutRow
} from "@/domain/season";
import { percent } from "@/domain/stats";
import type { Player } from "@/domain/types";

/** Halle: je Läuferposition. Beach: je Annahme- und Aufschlagspieler. */
const props = defineProps<{
  entries: readonly ComputedMatch[];
  /** null für alle Sätze. */
  set?: number | null;
  /** Aktueller Kader, falls er neuere Namen kennt als die Spiele. */
  roster?: readonly Player[];
  /** Beach: wertet nur diese Person aus, je Partner. */
  personId?: string | null;
}>();
const { t } = useLabels();

const beach = computed(() => props.entries.some(e => isBeach(e.match)));
const rows = computed(() =>
  props.personId
    ? partnerSideOuts(props.entries, props.personId)
    : sideOutRows(props.entries, props.set ?? null, props.roster)
);

const isPlayer = (row: SideOutRow) => "player" in row && row.player !== null;

function labelOf(row: SideOutRow): string {
  if ("setterPosition" in row) return `${row.setterPosition}`;
  if (row.player && props.personId) return row.player.name;
  return row.player
    ? `${row.player.number} ${row.player.name}`.trim()
    : t("analysis.sum");
}

const rateCells = (row: SideOutRow) => [
  {
    key: "sideOut",
    part: row.sideOuts,
    total: row.receiving,
    value: percent(row.sideOuts, row.receiving)
  },
  {
    key: "breakPoint",
    part: row.breakPoints,
    total: row.serving,
    value: percent(row.breakPoints, row.serving)
  }
];
</script>

<style scoped lang="scss">
.rates {
  max-width: 900px;
}
.rate {
  display: flex;
  align-items: center;
  gap: 8px;
}
.rate__track {
  width: 160px;
  height: 12px;
}
.rate__bar {
  height: 100%;
  border-radius: 0 4px 4px 0;
  background: var(--q-primary);
  print-color-adjust: exact;
}
.rate__value {
  min-width: 48px;
  font-variant-numeric: tabular-nums;
}
@media print {
  .rates :is(th, td) {
    height: auto;
    padding: 2px 8px;
    font-size: 11px;
  }
}
</style>
