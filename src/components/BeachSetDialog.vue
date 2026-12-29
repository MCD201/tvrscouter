<template>
  <q-dialog v-model="open" persistent @before-show="reset">
    <q-card style="width: 520px; max-width: 95vw">
      <q-form @submit="save">
        <q-card-section class="text-h6">
          {{
            existing
              ? t("set.label", { n: number })
              : t("set.start", { n: number })
          }}
        </q-card-section>
        <q-card-section class="q-pt-none q-gutter-y-md">
          <div v-for="group in groups" :key="group.label">
            <div class="text-caption text-grey-8">{{ group.label }}</div>
            <q-btn-toggle
              :model-value="group.value"
              no-caps
              spread
              unelevated
              color="grey-3"
              text-color="black"
              toggle-color="primary"
              :options="group.options"
              @update:model-value="group.update"
            />
          </div>
          <div class="text-caption text-grey-8">{{ t("set.beachHint") }}</div>
        </q-card-section>
        <q-card-actions>
          <q-btn
            v-if="canRemoveSet(match, number)"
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
import { canRemoveSet } from "@/domain/rules";
import { opponent, SIDES } from "@/domain/types";
import type { Match, SetSetup, Side } from "@/domain/types";

/** Im Beach gibt es keine Aufstellung, nur die Reihenfolge beim Aufschlag. */
const props = defineProps<{ match: Match; number: number }>();
const emit = defineEmits<{ save: [setup: SetSetup]; remove: [] }>();
const open = defineModel<boolean>({ required: true });
const { t } = useI18n();

const existing = computed(() =>
  props.match.sets.find(s => s.number === props.number)
);

function initial() {
  const template = existing.value ?? props.match.sets.at(-1);
  const server = (side: Side) =>
    template?.[side].lineup[0] ??
    props.match.teams[side].players[0]?.id ??
    null;
  return {
    firstServe:
      existing.value?.firstServe ??
      (template ? opponent(template.firstServe) : ("home" as Side)),
    home: server("home"),
    away: server("away")
  };
}
const form = ref(initial());

function reset() {
  form.value = initial();
}

const groups = computed(() => [
  {
    label: t("set.firstServe"),
    value: form.value.firstServe as string | null,
    options: SIDES.map(value => ({
      value: value as string,
      label: props.match.teams[value].name
    })),
    update: (value: string | null) => (form.value.firstServe = value as Side)
  },
  ...SIDES.map(side => ({
    label: t("set.firstServer", { team: props.match.teams[side].name }),
    value: form.value[side],
    options: props.match.teams[side].players.map(p => ({
      value: p.id,
      label: `${p.number} ${p.name}`.trim()
    })),
    update: (value: string | null) => (form.value[side] = value)
  }))
]);

function save() {
  const side = (s: Side) => {
    const first = form.value[s];
    const second = props.match.teams[s].players.find(p => p.id !== first);
    return { lineup: [first, second?.id ?? null], setterId: null };
  };
  emit("save", {
    number: props.number,
    firstServe: form.value.firstServe,
    home: side("home"),
    away: side("away")
  });
  open.value = false;
}
</script>
