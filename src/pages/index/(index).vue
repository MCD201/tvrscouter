<template>
  <q-page padding class="page">
    <div class="row items-center q-mb-md">
      <h1 class="text-h5 q-my-none">{{ t("matches.title") }}</h1>
      <q-space />
      <q-btn
        flat
        no-caps
        color="primary"
        class="q-mr-sm"
        icon="emoji_events"
        :label="t('competitions.manage')"
        @click="editingCompetitions = true"
      />
      <q-btn
        color="primary"
        no-caps
        icon="add"
        :disable="teamCount < 2"
        :label="t('matches.add')"
        @click="edit(null)"
      />
    </div>

    <q-banner v-if="teamCount < 2" class="bg-primary-soft q-mb-md" rounded>
      {{ t(`matches.needTeams_${discipline}`) }}
      <template #action>
        <q-btn
          flat
          no-caps
          color="primary"
          to="/teams"
          :label="t('teams.add')"
        />
      </template>
    </q-banner>

    <p v-if="rows.length === 0" class="text-grey-8">{{
      t(`matches.empty_${discipline}`)
    }}</p>
    <q-list v-else bordered separator>
      <q-item v-for="{ match, state } in rows" :key="match.id">
        <q-item-section>
          <q-item-label class="text-subtitle1">{{ title(match) }}</q-item-label>
          <q-item-label caption>
            {{ formatDate(match.date) }}
            · {{ competitionName(match) }} ·
            {{ t(`level.${match.detailLevel}`) }}
          </q-item-label>
        </q-item-section>
        <q-item-section side class="text-black">
          <div class="text-h6">
            {{ state.setsWon.home }} : {{ state.setsWon.away }}
          </div>
          <div class="text-caption">
            {{
              state.sets.map(s => `${s.score.home}:${s.score.away}`).join(", ")
            }}
          </div>
        </q-item-section>
        <q-item-section side>
          <div class="row q-gutter-xs">
            <q-btn
              color="primary"
              no-caps
              :to="`/matches/${match.id}/scout`"
              :label="t('nav.scout')"
            />
            <q-btn
              outline
              color="primary"
              no-caps
              :to="`/matches/${match.id}/analysis`"
              :label="t('nav.analysis')"
            />
            <q-btn
              flat
              round
              icon="edit"
              :aria-label="t('common.edit')"
              @click="edit(match)"
            />
            <q-btn
              flat
              round
              icon="delete"
              :aria-label="t('common.delete')"
              @click="remove(match)"
            />
          </div>
        </q-item-section>
      </q-item>
    </q-list>

    <MatchDialog v-model="open" :match="selected" />
    <CompetitionDialog v-model="editingCompetitions" />
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useQuasar } from "quasar";
import CompetitionDialog from "@/components/CompetitionDialog.vue";
import MatchDialog from "@/components/MatchDialog.vue";
import { useCompetitionName } from "@/composables/useCompetitionName";
import { discipline } from "@/composables/discipline";
import { formatDate } from "@/composables/useLabels";
import { useBackupStore } from "@/stores/backup";
import { useDataStore } from "@/stores/data";
import { disciplineOf } from "@/domain/rules";
import { computeMatch } from "@/domain/rally";
import type { Match } from "@/domain/types";

const { t } = useI18n();
const $q = useQuasar();
const data = useDataStore();
const backup = useBackupStore();
const open = ref(false);
const editingCompetitions = ref(false);
const competitionName = useCompetitionName();
const selectedId = ref<string | null>(null);
// Über die Kennung, weil ein anderer Tab das Spiel ersetzen kann.
const selected = computed(
  () => data.matches.find(m => m.id === selectedId.value) ?? null
);

const teamCount = computed(
  () => data.teams.filter(x => disciplineOf(x) === discipline.value).length
);

const rows = computed(() =>
  data.matches
    .filter(m => disciplineOf(m) === discipline.value)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(match => ({ match, state: computeMatch(match) }))
);

const title = (match: Match) =>
  `${match.teams.home.name} – ${match.teams.away.name}`;

function edit(match: Match | null) {
  selectedId.value = match?.id ?? null;
  open.value = true;
}

function remove(match: Match) {
  $q.dialog({
    message: t("matches.deleteConfirm", { name: title(match) }),
    cancel: true
  }).onOk(async () => {
    await backup.snapshot();
    await data.deleteMatch(match.id);
  });
}
</script>
