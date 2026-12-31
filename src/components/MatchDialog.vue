<template>
  <q-dialog v-model="open" persistent @before-show="reset">
    <q-card style="width: 560px; max-width: 95vw">
      <q-form @submit="save">
        <q-card-section class="text-h6">
          {{ match ? t("matches.editTitle") : t("matches.add") }}
        </q-card-section>
        <q-card-section class="q-gutter-y-md q-pt-none">
          <div v-if="!match && teamOptions.length < 2" class="text-negative">
            {{ t(`matches.needTeams_${form.discipline}`) }}
          </div>
          <div v-if="!match" class="row q-col-gutter-sm">
            <q-select
              v-for="side in SIDES"
              :key="side"
              v-model="form[side]"
              class="col"
              outlined
              emit-value
              map-options
              :options="teamOptions"
              :label="t(`matches.${side}`)"
            />
          </div>
          <div v-if="shared" class="text-negative">
            {{ t("matches.shared") }}
          </div>
          <q-input
            v-model="form.date"
            outlined
            stack-label
            type="date"
            :label="t('matches.date')"
          />
          <div class="row items-center no-wrap q-gutter-x-sm">
            <q-select
              v-model="competition"
              class="col"
              outlined
              clearable
              emit-value
              map-options
              :options="competitionOptions"
              :label="t('matches.competition')"
            />
            <q-btn
              flat
              round
              icon="edit"
              :aria-label="t('competitions.title')"
              @click="editing = true"
            >
              <q-tooltip>{{
                t(`competitions.title_${form.discipline}`)
              }}</q-tooltip>
            </q-btn>
          </div>
          <div v-for="group in groups" :key="group.key">
            <div class="text-caption text-grey-8">{{ group.label }}</div>
            <q-btn-toggle
              v-model="form[group.key]"
              no-caps
              spread
              unelevated
              color="grey-3"
              text-color="black"
              toggle-color="primary"
              :options="group.options"
            />
            <div v-if="group.hint" class="text-caption text-grey-8 q-mt-xs">
              {{ group.hint }}
            </div>
          </div>
          <q-btn
            v-if="match"
            flat
            no-caps
            color="primary"
            icon="sync"
            :label="t('matches.refresh')"
            @click="refreshRosters"
          />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn v-close-popup flat no-caps :label="t('common.cancel')" />
          <q-btn
            color="primary"
            no-caps
            type="submit"
            :disable="!valid"
            :label="t('common.save')"
          />
        </q-card-actions>
      </q-form>
    </q-card>
    <CompetitionDialog v-model="editing" />
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { date, uid, useQuasar } from "quasar";
import CompetitionDialog from "./CompetitionDialog.vue";
import { discipline as area } from "@/composables/discipline";
import { useDataStore } from "@/stores/data";
import { competitionId } from "@/domain/competitions";
import { disciplineOf, RULES } from "@/domain/rules";
import { SIDES } from "@/domain/types";
import type {
  DetailLevel,
  Discipline,
  Match,
  Side,
  Team
} from "@/domain/types";

const props = defineProps<{ match: Match | null }>();
const open = defineModel<boolean>({ required: true });

const { t } = useI18n();
const $q = useQuasar();
const data = useDataStore();

interface Form {
  home: string | null;
  away: string | null;
  date: string;
  competition: string | null;
  discipline: Discipline;
  bestOf: Match["bestOf"];
  /** Nur Beach. */
  setPoints: Match["setPoints"] | undefined;
  detailLevel: DetailLevel;
  scouted: Side | "both";
}

function defaultCompetition(discipline: Discipline): string | null {
  const list = data.competitionsFor(discipline);
  const league = competitionId("league", discipline);
  return (list.find(c => c.id === league) ?? list[0])?.id ?? null;
}

const SET_POINTS_KEY = "tvrscouter.setPoints";

/** Neue Spiele folgen der letzten Wahl, ältere ohne Angabe gingen bis 21. */
function defaultSetPoints(discipline: Discipline): Match["setPoints"] {
  const options = RULES[discipline].setPoints;
  const last = Number(localStorage.getItem(SET_POINTS_KEY));
  return (!props.match && options.find(n => n === last)) || options[0];
}

