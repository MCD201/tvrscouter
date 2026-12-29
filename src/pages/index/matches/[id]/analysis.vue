<template>
  <q-page padding>
    <p v-if="!match || !state">{{ t("common.notFound") }}</p>
    <template v-else>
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
      </div>

      <q-tabs v-model="tab" no-caps align="left" active-color="primary">
        <q-tab
          v-for="name in TABS"
          :key="name"
          :name="name"
          :label="t(`analysis.${name}`)"
        />
      </q-tabs>
      <q-separator class="q-mb-md" />

      <template v-if="tab === 'players'">
        <p v-if="!rows.length" class="text-grey-8">{{ t("analysis.empty") }}</p>
        <template v-else>
          <q-markup-table flat bordered dense class="stats">
            <thead>
              <tr>
                <th rowspan="2" class="text-left">{{ t("scout.player") }}</th>
                <th rowspan="2">{{ t("analysis.points") }}</th>
                <th rowspan="2">{{ t("analysis.errors") }}</th>
                <th colspan="3" class="group">{{ t("skill.serve") }}</th>
                <th colspan="4" class="group">{{ t("skill.receive") }}</th>
                <th colspan="6" class="group">{{ t("skill.attack") }}</th>
                <th class="group">{{ t("skill.block") }}</th>
                <th class="group">{{ t("skill.dig") }}</th>
              </tr>
              <tr>
                <th class="group">{{ t("analysis.total") }}</th>
                <th>{{ t("analysis.aces") }}</th>
                <th>{{ t("analysis.errors") }}</th>
                <th class="group">{{ t("analysis.total") }}</th>
                <th>{{ t("analysis.errors") }}</th>
                <th>{{ t("analysis.positive") }}</th>
                <th>{{ t("analysis.perfect") }}</th>
                <th class="group">{{ t("analysis.total") }}</th>
                <th>{{ t("analysis.kills") }}</th>
                <th>{{ t("analysis.errors") }}</th>
                <th>{{ t("analysis.blocked") }}</th>
                <th>{{ t("analysis.killRate") }}</th>
                <th>{{ t("analysis.efficiency") }}</th>
                <th class="group">{{ t("analysis.points") }}</th>
                <th class="group">{{ t("analysis.total") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in tableRows"
                :key="row.key"
                :class="{
                  'cursor-pointer': row.playerId,
                  'text-weight-bold': row.total
                }"
                @click="row.playerId && showClips(row.playerId)"
              >
                <td class="text-left">{{ row.label }}</td>
                <td>{{ row.stats.points }}</td>
                <td>{{ row.stats.errors }}</td>
                <td class="group">{{ row.stats.serve.total }}</td>
                <td>{{ row.stats.serve.aces }}</td>
                <td>{{ row.stats.serve.errors }}</td>
                <td class="group">{{ row.stats.receive.total }}</td>
                <td>{{ row.stats.receive.errors }}</td>
                <td>{{ pct(row.stats.receive.positive) }}</td>
                <td>{{ pct(row.stats.receive.perfect) }}</td>
                <td class="group">{{ row.stats.attack.total }}</td>
                <td>{{ row.stats.attack.kills }}</td>
                <td>{{ row.stats.attack.errors }}</td>
                <td>{{ row.stats.attack.blocked }}</td>
                <td>{{ pct(row.stats.attack.killRate) }}</td>
                <td>{{ pct(row.stats.attack.efficiency) }}</td>
                <td class="group">{{ row.stats.blocks }}</td>
                <td class="group">{{ row.stats.digs }}</td>
              </tr>
            </tbody>
          </q-markup-table>
          <p class="text-caption text-grey-8 q-mt-sm">
            {{ t("analysis.playerHint") }}
          </p>
        </template>
      </template>

      <template v-else-if="tab === 'rotation'">
        <p v-if="!hasRotation" class="text-grey-8">
          {{ t("analysis.noRotation") }}
        </p>
        <q-markup-table v-else flat bordered class="rotation">
          <thead>
            <tr>
              <th class="text-left">{{ t("analysis.setterPosition") }}</th>
              <th class="text-left">{{ t("analysis.sideOut") }}</th>
              <th class="text-left">{{ t("analysis.breakPoint") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rotation" :key="row.setterPosition">
              <td>{{ row.setterPosition }}</td>
              <td v-for="cell in rateCells(row)" :key="cell.key">
                <div class="rate">
                  <div class="rate__track">
                    <div
                      class="rate__bar"
                      :style="{ width: `${cell.value ?? 0}%` }"
                    />
                  </div>
                  <span class="rate__value">{{ pct(cell.value) }}</span>
                  <span class="text-grey-8">
                    {{
                      t("analysis.ofTotal", {
                        part: cell.part,
                        total: cell.total
                      })
                    }}
                  </span>
                </div>
              </td>
            </tr>
          </tbody>
        </q-markup-table>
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

        <template v-if="tab === 'directions'">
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
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue";
import { useRoute } from "vue-router";
import ClipList from "@/components/ClipList.vue";
import CourtMap from "@/components/CourtMap.vue";
import MatchVideo from "@/components/MatchVideo.vue";
import { useLabels } from "@/composables/useLabels";
import { useDataStore } from "@/stores/data";
import { computeMatch } from "@/domain/rally";
import { hasZones, qualitiesFor, SKILLS } from "@/domain/skills";
import {
  computeStats,
  directions,
  filterActions,
  percent,
  playerRows,
  rotationRows,
  type RotationRow
} from "@/domain/stats";
import { SIDES } from "@/domain/types";
import type { Quality, Side, Skill, VideoSource } from "@/domain/types";

const TABS = ["players", "rotation", "directions", "clips"] as const;

const route = useRoute("//matches/[id]/analysis");
const { t, qualityLabel } = useLabels();
const data = useDataStore();
const video = useTemplateRef<InstanceType<typeof MatchVideo>>("video");

const match = computed(() => data.matches.find(m => m.id === route.params.id));
const state = computed(() => (match.value ? computeMatch(match.value) : null));

const tab = ref<(typeof TABS)[number]>("players");
const side = ref<Side>(match.value?.scouted === "away" ? "away" : "home");
const set = ref<number | null>(null);
const playerId = ref<string | null>(null);
const skill = ref<Skill | null>(null);
const quality = ref<Quality | null>(null);
const setterPosition = ref<number | null>(null);

const all = computed(() => ({ label: t("common.all"), value: null }));
const pct = (value: number | null) => (value === null ? "–" : `${value} %`);

const setOptions = computed(() => [
  all.value,
  ...(match.value?.sets ?? []).map(s => ({
    label: t("set.label", { n: s.number }),
    value: s.number
  }))
]);

const rows = computed(() =>
  match.value ? playerRows(match.value, side.value, set.value) : []
);

const tableRows = computed(() => {
  if (!match.value || !state.value) return [];
  const total = computeStats(
    filterActions(match.value, state.value, {
      side: side.value,
      set: set.value
    })
  );
  return [
    ...rows.value.map(({ player, stats }) => ({
      key: player?.id ?? "none",
      playerId: player?.id ?? null,
      label: player
        ? `${player.number} ${player.name}`
        : t("common.unknownPlayer"),
      stats,
      total: false
    })),
    {
      key: "total",
      playerId: null,
      label: t("analysis.sum"),
      stats: total,
      total: true
    }
  ];
});

const rotation = computed(() =>
  state.value ? rotationRows(state.value, side.value, set.value) : []
);
const hasRotation = computed(() =>
  rotation.value.some(r => r.receiving + r.serving > 0)
);
const rateCells = (row: RotationRow) => [
  {
    key: "sideOut",
    part: row.sideOuts,
    total: row.receiving,
    value: percent(row.sideOuts, row.receiving)
  },
  {
    key: "breakPoint",
    part: row.breakPoints,
    total: row.serving,
    value: percent(row.breakPoints, row.serving)
  }
];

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
        setterPosition: setterPosition.value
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
  const list = [
    {
      label: t("scout.player"),
      value: playerId.value,
      options: [
        all.value,
        ...roster.map(p => ({ label: `${p.number} ${p.name}`, value: p.id }))
      ],
      update: (v: unknown) => (playerId.value = v as string | null)
    },
    {
      label: t("scout.skill"),
      value: activeSkill.value,
      options:
        tab.value === "directions"
          ? skillOptions.filter(o => hasZones(o.value))
          : [all.value, ...skillOptions],
      update: (v: unknown) => (skill.value = v as Skill | null)
    },
    {
      label: t("analysis.setterPosition"),
      value: setterPosition.value,
      options: [
        all.value,
        ...[1, 2, 3, 4, 5, 6].map(value => ({ label: `${value}`, value }))
      ],
      update: (v: unknown) => (setterPosition.value = v as number | null)
    }
  ];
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
  return list;
});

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
.stats {
  font-variant-numeric: tabular-nums;

  th {
    text-align: right;
  }
  td:not(.text-left) {
    text-align: right;
  }
  .group {
    border-left: 1px solid #d5dae0;
  }
}
.rotation {
  max-width: 900px;
}
.rate {
  display: flex;
  align-items: center;
  gap: 8px;
}
.rate__track {
  width: 160px;
  height: 12px;
}
.rate__bar {
  height: 100%;
  border-radius: 0 4px 4px 0;
  background: #2a78d6;
}
.rate__value {
  min-width: 48px;
  font-variant-numeric: tabular-nums;
}
</style>
