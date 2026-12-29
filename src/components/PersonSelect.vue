<template>
  <q-select
    v-model="model"
    dense
    outlined
    use-input
    fill-input
    hide-selected
    input-debounce="0"
    emit-value
    map-options
    :options="options"
    :label="label ?? t('people.choose')"
    @filter="filter"
  >
    <template #option="{ opt, itemProps }">
      <q-item v-bind="itemProps">
        <q-item-section>
          <q-item-label>{{ opt.label }}</q-item-label>
          <q-item-label caption>{{ opt.caption }}</q-item-label>
        </q-item-section>
      </q-item>
    </template>
  </q-select>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { NEW_PERSON, usePersonLabels } from "@/composables/usePersonLabels";
import { useDataStore } from "@/stores/data";
import type { PersonInfo } from "@/domain/people";

/** Auswahl einer Person mit Suche; ohne `people` auch „Neuer Spieler“. */
const props = defineProps<{
  people?: readonly PersonInfo[];
  label?: string;
}>();
const model = defineModel<string | null>({ required: true });
const { t } = useI18n();
const data = useDataStore();
const { personName, personCaption } = usePersonLabels();

const search = ref("");
const options = computed(() => [
  ...(props.people
    ? []
    : [{ value: NEW_PERSON, label: t("people.create"), caption: "" }]),
  ...(props.people ?? data.people)
    .map(person => ({
      value: person.id,
      label: personName(person),
      caption: personCaption(person)
    }))
    .filter(o => o.label.toLowerCase().includes(search.value))
]);

function filter(value: string, update: (callback: () => void) => void) {
  update(() => {
    search.value = value.trim().toLowerCase();
  });
}
</script>
