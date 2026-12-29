<template>
  <q-page padding class="page">
    <div class="row items-center q-mb-md">
      <h1 class="text-h5 q-my-none">{{ t("teams.title") }}</h1>
      <q-space />
      <q-btn
        color="primary"
        no-caps
        icon="add"
        :label="t('teams.add')"
        @click="edit()"
      />
    </div>

    <p v-if="teams.length === 0" class="text-grey-8">
      {{ t(`teams.empty_${discipline}`) }}
    </p>
    <q-list v-else bordered separator>
      <q-item
        v-for="team in teams"
        :key="team.id"
        clickable
        @click="edit(team)"
      >
        <q-item-section>
          <q-item-label>{{ team.name }}</q-item-label>
          <q-item-label caption>
            <template v-if="isBeach(team)">
              {{
                pairName(team.players) === team.name
                  ? ""
                  : pairName(team.players)
              }}
            </template>
            <template v-else>
              {{ t("teams.playerCount", { n: team.players.length }) }}
            </template>
          </q-item-label>
        </q-item-section>
        <q-item-section side>
          <q-btn
            flat
            round
            icon="delete"
            :aria-label="t('common.delete')"
            @click.stop="remove(team)"
          />
        </q-item-section>
      </q-item>
    </q-list>

    <PeopleList v-if="discipline === 'beach'" class="q-mt-xl" />

    <q-dialog v-model="open" persistent>
      <q-card v-if="draft" style="width: 720px; max-width: 95vw">
        <q-form @submit="save">
          <q-card-section class="q-gutter-y-sm">
            <q-input
              v-model="draft.name"
              outlined
              autofocus
              stack-label
              :placeholder="autoName"
              :label="t('teams.name')"
            />
            <div class="text-subtitle1">{{ t("teams.players") }}</div>
            <div
              v-for="(player, index) in draft.players"
              :key="isBeach(draft) ? index : player.id"
              class="row q-col-gutter-sm items-start"
            >
              <q-input
                v-model.number="player.number"
                class="col-2"
                dense
                outlined
                type="number"
                min="1"
                max="99"
                :label="t('teams.number')"
              />
              <div v-if="isBeach(draft) && isNew" class="col">
                <PersonSelect
                  :model-value="slots[index] ?? null"
                  @update:model-value="choose(index, $event)"
                />
                <q-input
                  v-if="slots[index] === NEW_PERSON"
                  v-model="player.name"
                  class="q-mt-sm"
                  dense
                  outlined
                  :label="t('teams.playerName')"
                />
                <div v-if="namesake(index)" class="text-caption q-mt-xs">
                  {{
                    t("people.known", {
                      partners: personCaption(namesake(index)!)
                    })
                  }}
                </div>
              </div>
              <q-input
                v-else
                v-model="player.name"
                :disable="isBeach(draft)"
                class="col"
                dense
                outlined
                :label="t('teams.playerName')"
              />
              <q-select
                v-model="player.position"
                class="col-3"
                dense
                outlined
                clearable
                emit-value
                map-options
                :options="positions"
                :label="t('teams.position')"
              />
              <div v-if="!isBeach(draft)">
                <q-btn
                  flat
                  round
                  dense
                  icon="close"
                  :aria-label="t('common.delete')"
                  @click="draft.players.splice(index, 1)"
                />
              </div>
            </div>
            <q-btn
              v-if="!isBeach(draft)"
              flat
              no-caps
              color="primary"
              icon="person_add"
              :label="t('teams.addPlayer')"
              @click="addPlayer"
            />
            <p v-if="isBeach(draft) && !isNew" class="text-caption text-grey-8">
              {{ t("people.fixed") }}
            </p>
            <div v-if="twice" class="text-negative">
              {{ t("people.twice") }}
            </div>
            <div v-if="!numbersValid" class="text-negative">
              {{ t("teams.duplicate") }}
            </div>
          </q-card-section>
          <q-card-actions align="right">
            <q-btn v-close-popup flat no-caps :label="t('common.cancel')" />
            <q-btn
              color="primary"
              no-caps
              type="submit"
              :disable="
                !(draft.name.trim() || autoName) || !numbersValid || !pairValid
              "
              :label="t('common.save')"
            />
          </q-card-actions>
        </q-form>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { uid, useQuasar } from "quasar";
