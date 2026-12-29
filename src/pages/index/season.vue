<template>
  <q-page padding>
    <h1 class="text-h5 q-mt-none q-mb-md print-hide">
      {{ t("season.title") }}
    </h1>
    <p v-if="!team" class="text-grey-8">{{
      t(`season.noMatches_${discipline}`)
    }}</p>
    <template v-else>
      <div class="row q-gutter-sm items-center q-mb-md print-hide">
        <q-btn-toggle
          v-if="discipline === 'beach'"
          v-model="filter.mode"
          no-caps
          unelevated
          color="grey-3"
          text-color="black"
          toggle-color="primary"
          :options="[
            { value: 'person', label: t('season.byPerson') },
            { value: 'team', label: t('season.byTeam') }
          ]"
        />
        <template v-if="person">
          <q-select
            :model-value="person.id"
            class="filter"
            dense
            outlined
            emit-value
            map-options
            :options="personOptions"
            :label="t('scout.player')"
            @update:model-value="selectPerson"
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
          <q-select
            :model-value="partnerId"
            class="filter"
            dense
            outlined
            emit-value
            map-options
            :options="partnerOptions"
            :label="t('season.partner')"
            @update:model-value="filter.partnerId = $event"
          />
        </template>
        <q-select
          v-else
          :model-value="team.id"
          class="filter"
          dense
          outlined
          emit-value
          map-options
          :options="teamOptions"
          :label="t('season.team')"
          @update:model-value="selectTeam"
        />
        <q-select
          v-model="filter.period"
          class="filter"
          dense
          outlined
          emit-value
          map-options
          :options="periodOptions"
          :label="t('season.period')"
        />
        <template v-if="filter.period === 'custom'">
          <q-input
            v-model="filter.from"
            dense
            outlined
            stack-label
            type="date"
            :label="t('season.from')"
          />
          <q-input
            v-model="filter.to"
            dense
            outlined
            stack-label
            type="date"
            :label="t('season.to')"
          />
        </template>
        <q-select
          :model-value="chosenCompetitions.map(o => o.value)"
          class="filter"
          dense
          outlined
          multiple
          emit-value
          map-options
          stack-label
          :options="competitionOptions"
          :display-value="competitionText"
          :label="t('season.competitions')"
          @update:model-value="filter.competitions = $event"
        />
        <q-space />
        <q-btn
          flat
          no-caps
          color="primary"
          icon="download"
          :disable="!table.rows.length"
          :label="t('analysis.csv')"
          @click="exportCsv"
        />
        <q-btn
          flat
          no-caps
          color="primary"
          icon="print"
          :disable="!selected.length"
          :label="t('analysis.print')"
          @click="print"
        />
      </div>

      <div class="print-only q-mb-md">
        <h1 class="text-h6 q-my-none">{{ subject }}</h1>
        <template v-if="person">{{ partnerText }} · </template>
        {{ periodText }} · {{ competitionText }} · {{ matchCount }}
      </div>

      <p v-if="!candidates.length" class="text-grey-8">
        {{ t("season.noneInPeriod") }}
      </p>
      <template v-else>
        <q-banner v-if="mixed" class="bg-primary-soft q-mb-md" rounded>
          {{ t("season.mixed") }}
        </q-banner>

        <section class="q-mb-lg">
          <h2 class="text-subtitle1 q-mt-none q-mb-sm">
            {{ t(person ? "season.perPartner" : "analysis.players") }}
          </h2>
          <p v-if="!table.rows.length" class="text-grey-8">
            {{ t("season.empty") }}
          </p>
          <template v-else>
            <PlayerTable :data="table" @select="selectRow" />
            <p class="text-caption text-grey-8 q-mt-sm print-hide">
              {{ t(person ? "season.partnerHint" : "season.playerHint") }}
            </p>
          </template>
        </section>

        <section v-if="table.total.attack.total" class="q-mb-lg trend">
          <h2 class="text-subtitle1 q-mt-none q-mb-sm">
            {{ t("analysis.attack") }} · {{ playerText }}
          </h2>
          <AttackTable :entries="selected" :player-id="playerId" />
        </section>

        <section class="q-mb-lg trend">
          <div class="row items-center q-gutter-sm q-mb-sm">
            <h2 class="text-subtitle1 q-my-none">
              {{ t("season.trend") }}: {{ metricText }} · {{ playerText }}
            </h2>
            <q-space />
            <q-select
              v-model="filter.metric"
              class="filter print-hide"
              dense
              outlined
              emit-value
              map-options
              :options="metricOptions"
              :label="t('season.metric')"
            />
            <q-select
              v-if="!person"
              :model-value="playerId"
              class="filter print-hide"
              dense
              outlined
              emit-value
              map-options
              :options="playerOptions"
              :label="t('scout.player')"
              @update:model-value="filter.playerId = $event"
            />
          </div>
          <TrendChart
            v-if="hasTrend"
            :points="chartPoints"
            :percent="percent"
            :label="`${metricText}, ${playerText}`"
          />
          <p v-else class="text-grey-8">{{ t("season.noTrend") }}</p>
        </section>

        <div class="row q-col-gutter-lg">
          <section class="col-12 col-lg-6">
            <h2 class="text-subtitle1 q-mt-none q-mb-sm">{{ matchCount }}</h2>
            <q-list bordered separator dense>
              <q-item
                v-for="row in matchRows"
                :key="row.id"
                class="match"
                :class="{ 'print-hide': !row.included }"
              >
                <q-item-section side class="print-hide">
                  <q-checkbox
                    dense
                    :model-value="row.included"
                    :aria-label="t('season.include', { team: row.opponent })"
                    @update:model-value="toggle(row.id)"
                  />
                </q-item-section>
                <q-item-section :class="{ 'text-grey-7': !row.included }">
                  <q-item-label>
                    {{ t("season.against", { team: row.opponent }) }}
                    {{ row.sets }}
                  </q-item-label>
                  <q-item-label caption>{{ row.caption }}</q-item-label>
                </q-item-section>
                <q-item-section side class="text-black">
                  {{ row.value }}
                  <q-item-label v-if="row.attempts" caption>
                    {{ row.attempts }}
                  </q-item-label>
                </q-item-section>
                <q-item-section side class="print-hide">
                  <q-btn
                    flat
                    round
                    dense
                    icon="chevron_right"
                    :to="`/matches/${row.id}/analysis`"
                    :aria-label="t('season.open')"
                  />
                </q-item-section>
              </q-item>
            </q-list>
          </section>

          <section class="col-12 col-lg-6">
            <h2 class="text-subtitle1 q-mt-none q-mb-sm">
              {{
                t(
                  team.discipline === "beach"
                    ? "analysis.sideOut"
                    : "analysis.rotation"
                )
              }}
            </h2>
            <SideOutTable
              :entries="selected"
              :roster="roster"
              :person-id="person?.id ?? null"
            />
          </section>
        </div>
      </template>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { exportFile, useQuasar } from "quasar";
