<template>
  <q-markup-table flat bordered class="rotation">
    <thead>
      <tr>
        <th class="text-left">{{ t("analysis.setterPosition") }}</th>
        <th class="text-left">{{ t("analysis.sideOut") }}</th>
        <th class="text-left">{{ t("analysis.breakPoint") }}</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="row in rows" :key="row.setterPosition">
        <td>{{ row.setterPosition }}</td>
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
</template>

<script setup lang="ts">
import { percentLabel, useLabels } from "@/composables/useLabels";
import { percent, type RotationRow } from "@/domain/stats";

defineProps<{ rows: RotationRow[] }>();
const { t } = useLabels();

const rateCells = (row: RotationRow) => [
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
.rotation {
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
  background: #2a78d6;
  print-color-adjust: exact;
}
.rate__value {
  min-width: 48px;
  font-variant-numeric: tabular-nums;
}
@media print {
  .rotation :is(th, td) {
    height: auto;
    padding: 2px 8px;
    font-size: 11px;
  }
}
</style>
