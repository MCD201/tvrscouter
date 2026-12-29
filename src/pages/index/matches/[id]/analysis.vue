<template>
  <q-page padding>
    <p v-if="!match || !state">{{ t("common.notFound") }}</p>
    <template v-else>
      <MatchReport
        class="print-only"
        :match="match"
        :state="state"
        :set="set"
      />
      <div class="print-hide">
        <div class="row items-center q-gutter-sm q-mb-md">
          <h1 class="text-h5 q-my-none">
            {{ match.teams.home.name }} {{ state.setsWon.home }} :
            {{ state.setsWon.away }} {{ match.teams.away.name }}
          </h1>
          <q-space />
          <q-btn-toggle
            v-model="side"
            no-caps
            unelevated
            color="grey-3"
            text-color="black"
            toggle-color="primary"
            :options="
              SIDES.map(value => ({ value, label: match!.teams[value].name }))
            "
            @update:model-value="playerId = null"
          />
          <q-select
            v-model="set"
            class="filter"
            dense
            outlined
            emit-value
            map-options
            :options="setOptions"
            :label="t('analysis.set')"
          />
          <q-btn
            flat
            no-caps
            color="primary"
            :to="`/matches/${match.id}/scout`"
            :label="t('nav.scout')"
          />
          <q-btn
            flat
            no-caps
            color="primary"
            icon="download"
            :disable="!rows.length"
            :label="t('analysis.csv')"
            @click="exportCsv"
          />
          <q-btn
            flat
            no-caps
            color="primary"
            icon="print"
            :label="t('analysis.print')"
            @click="print"
          />
        </div>

        <SetWarnings class="q-mb-md" :match="match" :state="state" />

        <q-tabs v-model="tab" no-caps align="left" active-color="primary">
          <q-tab
            v-for="name in TABS"
            :key="name"
            :name="name"
            :label="tabLabel(name)"
          />
        </q-tabs>
        <q-separator class="q-mb-md" />

        <template v-if="tab === 'players'">
          <p v-if="!rows.length" class="text-grey-8">{{
            t("analysis.empty")
          }}</p>
          <template v-else>
            <PlayerTable :data="table" @select="showClips" />
            <p class="text-caption text-grey-8 q-mt-sm">
              {{ t("analysis.playerHint") }}
            </p>
          </template>
        </template>

        <template v-else-if="tab === 'rotation'">
          <SideOutTable :entries="[{ match, side, state }]" :set="set" />
        </template>

        <template v-else>
          <div class="row q-gutter-sm q-mb-md">
            <q-select
              v-for="filter in filters"
              :key="filter.label"
              :model-value="filter.value"
              class="filter"
              dense
              outlined
              emit-value
              map-options
              :options="filter.options"
              :label="filter.label"
              @update:model-value="filter.update"
            />
          </div>

          <AttackTable
            v-if="tab === 'attack'"
            :entries="[{ match, side, state }]"
            :set="set"
            :player-id="playerId"
          />

          <template v-else-if="tab === 'directions'">
            <p v-if="!directionList.length" class="text-grey-8">
              {{ t("analysis.noDirections") }}
            </p>
            <div v-else class="row q-col-gutter-lg">
              <div class="col-12 col-md-8">
                <CourtMap :directions="directionList" />
                <p v-if="missingZones" class="text-caption text-grey-8">
                  {{ t("analysis.withoutZones", { n: missingZones }) }}
                </p>
              </div>
              <div class="col-12 col-md-4">
                <q-markup-table flat bordered dense>
                  <thead>
                    <tr>
                      <th>{{ t("analysis.from") }}</th>
                      <th>{{ t("analysis.to") }}</th>
                      <th>{{ t("analysis.count") }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      v-for="d in [...directionList].reverse()"
                      :key="`${d.start}-${d.end}`"
                    >
                      <td class="text-right">{{ d.start }}</td>
                      <td class="text-right">{{ d.end }}</td>
                      <td class="text-right">{{ d.count }}</td>
                    </tr>
                  </tbody>
                </q-markup-table>
              </div>
            </div>
          </template>

          <div v-else class="row q-col-gutter-md">
            <div class="col-12 col-md-7">
              <MatchVideo ref="video" :match="match" @change="setVideo" />
            </div>
            <div class="col-12 col-md-5">
              <ClipList :match="match" :actions="actions" :player="video" />
            </div>
          </div>
        </template>
      </div>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue";
import { useRoute } from "vue-router";
import { exportFile, useQuasar } from "quasar";
import AttackTable from "@/components/AttackTable.vue";
import ClipList from "@/components/ClipList.vue";
import CourtMap from "@/components/CourtMap.vue";
import MatchReport from "@/components/MatchReport.vue";
import MatchVideo from "@/components/MatchVideo.vue";
import PlayerTable from "@/components/PlayerTable.vue";
import SetWarnings from "@/components/SetWarnings.vue";
import SideOutTable from "@/components/SideOutTable.vue";
import { useLabels } from "@/composables/useLabels";
import { useStatTable } from "@/composables/useStatTable";
import { useDataStore } from "@/stores/data";
import { fileName, toCsv } from "@/domain/csv";
import { computeMatch } from "@/domain/rally";
import { disciplineOf, isBeach, RULES } from "@/domain/rules";
import { hasZones, qualitiesFor, SKILLS } from "@/domain/skills";
import {
  computeStats,
  directions,
  filterActions,
  matchTable
} from "@/domain/stats";
import { SIDES } from "@/domain/types";
import type {
  AttackType,
  Quality,
  Side,
  Skill,
  VideoSource
} from "@/domain/types";

const TABS = ["players", "attack", "rotation", "directions", "clips"] as const;

/** Im Beach gibt es keine Läufer, der Reiter zeigt dort Side-outs. */
const tabLabel = (name: (typeof TABS)[number]) =>
  t(`analysis.${beach.value && name === "rotation" ? "sideOut" : name}`);

const route = useRoute("//matches/[id]/analysis");
const { t, qualityLabel } = useLabels();
const $q = useQuasar();
const data = useDataStore();
const video = useTemplateRef<InstanceType<typeof MatchVideo>>("video");

const match = computed(() => data.matches.find(m => m.id === route.params.id));
const beach = computed(() => !!match.value && isBeach(match.value));
const state = computed(() => (match.value ? computeMatch(match.value) : null));

const tab = ref<(typeof TABS)[number]>("players");
const side = ref<Side>(match.value?.scouted === "away" ? "away" : "home");
const set = ref<number | null>(null);
const playerId = ref<string | null>(null);
const skill = ref<Skill | null>(null);
const quality = ref<Quality | null>(null);
const setterPosition = ref<number | null>(null);
const attackType = ref<AttackType | null>(null);

const all = computed(() => ({ label: t("common.all"), value: null }));

const setOptions = computed(() => [
  all.value,
  ...(match.value?.sets ?? []).map(s => ({
    label: t("set.label", { n: s.number }),
    value: s.number
  }))
]);

const table = computed(() =>
  match.value
    ? matchTable(match.value, side.value, set.value)
    : { rows: [], total: computeStats([]) }
);
const { rows, csvRows } = useStatTable(() => table.value);

// Richtungen vergleichen nur Gleichartiges: Aufschlag oder Angriff.
const directionSkill = computed<Skill>(() =>
  skill.value && hasZones(skill.value) ? skill.value : "attack"
);
const activeSkill = computed(() =>
  tab.value === "directions" ? directionSkill.value : skill.value
);
const activeQuality = computed(() =>
  activeSkill.value &&
  quality.value &&
  qualitiesFor(activeSkill.value, "detailed").includes(quality.value)
    ? quality.value
    : null
);

const actions = computed(() =>
  match.value && state.value
    ? filterActions(match.value, state.value, {
        side: side.value,
        set: set.value,
        playerId: playerId.value,
        skill: activeSkill.value,
        quality: activeQuality.value,
        setterPosition: setterPosition.value,
        attackType: activeSkill.value === "attack" ? attackType.value : null
      })
    : []
);
const directionList = computed(() => directions(actions.value));
const missingZones = computed(
  () => actions.value.filter(a => !a.startZone || !a.endZone).length
);

const filters = computed(() => {
  const roster = match.value?.teams[side.value].players ?? [];
  const skillOptions = SKILLS.map(value => ({
    label: t(`skill.${value}`),
    value
  }));
  const list: {
    label: string;
    value: string | number | null;
    options: { label: string; value: string | number | null }[];
    update: (value: unknown) => void;
  }[] = [
    {
      label: t("scout.player"),
      value: playerId.value,
      options: [
        all.value,
        ...roster.map(p => ({ label: `${p.number} ${p.name}`, value: p.id }))
      ],
      update: (v: unknown) => (playerId.value = v as string | null)
    }
  ];
  if (tab.value === "attack") return list;
  list.push({
    label: t("scout.skill"),
    value: activeSkill.value,
    options:
      tab.value === "directions"
        ? skillOptions.filter(o => hasZones(o.value))
        : [all.value, ...skillOptions],
    update: (v: unknown) => (skill.value = v as Skill | null)
  });
  if (!beach.value) {
    list.push({
      label: t("analysis.setterPosition"),
      value: setterPosition.value,
      options: [
        all.value,
        ...[1, 2, 3, 4, 5, 6].map(value => ({ label: `${value}`, value }))
      ],
      update: (v: unknown) => (setterPosition.value = v as number | null)
    });
  }
  const selected = activeSkill.value;
  if (selected) {
    list.push({
      label: t("scout.quality"),
      value: activeQuality.value,
      options: [
        all.value,
        ...qualitiesFor(selected, "detailed").map(value => ({
          label: `${value} ${qualityLabel(selected, value)}`,
          value
        }))
      ],
      update: (v: unknown) => (quality.value = v as Quality | null)
    });
  }
  if (selected === "attack" && match.value?.detailLevel === "detailed") {
    list.push({
      label: t("scout.attackType"),
      value: attackType.value,
      options: [
        all.value,
        ...RULES[disciplineOf(match.value)].attackTypes.map(value => ({
          label: t(`attackType.${value}`),
          value
        }))
      ],
      update: (v: unknown) => (attackType.value = v as AttackType | null)
    });
  }
  return list;
});

function exportCsv() {
  if (!match.value) return;
  const { teams, date } = match.value;
  const name = fileName(
    date,
    teams.home.name,
    teams.away.name,
    t("analysis.csvFor", { team: teams[side.value].name }),
    set.value ? t("set.label", { n: set.value }) : ""
  );
  if (exportFile(`${name}.csv`, toCsv(csvRows()), "text/csv") !== true) {
    $q.notify({ type: "negative", message: t("analysis.csvFailed") });
  }
}

const print = () => window.print();

function showClips(id: string) {
  playerId.value = id;
  tab.value = "clips";
}

function setVideo(source: VideoSource | null) {
  if (!match.value) return;
  match.value.video = source;
  void data.saveMatch(match.value);
}
</script>

<style scoped lang="scss">
.filter {
  min-width: 150px;
}
</style>