import AttackTable from "@/components/AttackTable.vue";
import PlayerTable from "@/components/PlayerTable.vue";
import SideOutTable from "@/components/SideOutTable.vue";
import TrendChart from "@/components/TrendChart.vue";
import { discipline } from "@/composables/discipline";
import { seasonFilters } from "@/composables/seasonFilter";
import { formatDate, percentLabel, useLabels } from "@/composables/useLabels";
import { useCompetitionName } from "@/composables/useCompetitionName";
import { useStatTable } from "@/composables/useStatTable";
import { useDataStore } from "@/stores/data";
import { NO_COMPETITION } from "@/domain/competitions";
import { fileName, toCsv } from "@/domain/csv";
import { computeMatch } from "@/domain/rally";
import {
  filterMatches,
  hasMixedLevels,
  METRIC_KEYS,
  METRICS,
  partnerOf,
  partners,
  partnerTable,
  playedTeams,
  seasonOf,
  seasonTable,
  setsFor,
  teamMatches,
  trend,
  type Period
} from "@/domain/season";
import { personMatches } from "@/domain/people";
import { opponent } from "@/domain/types";

const { t } = useLabels();
const $q = useQuasar();
const data = useDataStore();

const filter = computed(() => seasonFilters[discipline.value]);

const teams = computed(() =>
  playedTeams(data.matches, data.teams).filter(
    x => x.discipline === discipline.value
  )
);
const team = computed(
  () =>
    teams.value.find(x => x.id === filter.value.teamId) ??
    teams.value[0] ??
    null
);

