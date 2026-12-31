<template>
  <q-dialog :model-value="!!action" @hide="$emit('close')">
    <q-card v-if="draft" style="width: 520px; max-width: 95vw">
      <q-form @submit="save">
        <q-card-section class="q-gutter-y-md">
          <div class="text-h6">{{ t("scout.editAction") }}</div>
          <q-btn-toggle
            :model-value="draft.side"
            no-caps
            spread
            unelevated
            color="grey-3"
            text-color="black"
            toggle-color="primary"
            :options="
              SIDES.map(value => ({ value, label: match.teams[value].name }))
            "
            @update:model-value="selectSide"
          />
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
          <q-select
            v-if="match.detailLevel === 'detailed' && draft.skill === 'attack'"
            v-model="attackType"
            outlined
            clearable
            emit-value
            map-options
            :options="
              attackTypes.map(value => ({
                value,
                label: t(`attackType.${value}`)
              }))
            "
            :label="t('scout.attackType')"
          />
          <q-input
            v-model="time"
            outlined
            :label="t('scout.videoTime')"
            :error="!timeValid"
            :error-message="t('scout.videoTimeInvalid')"
            hide-bottom-space
          >
            <template v-if="currentTime !== null" #append>
              <q-btn
                flat
                dense
                no-caps
                color="primary"
                :label="t('scout.videoTimeNow')"
                @click="useCurrentTime"
              />
            </template>
          </q-input>
          <CourtInput
            v-if="match.detailLevel === 'detailed' && hasZones(draft.skill)"
            :match="match"
            :side="draft.side"
            :home-right="shownHomeRight"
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
            :disable="!qualities.includes(draft.quality) || !timeValid"
            :label="t('common.save')"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import CourtInput from "./CourtInput.vue";
import { useLabels } from "@/composables/useLabels";
import type { ZoneRole } from "@/domain/court";
import { hasZones, qualitiesFor, SKILLS } from "@/domain/skills";
import { disciplineOf, RULES } from "@/domain/rules";
import { SIDES } from "@/domain/types";
import type {
  ActionEvent,
  AttackType,
  Match,
  Side,
  Zone
} from "@/domain/types";
import { formatTime, parseTime } from "@/domain/video";

const props = defineProps<{
  match: Match;
  action: ActionEvent | null;
  /** Das Heimteam spielt bei dieser Aktion rechts. */
  homeRight: boolean;
  /** Aktuelle Videostelle, null ohne geladenes Video. */
  clock: () => number | null;
}>();
const emit = defineEmits<{ save: [action: ActionEvent]; close: [] }>();
const { t, qualityLabel } = useLabels();

const attackTypes = computed(
  () => RULES[disciplineOf(props.match)].attackTypes
);

const draft = ref<ActionEvent | null>(null);
const attackType = ref<AttackType | null>(null);
const time = ref("");
/** Stand beim Öffnen; unverändert bleibt die genaue Zeit erhalten. */
const shownTime = ref("");
const currentTime = ref<number | null>(null);
/** Ohne Aktion fehlt die Angabe; beim Schließen soll nichts umspringen. */
const shownHomeRight = ref(false);
watch(
  () => props.action,
  action => {
    if (!action) return;
    draft.value = { ...action };
    attackType.value = action.attackType ?? null;
    time.value = shownTime.value =
      action.videoTime === null ? "" : formatTime(action.videoTime);
    currentTime.value = props.clock();
    shownHomeRight.value = props.homeRight;
  }
);

// Alle Stufen anbieten, falls die Detailtiefe zwischendurch geändert wurde.
const qualities = computed(() =>
  draft.value ? qualitiesFor(draft.value.skill, "detailed") : []
);

const timeValid = computed(
  () => time.value === shownTime.value || parseTime(time.value) !== null
);

function selectSide(side: Side) {
  if (!draft.value || side === draft.value.side) return;
  draft.value.side = side;
  draft.value.playerId = null;
}

function useCurrentTime() {
  const now = props.clock();
  if (now !== null) time.value = formatTime(now);
}

function pick(role: ZoneRole, zone: Zone) {
  if (!draft.value) return;
  if (role === "start") draft.value.startZone = zone;
  else draft.value.endZone = zone;
}

function save() {
  if (!draft.value) return;
  const action = { ...draft.value };
  if (!hasZones(action.skill)) {
    delete action.startZone;
    delete action.endZone;
  }
  if (action.skill === "attack" && attackType.value) {
    action.attackType = attackType.value;
  } else {
    delete action.attackType;
  }
  if (time.value !== shownTime.value) {
    action.videoTime = parseTime(time.value);
    // Von Hand gesetzt: Späteres Verknüpfen darf die Zeit nicht verschieben.
    action.live = false;
  }
  emit("save", action);
  emit("close");
}
</script>
