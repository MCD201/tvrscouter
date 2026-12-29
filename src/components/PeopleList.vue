<template>
  <section>
    <div class="row items-center">
      <h2 class="text-h6 q-my-none">{{ t("people.title") }}</h2>
      <q-space />
      <q-btn
        flat
        no-caps
        color="primary"
        icon="person_add"
        :label="t('people.add')"
        @click="edit(null)"
      />
    </div>
    <p class="text-caption text-grey-8">{{ t("people.hint") }}</p>

    <q-banner
      v-for="[first, second] in suggestions"
      :key="`${first.id}-${second.id}`"
      class="bg-primary-soft q-mb-sm"
      rounded
    >
      {{
        t("people.suggest", {
          name: first.name,
          first: personCaption(first),
          second: personCaption(second)
        })
      }}
      <template #action>
        <q-btn
          flat
          no-caps
          :label="t('people.distinct')"
          @click="data.savePerson(distinctEntry(first, second))"
        />
        <q-btn
          flat
          no-caps
          color="primary"
          :label="t('people.merge')"
          @click="merge(first, second)"
        />
      </template>
    </q-banner>

    <q-list v-if="data.people.length" bordered separator>
      <q-item
        v-for="person in data.people"
        :key="person.id"
        clickable
        @click="edit(person)"
      >
        <q-item-section>
          <q-item-label>{{ personName(person) }}</q-item-label>
          <q-item-label caption>{{ personCaption(person) }}</q-item-label>
        </q-item-section>
        <q-item-section v-if="!person.used" side>
          <q-btn
            flat
            round
            icon="delete"
            :aria-label="t('common.delete')"
            @click.stop="remove(person)"
          />
        </q-item-section>
      </q-item>
    </q-list>

    <q-dialog v-model="open">
      <q-card style="width: 520px; max-width: 95vw">
        <q-form @submit="save">
          <q-card-section class="text-h6">
            {{ t(selected ? "people.edit" : "people.add") }}
          </q-card-section>
          <q-card-section class="q-gutter-y-md q-pt-none">
            <q-input
              v-model="name"
              outlined
              autofocus
              :label="t('people.name')"
            />
            <div v-if="selected?.linked.length">
              <div class="text-caption text-grey-8">
                {{ t("people.linked") }}
              </div>
              <div
                v-for="other in selected.linked"
                :key="other.id"
                class="row items-center"
              >
                {{ personName(other) }}, {{ personCaption(other) }}
                <q-space />
                <q-btn
                  flat
                  dense
                  no-caps
                  color="primary"
                  :label="t('people.separate')"
                  @click="separate(other.id)"
                />
              </div>
            </div>
            <div
              v-if="selected && mergeable.length"
              class="row items-center no-wrap q-gutter-x-sm"
            >
              <PersonSelect
                v-model="otherId"
                class="col"
                :people="mergeable"
                :label="t('people.mergeWith')"
              />
              <q-btn
                flat
                no-caps
                color="primary"
                :disable="!other"
                :label="t('people.merge')"
                @click="other && merge(selected, other)"
              />
            </div>
          </q-card-section>
          <q-card-actions align="right">
            <q-btn v-close-popup flat no-caps :label="t('common.cancel')" />
            <q-btn
              color="primary"
              no-caps
              type="submit"
              :disable="!name.trim()"
              :label="t('common.save')"
            />
          </q-card-actions>
        </q-form>
      </q-card>
    </q-dialog>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { uid, useQuasar } from "quasar";
import PersonSelect from "./PersonSelect.vue";
import { usePersonLabels } from "@/composables/usePersonLabels";
import { useDataStore } from "@/stores/data";
import {
  canMerge,
  distinctEntry,
  mergedEntry,
  mergeSuggestions,
  separatedEntries,
  type PersonInfo
} from "@/domain/people";

const { t } = useI18n();
const $q = useQuasar();
const data = useDataStore();
const { personName, personCaption } = usePersonLabels();

const suggestions = computed(() => mergeSuggestions(data.people));

const open = ref(false);
const name = ref("");
const selectedId = ref<string | null>(null);
const selected = computed(
  () => data.people.find(p => p.id === selectedId.value) ?? null
);
const otherId = ref<string | null>(null);
const mergeable = computed(() => {
  const person = selected.value;
  return person ? data.people.filter(p => canMerge(person, p)) : [];
});
const other = computed(
  () => mergeable.value.find(p => p.id === otherId.value) ?? null
);

function edit(person: PersonInfo | null) {
  selectedId.value = person?.id ?? null;
  name.value = person?.name ?? "";
  otherId.value = null;
  open.value = true;
}

async function save() {
  const value = name.value.trim();
  const done = selected.value
    ? await data.renamePerson(selected.value, value)
    : await data.savePerson({ id: uid(), name: value });
  if (done) open.value = false;
}

async function merge(person: PersonInfo, second: PersonInfo) {
  if (await data.savePerson(mergedEntry(person, second))) {
    open.value = false;
    $q.notify({ type: "positive", message: t("people.merged") });
  }
}

async function separate(id: string) {
  if (!selected.value) return;
  for (const entry of separatedEntries(selected.value, id, data.persons)) {
    if (!(await data.savePerson(entry))) return;
  }
}

function remove(person: PersonInfo) {
  $q.dialog({
    message: t("people.deleteConfirm", { name: personName(person) }),
    cancel: true
  }).onOk(() => void data.deletePerson(person));
}
</script>