/** Beach: Personen mit Spielen, die mit den meisten zuerst. */
const played = computed(() =>
  discipline.value === "beach"
    ? data.people
        .map(info => ({
          info,
          entries: personMatches(data.matches, info, data.people)
        }))
        .filter(({ entries }) => entries.length > 0)
        .sort((a, b) => b.entries.length - a.entries.length)
    : []
);
const chosenPerson = computed(() =>
  filter.value.mode === "person"
    ? (played.value.find(x =>
        x.info.ids.includes(filter.value.personId ?? "")
      ) ??
      played.value[0] ??
      null)
    : null
);
const person = computed(() => chosenPerson.value?.info ?? null);
const personOptions = computed(() =>
  played.value.map(({ info }) => ({
    value: info.id,
    label: info.name || t("people.unnamed"),
    caption: t("people.with", { partners: info.partners.join(", ") })
  }))
);

function selectPerson(id: string) {
  filter.value.personId = id;
  filter.value.partnerId = null;
}

const partnerOptions = computed(() => [
  { value: null, label: t("season.allPartners") },
  ...(chosenPerson.value
    ? partners(chosenPerson.value.entries, chosenPerson.value.info.id)
    : []
  ).map(p => ({ value: p.id, label: p.name || t("people.unnamed") }))
]);
const partnerId = computed(() =>
  partnerOptions.value.some(o => o.value === filter.value.partnerId)
    ? filter.value.partnerId
    : null
);
const partnerText = computed(() =>
  partnerId.value
    ? t("season.withPartner", {
        name: partnerOptions.value.find(o => o.value === partnerId.value)!.label
      })
    : t("season.allPartners")
);

const subject = computed(() =>
  person.value
    ? person.value.name || t("people.unnamed")
    : (team.value?.name ?? "")
);

const teamOptions = computed(() =>
  teams.value.map(({ id, name }) => ({ value: id, label: name }))
);

function selectTeam(id: string) {
  filter.value.teamId = id;
  filter.value.playerId = null;
}

const periodOptions = (["current", "previous", "all", "custom"] as const).map(
  value => ({ value, label: t(`season.${value}`) })
);
const period = computed<Period>(() => {
  if (filter.value.period === "all") return { from: "", to: "" };
  if (filter.value.period === "custom")
    return { from: filter.value.from, to: filter.value.to };
  return seasonOf(
    new Date(),
    filter.value.period === "previous" ? -1 : 0,
    discipline.value
  );
});
const periodText = computed(() => {
  const { from, to } = period.value;
  if (!from && !to) return t("season.all");
  return `${from ? formatDate(from) : "…"} – ${to ? formatDate(to) : "…"}`;
});

const competitionName = useCompetitionName();
const competitionOptions = computed(() => [
  ...data
    .competitionsFor(discipline.value)
    .map(c => ({ value: c.id, label: c.name })),
  { value: NO_COMPETITION, label: t("competitions.none") }
]);
/** Gelöschte Wettbewerbe fallen aus der Auswahl. */
const chosenCompetitions = computed(() =>
  competitionOptions.value.filter(o =>
    filter.value.competitions.includes(o.value)
  )
);
const competitionText = computed(
  () => chosenCompetitions.value.map(o => o.label).join(", ") || t("common.all")
);

/** Passend zu den Filtern, auch einzeln abgewählte. */
const candidates = computed(() => {
  const id = person.value?.id;
  const entries = chosenPerson.value
    ? chosenPerson.value.entries.filter(
        entry =>
          !partnerId.value || partnerOf(entry, id!)?.id === partnerId.value
      )
    : teamMatches(data.matches, team.value?.id ?? "");
  return filterMatches(
    entries,
    period.value,
    chosenCompetitions.value.map(o => o.value),
    data.competitions
  ).map(entry => ({ ...entry, state: computeMatch(entry.match) }));
});
const selected = computed(() =>
  candidates.value.filter(
    ({ match }) => !filter.value.excluded.includes(match.id)
  )
);
const matchCount = computed(() =>
  t("season.matches", {
    n: selected.value.length,
    total: candidates.value.length
  })
);

