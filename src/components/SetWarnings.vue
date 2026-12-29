<template>
  <q-banner v-if="issues.length" class="bg-amber-2" rounded>
    <template #avatar><q-icon name="warning" /></template>
    <div class="text-weight-bold">{{ t("issues.title") }}</div>
    <div v-for="issue in issues" :key="`${issue.kind}-${issue.set}`">
      {{ textOf(issue) }}
      <q-btn
        v-if="showable"
        flat
        dense
        no-caps
        color="primary"
        :label="t('issues.show', { n: issue.set })"
        @click="$emit('show', issue.set)"
      />
    </div>
  </q-banner>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useLabels } from "@/composables/useLabels";
import { setIssues, type SetIssue } from "@/domain/issues";
import type { MatchState } from "@/domain/rally";
import type { Match } from "@/domain/types";

const props = defineProps<{
  match: Match;
  state: MatchState;
  /** Bietet an, den betroffenen Satz zu zeigen. */
  showable?: boolean;
}>();
defineEmits<{ show: [set: number] }>();
const { t } = useLabels();

const issues = computed(() => setIssues(props.state, props.match.bestOf));

function textOf(issue: SetIssue): string {
  if (issue.kind === "surplus") return t("issues.surplus", { n: issue.set });
  const values = {
    n: issue.set,
    score: `${issue.score.home}:${issue.score.away}`
  };
  return issue.kind === "overrun"
    ? t("issues.overrun", { ...values, count: issue.count })
    : t("issues.unfinished", values);
}
</script>
