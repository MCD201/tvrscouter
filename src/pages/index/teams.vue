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

    <p v-if="data.teams.length === 0" class="text-grey-8">
      {{ t("teams.empty") }}
    </p>
    <q-list v-else bordered separator>
      <q-item
        v-for="team in data.teams"
        :key="team.id"
        clickable
        @click="edit(team)"
      >
        <q-item-section>
          <q-item-label>{{ team.name }}</q-item-label>
          <q-item-label caption>
            <template v-if="isBeach(team)">
              {{ t("discipline.beach") }}
              <template v-if="pairName(team) !== team.name">
                · {{ pairName(team) }}
              </template>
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

    <q-dialog v-model="open" persistent>
      <q-card v-if="draft" style="width: 720px; max-width: 95vw">
        <q-form @submit="save">
          <q-card-section class="q-gutter-y-sm">
            <q-btn-toggle
              v-if="isNew"
              :model-value="disciplineOf(draft)"
              no-caps
              spread
              unelevated
              color="grey-3"
              text-color="black"
              toggle-color="primary"
              :options="
                DISCIPLINES.map(value => ({
                  value,
                  label: t(`discipline.${value}`)
                }))
              "
              @update:model-value="selectDiscipline"
            />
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
              :key="player.id"
              class="row q-col-gutter-sm items-center"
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
              <q-input
                v-model="player.name"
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
              :disable="!(draft.name.trim() || autoName) || !numbersValid"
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
import { useDataStore } from "@/stores/data";
import { disciplineOf, isBeach, RULES } from "@/domain/rules";
import type { Discipline, Team } from "@/domain/types";

const { t } = useI18n();
const $q = useQuasar();
const data = useDataStore();
const open = ref(false);
const draft = ref<Team | null>(null);

const DISCIPLINES = Object.keys(RULES) as Discipline[];
const isNew = computed(() => !data.teams.some(x => x.id === draft.value?.id));

const positions = computed(() =>
  RULES[disciplineOf(draft.value ?? {})].positions.map(value => ({
    value,
    label: t(`position.${value}`)
  }))
);

const pairName = (team: Team) => team.players.map(p => p.name).join(" / ");

/** Beach-Teams heißen ohne eigenen Namen wie ihre beiden Spieler. */
const autoName = computed(() => {
  if (!draft.value || !isBeach(draft.value)) return "";
  const names = draft.value.players.map(p => p.name.trim());
  return names.every(Boolean) ? names.join(" / ") : "";
});

function selectDiscipline(discipline: Discipline) {
  if (!draft.value) return;
  draft.value.discipline = discipline;
  draft.value.players =
    discipline === "beach"
      ? [1, 2].map(number => ({ id: uid(), number, name: "", position: null }))
      : [];
}

const numbersValid = computed(() => {
  const numbers = draft.value?.players.map(p => p.number) ?? [];
  return (
    numbers.every(n => Number.isInteger(n) && n >= 1 && n <= 99) &&
    new Set(numbers).size === numbers.length
  );
});

function edit(team?: Team) {
  draft.value = team
    ? { ...team, players: team.players.map(p => ({ ...p })) }
    : { id: uid(), name: "", players: [] };
  open.value = true;
}

function addPlayer() {
  const players = draft.value?.players;
  if (!players) return;
  let number = 1;
  while (players.some(p => p.number === number)) number++;
  players.push({ id: uid(), number, name: "", position: null });
}

async function save() {
  if (!draft.value) return;
  const team = draft.value;
  team.name = team.name.trim() || autoName.value;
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
