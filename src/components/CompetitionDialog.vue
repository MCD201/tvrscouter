<template>
  <q-dialog v-model="open" persistent @before-show="reset">
    <q-card style="width: 480px; max-width: 95vw">
      <q-form @submit="save">
        <q-card-section class="text-h6">
          {{ t(`competitions.title_${discipline}`) }}
        </q-card-section>
        <q-card-section class="q-gutter-y-sm q-pt-none">
          <p v-if="!draft.length" class="text-grey-8">
            {{ t("competitions.empty") }}
          </p>
          <div
            v-for="(item, index) in draft"
            :key="item.id"
            class="row items-center no-wrap q-gutter-x-sm"
          >
            <q-input
              v-model="item.name"
              class="col"
              dense
              outlined
              :autofocus="item.id === addedId"
              :label="t('competitions.name')"
            />
            <span class="text-caption text-grey-8 usage">
              {{ t("competitions.usage", { n: usage(item.id) }) }}
            </span>
            <q-btn
              flat
              round
              dense
              icon="delete"
              :aria-label="t('common.delete')"
              @click="draft.splice(index, 1)"
            />
          </div>
          <q-btn
            flat
            no-caps
            color="primary"
            icon="add"
            :label="t('competitions.add')"
            @click="add"
          />
          <div v-if="!validNames(draft)" class="text-negative">
            {{ t("competitions.invalid") }}
          </div>
          <div v-if="orphaned" class="text-caption">
            {{ t("competitions.orphaned", { n: orphaned }) }}
          </div>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn v-close-popup flat no-caps :label="t('common.cancel')" />
          <q-btn
            color="primary"
            no-caps
            type="submit"
            :disable="!validNames(draft)"
            :label="t('common.save')"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { uid } from "quasar";
import { discipline } from "@/composables/discipline";
import { useDataStore } from "@/stores/data";
import { validNames } from "@/domain/competitions";
import type { Competition } from "@/domain/types";

const open = defineModel<boolean>({ required: true });
const { t } = useI18n();
const data = useDataStore();

const draft = ref<Competition[]>([]);
/** Kennungen beim Öffnen: Nur was hier entfernt wurde, wird gelöscht. */
let initialIds: string[] = [];
const addedId = ref<string | null>(null);

function reset() {
  draft.value = data.competitionsFor(discipline.value).map(c => ({ ...c }));
  initialIds = draft.value.map(c => c.id);
  addedId.value = null;
}

const usage = (id: string) =>
  data.matches.filter(m => m.competition === id).length;

/** Spiele, die durch das Löschen ihren Wettbewerb verlieren. */
const orphaned = computed(() =>
  data
    .competitionsFor(discipline.value)
    .filter(c => !draft.value.some(d => d.id === c.id))
    .reduce((sum, c) => sum + usage(c.id), 0)
);

function add() {
  const id = uid();
  draft.value.push({ id, name: "", discipline: discipline.value });
  addedId.value = id;
}

async function save() {
  const results: boolean[] = [];
  for (const id of initialIds) {
    if (!draft.value.some(d => d.id === id)) {
      results.push(await data.deleteCompetition(id));
    }
  }
  for (const item of draft.value) {
    const name = item.name.trim();
    const current = data.competitions.find(c => c.id === item.id);
    if (current?.name !== name) {
      results.push(await data.saveCompetition({ ...item, name }));
    }
  }
  if (results.every(Boolean)) open.value = false;
  // Nach einem Konflikt mit einem anderen Tab vom aktuellen Stand ausgehen.
  else reset();
}
</script>

<style scoped>
.usage {
  min-width: 64px;
  text-align: right;
}
</style>