const initial = (
  discipline = props.match ? disciplineOf(props.match) : area.value
): Form => ({
  discipline,
  home: props.match?.teams.home.id ?? null,
  away: props.match?.teams.away.id ?? null,
  date: props.match?.date ?? date.formatDate(Date.now(), "YYYY-MM-DD"),
  // Bei alten Spielen leer lassen, statt still einen Wettbewerb zu setzen.
  competition: props.match
    ? (props.match.competition ?? null)
    : defaultCompetition(discipline),
  bestOf: props.match?.bestOf ?? RULES[discipline].defaultBestOf,
  setPoints: props.match?.setPoints ?? defaultSetPoints(discipline),
  detailLevel: props.match?.detailLevel ?? "medium",
  scouted: props.match?.scouted ?? "both"
});
const form = ref<Form>(initial());

const editing = ref(false);
const competitionOptions = computed(() =>
  data
    .competitionsFor(form.value.discipline)
    .map(c => ({ label: c.name, value: c.id }))
);
/** Ein gelöschter Wettbewerb erscheint als leer statt mit seiner Kennung. */
const competition = computed({
  get: () =>
    data.competitions.find(c => c.id === form.value.competition)?.id ?? null,
  set: id => (form.value.competition = id)
});

const teamOptions = computed(() =>
  data.teams
    .filter(team => disciplineOf(team) === form.value.discipline)
    .map(team => ({ label: team.name, value: team.id }))
);

const setPoints = computed(() => RULES[form.value.discipline].setPoints);

const groups = computed(() => [
  {
    key: "bestOf" as const,
    label: t("matches.bestOf"),
    options: RULES[form.value.discipline].bestOf.map(value => ({
      label: t(`matches.bestOf${value}`),
      value
    }))
  },
  ...(setPoints.value.length
    ? [
        {
          key: "setPoints" as const,
          label: t("matches.setPoints"),
          options: setPoints.value.map(value => ({
            label: t("matches.setPointsValue", { n: value }),
            value
          })),
          hint: form.value.bestOf > 1 ? t("matches.decidingSet") : ""
        }
      ]
    : []),
  {
    key: "detailLevel" as const,
    label: t("matches.level"),
    options: (["simple", "medium", "detailed"] as const).map(value => ({
      label: t(`level.${value}`),
      value
    }))
  },
  {
    key: "scouted" as const,
    label: t("matches.scouted"),
    options: [
      { label: t("matches.both"), value: "both" },
      { label: t("side.home"), value: "home" },
      { label: t("side.away"), value: "away" }
    ]
  }
]);

/** Beach: Niemand kann gegen sich selbst spielen. */
const shared = computed(() => {
  const { home, away } = form.value;
  if (props.match || !home || !away || form.value.discipline !== "beach") {
    return false;
  }
  const idsOf = (teamId: string) =>
    data.teams.find(x => x.id === teamId)?.players.map(p => p.id) ?? [];
  const [first, second] = [idsOf(home), idsOf(away)];
  return data.people.some(
    person =>
      person.ids.some(id => first.includes(id)) &&
      person.ids.some(id => second.includes(id))
  );
});

const valid = computed(
  () =>
    !!form.value.date &&
    !!form.value.home &&
    !!form.value.away &&
    form.value.home !== form.value.away &&
    !shared.value
);

function reset() {
  form.value = initial();
}

const copy = (team: Team): Team => ({
  ...team,
  players: team.players.map(p => ({ ...p }))
});

async function save() {
  const { home, away, setPoints: length, ...rest } = form.value;
  const settings = { ...rest, ...(length && { setPoints: length }) };
  let match: Match;
  if (props.match) {
    match = Object.assign(props.match, settings);
  } else {
    const homeTeam = data.teams.find(x => x.id === home);
    const awayTeam = data.teams.find(x => x.id === away);
    if (!homeTeam || !awayTeam) return;
    match = {
      ...settings,
      id: uid(),
      teams: { home: copy(homeTeam), away: copy(awayTeam) },
      video: null,
      sets: [],
      events: []
    };
  }
  if (!(await data.saveMatch(match))) return;
  if (length && !props.match) {
    localStorage.setItem(SET_POINTS_KEY, String(length));
  }
  open.value = false;
}

/** Übernimmt neue und geänderte Spieler; entfernte bleiben im Spiel erhalten. */
async function refreshRosters() {
  const match = props.match;
  if (!match) return;
  for (const side of SIDES) {
    const current = data.teams.find(x => x.id === match.teams[side].id);
    if (!current) continue;
    const next = copy(current);
    const known = new Set(next.players.map(p => p.id));
    next.players.push(
      ...match.teams[side].players.filter(p => !known.has(p.id))
    );
    match.teams[side] = next;
  }
  if (await data.saveMatch(match)) {
    $q.notify({ type: "positive", message: t("matches.refreshed") });
  }
}
</script>
