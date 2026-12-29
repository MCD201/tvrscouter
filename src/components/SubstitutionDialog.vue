<template>
  <q-dialog v-model="open" @before-show="reset(side)">
    <q-card style="width: 420px; max-width: 95vw">
      <q-form @submit="save">
        <q-card-section class="q-gutter-y-md">
          <div class="text-h6">{{ t("scout.substitution") }}</div>
          <q-btn-toggle
            :model-value="team"
            no-caps
            spread
            unelevated
            color="grey-3"
            text-color="black"
            toggle-color="primary"
            :options="
              SIDES.map(value => ({ value, label: match.teams[value].name }))
            "
            @update:model-value="reset"
          />
          <q-select
            v-model="outId"
            outlined
            emit-value
            map-options
            :options="options(true)"
            :label="t('scout.out')"
          />
          <q-select
            v-model="inId"
            outlined
            emit-value
            map-options
            :options="options(false)"
            :label="t('scout.in')"
          />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn v-close-popup flat no-caps :label="t('common.cancel')" />
          <q-btn
            color="primary"
            no-caps
            type="submit"
            :disable="!outId || !inId"
            :label="t('common.save')"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { SIDES } from "@/domain/types";
import type { Match, Side } from "@/domain/types";
import type { SetState } from "@/domain/rally";

const props = defineProps<{ match: Match; state: SetState; side: Side }>();
const emit = defineEmits<{ save: [side: Side, outId: string, inId: string] }>();
const open = defineModel<boolean>({ required: true });
const { t } = useI18n();

const team = ref<Side>(props.side);
const outId = ref<string | null>(null);
const inId = ref<string | null>(null);

function reset(side: Side) {
  team.value = side;
  outId.value = null;
  inId.value = null;
}

const options = (onCourt: boolean) =>
  props.match.teams[team.value].players
    .filter(
      p =>
        p.position !== "L" &&
        props.state.lineup[team.value].includes(p.id) === onCourt
    )
    .map(p => ({ value: p.id, label: `${p.number} ${p.name}`.trim() }));

function save() {
  if (!outId.value || !inId.value) return;
  emit("save", team.value, outId.value, inId.value);
  open.value = false;
}
</script>
