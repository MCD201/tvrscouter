<template>
  <q-markup-table flat bordered dense class="stats">
    <thead>
      <tr>
        <th rowspan="2" class="text-left">{{ heading }}</th>
        <th v-if="withMatches" rowspan="2">{{ t("nav.matches") }}</th>
        <th
          v-for="column in columns.filter(c => !c.skill)"
          :key="column.key"
          rowspan="2"
        >
          {{ column.text }}
        </th>
        <th
          v-for="group in groups"
          :key="group.skill"
          :colspan="group.span"
          class="group"
        >
          {{ group.text }}
        </th>
      </tr>
      <tr>
        <th
          v-for="column in columns.filter(c => c.skill)"
          :key="column.key"
          :class="{ group: column.first }"
        >
          {{ column.text }}
        </th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="row in rows"
        :key="row.key"
        :class="{
          'cursor-pointer': row.playerId,
          'text-weight-bold': row.total
        }"
        @click="row.playerId && $emit('select', row.playerId)"
      >
        <td class="text-left">{{ row.label }}</td>
        <td v-if="withMatches">{{ row.matches }}</td>
        <td
          v-for="(column, index) in columns"
          :key="column.key"
          :class="{ group: column.first }"
        >
          {{
            column.percent
              ? percentLabel(row.values[index] ?? null)
              : row.values[index]
          }}
        </td>
      </tr>
    </tbody>
  </q-markup-table>
</template>

<script setup lang="ts">
import { percentLabel, useLabels } from "@/composables/useLabels";
import { useStatTable } from "@/composables/useStatTable";
import type { PlayerTableData } from "@/domain/stats";

const props = defineProps<{ data: PlayerTableData }>();
defineEmits<{ select: [playerId: string] }>();
const { t } = useLabels();
const { heading, withMatches, columns, groups, rows } = useStatTable(
  () => props.data
);
</script>

<style scoped lang="scss">
.stats {
  font-variant-numeric: tabular-nums;

  th:not(.text-left) {
    text-align: right;
  }
  td:not(.text-left) {
    text-align: right;
  }
  .group {
    border-left: 1px solid #d5dae0;
  }
}
@media print {
  .stats {
    overflow: visible;

    th,
    td {
      padding: 2px 5px;
      font-size: 10px;
    }
  }
}
</style>
