<template>
  <q-dialog :model-value="!!action" @hide="$emit('close')">
    <q-card v-if="draft" style="width: 520px; max-width: 95vw">
      <q-form @submit="save">
        <q-card-section class="q-gutter-y-md">
          <div class="text-h6">{{ t("scout.editAction") }}</div>
          <q-select
            v-model="draft.playerId"
            outlined
            clearable
            emit-value
            map-options
            :options="
              match.teams[draft.side].players.map(p => ({
                value: p.id,
                label: `${p.number} ${p.name}`
              }))
            "
            :label="t('scout.player')"
          />
          <q-select
            v-model="draft.skill"
            outlined
            emit-value
            map-options
            :options="
              SKILLS.map(value => ({ value, label: t(`skill.${value}`) }))
            "
            :label="t('scout.skill')"
          />
          <q-select
            v-model="draft.quality"
            outlined
            emit-value
            map-options
            :options="
              qualities.map(value => ({
                value,
                label: `${value} ${qualityLabel(draft!.skill, value)}`
              }))
            "
            :label="t('scout.quality')"
          />
          <CourtMap
            v-if="match.detailLevel === 'detailed' && hasZones(draft.skill)"
            interactive
            :start="draft.startZone"
            :end="draft.endZone"
            @pick="pick"
          />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn v-close-popup flat no-caps :label="t('common.cancel')" />
          <q-btn
            color="primary"
            no-caps
            type="submit"
            :disable="!qualities.includes(draft.quality)"
            :label="t('common.save')"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import CourtMap from "./CourtMap.vue";
import { useLabels } from "@/composables/useLabels";
import { hasZones, qualitiesFor, SKILLS } from "@/domain/skills";
import type { ActionEvent, Match, Zone } from "@/domain/types";

const props = defineProps<{ match: Match; action: ActionEvent | null }>();
const emit = defineEmits<{ save: [action: ActionEvent]; close: [] }>();
const { t, qualityLabel } = useLabels();

const draft = ref<ActionEvent | null>(null);
watch(
  () => props.action,
  action => {
    if (action) draft.value = { ...action };
  }
);

// Alle Stufen anbieten, falls die Detailtiefe zwischendurch geändert wurde.
const qualities = computed(() =>
  draft.value ? qualitiesFor(draft.value.skill, "detailed") : []
);

function pick(half: "left" | "right", zone: Zone) {
  if (!draft.value) return;
  if (half === "left") draft.value.startZone = zone;
  else draft.value.endZone = zone;
}

function save() {
  if (!draft.value) return;
  const action = { ...draft.value };
  if (!hasZones(action.skill)) {
    delete action.startZone;
    delete action.endZone;
  }
  if (action.skill !== "attack") delete action.attackType;
  emit("save", action);
  emit("close");
}
</script>
