<template>
  <p v-if="!data.total.total" class="text-grey-8">
    {{ t("analysis.noAttacks") }}
  </p>
  <div v-else>
    <q-markup-table flat bordered dense class="attacks">
      <thead>
        <tr>
          <th class="text-left">{{ t("skill.attack") }}</th>
          <th v-for="column in COLUMNS" :key="column.label" class="text-right">
            {{ t(`analysis.${column.label}`) }}
          </th>
        </tr>
      </thead>
      <tbody v-for="group in groups" :key="group.key">
        <tr v-if="group.title">
          <th :colspan="COLUMNS.length + 1" class="text-left">
            {{ group.title }}
          </th>
        </tr>
        <tr
          v-for="row in group.rows"
          :key="row.label"
          :class="{ 'text-weight-bold': group.key === 'total' }"
        >
          <td class="text-left"
            ><span :class="{ sub: row.sub }">{{ row.label }}</span></td
          >
          <td v-for="column in COLUMNS" :key="column.label" class="text-right">
            {{
              column.percent
                ? percentLabel(row.stats[column.key])
                : row.stats[column.key]
            }}
          </td>
        </tr>
      </tbody>
    </q-markup-table>
    <p class="text-caption text-grey-8 q-mt-sm">
      {{ t("analysis.attackHint") }}
      <template v-if="data.unassigned.total">
        {{ t("analysis.unassignedHint") }}
      </template>
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { percentLabel, useLabels } from "@/composables/useLabels";
import { attackBreakdown, type AttackStats } from "@/domain/attacks";
import type { ComputedMatch } from "@/domain/season";

/** Angriffe nach Annahme und Gegenangriff sowie je Angriffsart. */
const props = defineProps<{
  entries: readonly ComputedMatch[];
  /** null für alle Sätze. */
  set?: number | null;
  /** null für das ganze Team. */
  playerId?: string | null;
}>();
const { t, qualityLabel } = useLabels();

const COLUMNS = [
  { key: "total", label: "attempts", percent: false },
  { key: "kills", label: "kills", percent: false },
  { key: "errors", label: "errors", percent: false },
  { key: "blocked", label: "blocked", percent: false },
  { key: "killRate", label: "killRate", percent: true },
  { key: "efficiency", label: "efficiency", percent: true }
] as const;

interface Row {
  label: string;
  stats: AttackStats;
  /** Teilmenge der Zeile darüber. */
  sub?: boolean;
}

const data = computed(() =>
  attackBreakdown(props.entries, props.set ?? null, props.playerId ?? null)
);

const groups = computed(() => {
  const { total, reception, byReception, counter, unassigned, byType } =
    data.value;
  const origin: Row[] = [
    { label: t("analysis.afterReception"), stats: reception },
    ...byReception.map(({ quality, stats }) => ({
      label: t("analysis.receptionQuality", {
        quality: qualityLabel("receive", quality)
      }),
      stats,
      sub: true
    })),
    { label: t("analysis.counterAttack"), stats: counter }
  ];
  if (unassigned.total) {
    origin.push({ label: t("analysis.unassigned"), stats: unassigned });
  }
  const types: Row[] = byType.map(({ type, stats }) => ({
    label: type ? t(`attackType.${type}`) : t("analysis.withoutType"),
    stats
  }));
  const list: { key: string; title: string; rows: Row[] }[] = [
    { key: "origin", title: t("analysis.origin"), rows: origin }
  ];
  if (types.length) {
    list.push({ key: "type", title: t("scout.attackType"), rows: types });
  }
  list.push({
    key: "total",
    title: "",
    rows: [{ label: t("analysis.sum"), stats: total }]
  });
  return list;
});
</script>

<style scoped lang="scss">
.attacks {
  max-width: 900px;
  font-variant-numeric: tabular-nums;

  tbody + tbody > tr:first-child > * {
    border-top: 1px solid #d5dae0;
  }
  .sub {
    padding-left: 16px;
  }
}
@media print {
  .attacks :is(th, td) {
    height: auto;
    padding: 2px 8px;
    font-size: 11px;
  }
}
</style>
