<template>
  <q-dialog v-model="open" persistent @before-show="reset">
    <q-card style="width: 860px; max-width: 95vw">
      <q-form @submit="save">
        <q-card-section class="text-h6">
          {{
            existing
              ? t("set.label", { n: number })
              : t("set.start", { n: number })
          }}
        </q-card-section>
        <q-card-section class="q-pt-none q-gutter-y-md">
          <div>
            <div class="text-caption text-grey-8">
              {{ t("set.firstServe") }}
            </div>
            <q-btn-toggle
              v-model="form.firstServe"
              no-caps
              unelevated
              color="grey-3"
              text-color="black"
              toggle-color="primary"
              :options="
                SIDES.map(value => ({ value, label: match.teams[value].name }))
              "
            />
          </div>
          <div class="text-caption text-grey-8">{{ t("set.lineupHint") }}</div>
          <div class="row q-col-gutter-lg">
            <div v-for="side in SIDES" :key="side" class="col-12 col-sm-6">
              <div class="text-subtitle1">{{ match.teams[side].name }}</div>
              <div class="row q-col-gutter-xs q-mb-sm">
                <div v-for="pos in COURT_ORDER" :key="pos" class="col-4">
                  <q-select
                    v-model="form[side].lineup[pos - 1]"
                    dense
                    outlined
                    clearable
                    emit-value
                    map-options
                    :options="options(side)"
                    :label="`${pos}`"
                  />
                </div>
              </div>
              <q-select
                v-model="form[side].setterId"
                dense
                outlined
                clearable
                emit-value
                map-options
                :options="setterOptions(side)"
                :label="t('set.setter')"
              />
              <div v-if="hasDuplicates(side)" class="text-negative q-mt-xs">
                {{ t("set.duplicate") }}
              </div>
              <div v-else-if="!setterOf(side)" class="text-caption q-mt-xs">
                {{ t("set.noSetter") }}
              </div>
            </div>
          </div>
        </q-card-section>
        <q-card-actions>
          <q-btn
            v-if="removable"
            flat
            no-caps
            color="negative"
            :label="t('set.remove')"
            @click="$emit('remove')"
          />
          <q-space />
          <q-btn v-close-popup flat no-caps :label="t('common.cancel')" />
          <q-btn
            color="primary"
            no-caps
            type="submit"
            :disable="SIDES.some(hasDuplicates)"
            :label="existing ? t('common.save') : t('set.start', { n: number })"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { opponent, SIDES } from "@/domain/types";
import type { Match, SetSetup, Side, SideSetup } from "@/domain/types";

const props = defineProps<{ match: Match; number: number }>();
const emit = defineEmits<{ save: [setup: SetSetup]; remove: [] }>();
const open = defineModel<boolean>({ required: true });
const { t } = useI18n();

/** Blick aufs Netz: vorne 4 3 2, hinten 5 6 1. */
const COURT_ORDER = [4, 3, 2, 5, 6, 1];

const existing = computed(() =>
  props.match.sets.find(s => s.number === props.number)
);
const removable = computed(
  () =>
    !!existing.value &&
    props.number === props.match.sets.length &&
    !props.match.events.some(e => e.set === props.number)
);

function initial(): SetSetup {
  const template = existing.value ?? props.match.sets.at(-1);
  const side = (s: Side): SideSetup => ({
    lineup: [...(template?.[s].lineup ?? Array<null>(6).fill(null))],
    setterId: template?.[s].setterId ?? null
  });
  return {
    number: props.number,
    firstServe:
      existing.value?.firstServe ??
      (template ? opponent(template.firstServe) : "home"),
    home: side("home"),
    away: side("away")
  };
}
const form = ref<SetSetup>(initial());

function reset() {
  form.value = initial();
}

const options = (side: Side) =>
  props.match.teams[side].players
    .filter(p => p.position !== "L")
    .map(p => ({ value: p.id, label: `${p.number} ${p.name}`.trim() }));

const setterOptions = (side: Side) =>
  options(side).filter(o => form.value[side].lineup.includes(o.value));

function hasDuplicates(side: Side): boolean {
  const ids = form.value[side].lineup.filter(Boolean);
  return new Set(ids).size !== ids.length;
}

/** Gewählter Zuspieler oder der einzige Zuspieler in der Aufstellung. */
function setterOf(side: Side): string | null {
  const { lineup, setterId } = form.value[side];
  if (setterId && lineup.includes(setterId)) return setterId;
  const setters = props.match.teams[side].players.filter(
    p => p.position === "S" && lineup.includes(p.id)
  );
  return setters.length === 1 ? setters[0]!.id : null;
}

function save() {
  const side = (s: Side): SideSetup => ({
    lineup: form.value[s].lineup.map(id => id ?? null),
    setterId: setterOf(s)
  });
  emit("save", {
    number: form.value.number,
    firstServe: form.value.firstServe,
    home: side("home"),
    away: side("away")
  });
  open.value = false;
}
</script>