function toggle(id: string) {
  filter.value.excluded = filter.value.excluded.includes(id)
    ? filter.value.excluded.filter(x => x !== id)
    : [...filter.value.excluded, id];
}

const roster = computed(
  () => data.teams.find(x => x.id === team.value?.id)?.players ?? []
);
const table = computed(() =>
  person.value
    ? partnerTable(selected.value, person.value.id)
    : seasonTable(selected.value, roster.value)
);

/** Zeilen sind Spieler des Teams oder Partner der Person. */
function selectRow(id: string) {
  if (person.value) filter.value.partnerId = id;
  else filter.value.playerId = id;
}
const { csvRows } = useStatTable(() => table.value);
const mixed = computed(() => hasMixedLevels(selected.value));

const metricOptions = METRIC_KEYS.map(value => ({
  value,
  label: t(`metric.${value}`)
}));
const metricText = computed(() => t(`metric.${filter.value.metric}`));
const percent = computed(() => "attempts" in METRICS[filter.value.metric]);

const playerOptions = computed(() => [
  { value: null, label: t("season.wholeTeam") },
  ...table.value.rows.flatMap(({ player }) =>
    player
      ? [{ value: player.id, label: `${player.number} ${player.name}`.trim() }]
      : []
  )
]);
/** Ohne Aktionen in der Auswahl fällt der Spieler auf das Team zurück. */
const playerId = computed(() => {
  if (person.value) return person.value.id;
  return playerOptions.value.some(o => o.value === filter.value.playerId)
    ? filter.value.playerId
    : null;
});
const playerText = computed(() =>
  person.value
    ? subject.value
    : playerOptions.value.find(o => o.value === playerId.value)!.label
);

const attemptsText = (attempts: number | null) =>
  attempts === null ? "" : t("season.attempts", { n: attempts });
const valueText = (value: number | null) =>
  percent.value ? percentLabel(value) : `${value ?? "–"}`;

const points = computed(() =>
  trend(selected.value, playerId.value, filter.value.metric)
);
const hasTrend = computed(() => points.value.some(p => p.value !== null));
const chartPoints = computed(() =>
  points.value.map(({ entry: { match, side }, value, attempts }) => ({
    key: match.id,
    label: formatDate(match.date).slice(0, 6),
    details: [
      t("season.against", { team: match.teams[opponent(side)].name }),
      formatDate(match.date),
      attemptsText(attempts)
    ].filter(Boolean),
    value
  }))
);

/** Neueste zuerst; zugleich die Werte des Verlaufs als Tabelle. */
const matchRows = computed(() =>
  candidates.value
    .map(({ match, side, state }) => {
      const point = points.value.find(p => p.entry.match.id === match.id);
      const partner =
        person.value && partnerOf({ match, side }, person.value.id);
      return {
        id: match.id,
        included: !!point,
        opponent: match.teams[opponent(side)].name,
        sets: setsFor(state, side).join(":"),
        caption: [
          formatDate(match.date),
          ...(partner ? [t("season.withPartner", { name: partner.name })] : []),
          competitionName(match),
          t(`level.${match.detailLevel}`)
        ].join(" · "),
        value: point ? valueText(point.value) : "",
        attempts: point ? attemptsText(point.attempts) : ""
      };
    })
    .reverse()
);

function exportCsv() {
  if (!team.value) return;
  const { from, to } = period.value;
  const name = fileName(
    t("season.file"),
    subject.value,
    partnerId.value && person.value ? partnerText.value : "",
    from,
    to
  );
  if (exportFile(`${name}.csv`, toCsv(csvRows()), "text/csv") !== true) {
    $q.notify({ type: "negative", message: t("analysis.csvFailed") });
  }
}

const print = () => window.print();
</script>

<style scoped>
.filter {
  min-width: 180px;
}
.trend,
.match {
  break-inside: avoid;
}
</style>