import PeopleList from "@/components/PeopleList.vue";
import PersonSelect from "@/components/PersonSelect.vue";
import { discipline } from "@/composables/discipline";
import { NEW_PERSON, usePersonLabels } from "@/composables/usePersonLabels";
import { useDataStore } from "@/stores/data";
import { sameName } from "@/domain/people";
import { disciplineOf, isBeach, pairName, RULES } from "@/domain/rules";
import type { Player, Team } from "@/domain/types";

const { t } = useI18n();
const $q = useQuasar();
const data = useDataStore();
const { personCaption } = usePersonLabels();
const open = ref(false);
const draft = ref<Team | null>(null);

const teams = computed(() =>
  data.teams.filter(x => disciplineOf(x) === discipline.value)
);

const positions = computed(() =>
  RULES[disciplineOf(draft.value ?? {})].positions.map(value => ({
    value,
    label: t(`position.${value}`)
  }))
);

const autoName = computed(() => {
  if (!draft.value || !isBeach(draft.value)) return "";
  const { players } = draft.value;
  return players.every(p => p.name.trim()) ? pairName(players) : "";
});

const isNew = computed(() => !data.teams.some(x => x.id === draft.value?.id));

/** Neues Beach-Team: gewählte Person je Platz, NEW_PERSON für eine neue. */
const slots = ref<(string | null)[]>([]);

function choose(index: number, id: string | null) {
  const player = draft.value?.players[index];
  if (!player) return;
  slots.value[index] = id;
  player.id = id === null || id === NEW_PERSON ? uid() : id;
  player.name = data.people.find(p => p.id === id)?.name ?? "";
}

const namesake = (index: number) =>
  slots.value[index] === NEW_PERSON
    ? data.people.find(p =>
        sameName(p.name, draft.value?.players[index]?.name ?? "")
      )
    : undefined;

const twice = computed(() => {
  const [first, second] = slots.value;
  return !!first && first === second && first !== NEW_PERSON;
});
const pairValid = computed(
  () =>
    !draft.value ||
    !isBeach(draft.value) ||
    !isNew.value ||
    (!twice.value &&
      slots.value.every(Boolean) &&
      draft.value.players.every(
        (p, index) => slots.value[index] !== NEW_PERSON || p.name.trim()
      ))
);

const numbersValid = computed(() => {
  const numbers = draft.value?.players.map(p => p.number) ?? [];
  return (
    numbers.every(n => Number.isInteger(n) && n >= 1 && n <= 99) &&
    new Set(numbers).size === numbers.length
  );
});

const newPlayer = (number: number): Player => ({
  id: uid(),
  number,
  name: "",
  position: null
});

function edit(team?: Team) {
  draft.value = team
    ? { ...team, players: team.players.map(p => ({ ...p })) }
    : {
        id: uid(),
        name: "",
        discipline: discipline.value,
        players: discipline.value === "beach" ? [1, 2].map(newPlayer) : []
      };
  slots.value = draft.value.players.map(() =>
    data.people.length ? null : NEW_PERSON
  );
  open.value = true;
}

function addPlayer() {
  const players = draft.value?.players;
  if (!players) return;
  let number = 1;
  while (players.some(p => p.number === number)) number++;
  players.push(newPlayer(number));
}

async function save() {
  if (!draft.value) return;
  const team = draft.value;
  team.name = team.name.trim() || autoName.value;
  if (isBeach(team) && isNew.value) {
    for (const [index, player] of team.players.entries()) {
      player.name = player.name.trim();
      const { id, name } = player;
      if (
        slots.value[index] === NEW_PERSON &&
        !data.persons.some(p => p.id === id) &&
        !(await data.savePerson({ id, name }))
      ) {
        return;
      }
    }
  }
  team.players.sort((a, b) => a.number - b.number);
  if (await data.saveTeam(team)) open.value = false;
}

function remove(team: Team) {
  $q.dialog({
    message: t("teams.deleteConfirm", { name: team.name }),
    cancel: true
  }).onOk(() => void data.deleteTeam(team.id));
}
</script>
