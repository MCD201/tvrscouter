<template>
  <div class="q-gutter-y-sm">
    <q-btn-toggle
      v-if="match.scouted === 'both'"
      :model-value="side"
      no-caps
      spread
      unelevated
      color="grey-3"
      text-color="black"
      toggle-color="primary"
      :options="SIDES.map(value => ({ value, label: match.teams[value].name }))"
      @update:model-value="selectSide"
    />

    <div class="players">
      <q-btn
        v-for="player in players"
        :key="player.id"
        no-caps
        unelevated
        class="players__item"
        :color="player.id === playerId ? 'primary' : 'grey-3'"
        :text-color="player.id === playerId ? 'white' : 'black'"
        @click="selectPlayer(player.id)"
      >
        <div>
          <div class="text-weight-bold">{{ player.number }}</div>
          <div class="players__name">{{ player.name }}</div>
        </div>
      </q-btn>
    </div>

    <div class="row q-gutter-xs">
      <q-btn
        v-for="item in skills"
        :key="item"
        class="col"
        no-caps
        unelevated
        :disable="!isAllowed(item)"
        :color="item === skill ? 'primary' : 'grey-3'"
        :text-color="item === skill ? 'white' : 'black'"
        @click="selectSkill(item)"
      >
        {{ t(`skill.${item}`) }}&nbsp;<kbd class="text-black">{{
          SKILL_KEYS[item].toUpperCase()
        }}</kbd>
      </q-btn>
    </div>

    <template v-if="detailed && skill && hasZones(skill)">
      <div v-if="skill === 'attack'" class="row q-gutter-xs">
        <q-btn
          v-for="type in attackTypes"
          :key="type"
          class="col"
          dense
          no-caps
          unelevated
          :color="type === draft.attackType ? 'primary' : 'grey-3'"
          :text-color="type === draft.attackType ? 'white' : 'black'"
          @click="selectType(type)"
        >
          {{ t(`attackType.${type}`) }}&nbsp;<kbd class="text-black">{{
            TYPE_KEYS[type].toUpperCase()
          }}</kbd>
        </q-btn>
      </div>
      <CourtMap
        class="court"
        interactive
        :start="draft.startZone"
        :end="draft.endZone"
        @pick="pickZone"
      />
      <div class="text-caption text-center">
        {{
          draft.startZone || draft.endZone
            ? t("scout.zones", {
                start: draft.startZone ?? "–",
                end: draft.endZone ?? "–"
              })
            : t("scout.zonesHint")
        }}
      </div>
    </template>

    <div v-if="skill" class="row q-gutter-xs">
      <q-btn
        v-for="item in qualitiesFor(skill, match.detailLevel)"
        :key="item"
        class="col"
        no-caps
        unelevated
        :disable="!isAllowed(skill)"
        :color="qualityColor(skill, item)"
        @click="commit(item)"
      >
        <div>
          <div>
            <kbd class="text-black">{{ keyOf(item) }}</kbd>
          </div>
          <div class="text-caption">{{ qualityLabel(skill, item) }}</div>
        </div>
      </q-btn>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import CourtMap from "./CourtMap.vue";
import { qualityColor, useLabels } from "@/composables/useLabels";
import {
  beachPlayer,
  courtPlayers,
  isAllowed as canPlay,
  suggestNext,
  type SetState
} from "@/domain/rally";
import { disciplineOf, RULES } from "@/domain/rules";
import { hasZones, qualitiesFor, skillsFor } from "@/domain/skills";
import {
  resolvePhrase,
  type Phrase,
  type SpeechProblem
} from "@/domain/speech";
import { opponent, SIDES } from "@/domain/types";
import type {
  ActionEvent,
  AttackType,
  Match,
  Quality,
  Side,
  Skill,
  Zone
} from "@/domain/types";

export interface Stamp {
  at: number;
  videoTime: number | null;
}
export type NewAction = Omit<ActionEvent, "id" | "set" | "type" | "live">;

const props = defineProps<{
  match: Match;
  state: SetState;
  clock: () => Stamp;
}>();
const emit = defineEmits<{ commit: [action: NewAction] }>();
const { t, qualityLabel } = useLabels();

const SKILL_KEYS: Record<Skill, string> = {
  serve: "a",
  receive: "n",
  set: "z",
  attack: "g",
  block: "b",
  dig: "v"
};
const TYPE_KEYS: Record<AttackType, string> = {
  hard: "h",
  roll: "l",
  tip: "k",
  cut: "c",
  line: "l",
  cross: "d",
  poke: "k"
};
const QUALITY_KEYS: Record<string, Quality> = {
  q: "#",
  w: "+",
  e: "!",
  r: "-",
  t: "/",
  f: "="
};

interface Draft {
  side?: Side;
  /** undefined: noch nichts gewählt, der Vorschlag gilt. */
  skill?: Skill;
  /** null: ausdrücklich ohne Spieler. */
  playerId?: string | null;
  attackType?: AttackType;
  startZone?: Zone;
  endZone?: Zone;
  /** Zeitpunkt der ersten Eingabe, näher an der Aktion als das Speichern. */
  stamp?: Stamp;
  digits: string;
}
const draft = ref<Draft>({ digits: "" });

const suggestion = computed(() =>
  suggestNext(props.state, props.match.scouted)
);
const detailed = computed(() => props.match.detailLevel === "detailed");
const attackTypes = computed(
  () => RULES[disciplineOf(props.match)].attackTypes
);
const skills = computed(() => skillsFor(props.match.detailLevel));

const side = computed(() => draft.value.side ?? suggestion.value.side);
const skill = computed<Skill | null>(() => {
  if (draft.value.skill) return draft.value.skill;
  return side.value === suggestion.value.side ? suggestion.value.skill : null;
});
const playerId = computed<string | null>(() => {
  if (draft.value.playerId !== undefined) return draft.value.playerId;
  if (props.state.beach) {
    return skill.value && beachPlayer(props.state, side.value, skill.value);
  }
  const s = suggestion.value;
  return side.value === s.side && skill.value === s.skill ? s.playerId : null;
});

const players = computed(() =>
  courtPlayers(props.match, props.state, side.value)
);

// Nach jeder Änderung am Spielverlauf beginnt die Eingabe von vorn.
watch(() => [props.match.events.length, props.state.number], reset);

function reset() {
  draft.value = { digits: "" };
}

function touch() {
  draft.value.stamp ??= props.clock();
}

const isAllowed = (item: Skill) => canPlay(props.state, side.value, item);

function selectSide(next: Side) {
  if (next === side.value) return;
  const stamp = draft.value.stamp;
  draft.value = { side: next, digits: "", ...(stamp ? { stamp } : {}) };
  touch();
}

function selectPlayer(id: string | null) {
  touch();
  draft.value.playerId = id;
  draft.value.digits = "";
}

function selectSkill(item: Skill) {
  if (!isAllowed(item)) return;
  touch();
  if (item !== skill.value) {
    delete draft.value.startZone;
    delete draft.value.endZone;
    delete draft.value.attackType;
  }
  draft.value.skill = item;
  draft.value.digits = "";
}

function selectType(type: AttackType) {
  touch();
  draft.value.attackType = type;
}

function pickZone(half: "left" | "right", zone: Zone) {
  touch();
  if (half === "left") draft.value.startZone = zone;
  else draft.value.endZone = zone;
}

function commit(quality: Quality): NewAction | null {
  if (!skill.value || !isAllowed(skill.value)) return null;
  touch();
  const { attackType, startZone, endZone, stamp } = draft.value;
  const zones = detailed.value && hasZones(skill.value);
  const action: NewAction = {
    side: side.value,
    skill: skill.value,
    playerId: playerId.value,
    quality,
    ...(stamp ?? props.clock()),
    ...(zones && startZone ? { startZone } : {}),
    ...(zones && endZone ? { endZone } : {}),
    ...(detailed.value && skill.value === "attack" && attackType
      ? { attackType }
      : {})
  };
  emit("commit", action);
  return action;
}

/** Übernimmt eine Ansage in die Auswahl und speichert sie, wenn sie reicht. */
function speak(
  phrase: Phrase,
  stamp: Stamp
): { action: NewAction | null; problem: SpeechProblem | null } {
  const { pick, quality, problem } = resolvePhrase(
    phrase,
    draft.value,
    props.state,
    props.match
  );
  const { stamp: started, playerId: chosen } = draft.value;
  const isUsed = quality !== null || Object.keys(pick).length > 1;
  // Ein neu genannter Spieler beginnt eine neue Aktion mit eigener Zeit.
  if (isUsed && (!started || (chosen && pick.playerId))) {
    draft.value.stamp = stamp;
  }
  selectSide(pick.side);
  if (pick.skill) selectSkill(pick.skill);
  if (pick.playerId !== undefined) selectPlayer(pick.playerId);
  if (pick.attackType) selectType(pick.attackType);
  if (pick.startZone) pickZone("left", pick.startZone);
  if (pick.endZone) pickZone("right", pick.endZone);
  return { action: quality ? commit(quality) : null, problem };
}

function typeDigit(digit: string) {
  // Nach der Aktionstaste stehen Ziffern für Zonen, davor für Trikotnummern.
  const picked = draft.value.skill;
  if (detailed.value && picked && hasZones(picked)) {
    if (digit === "0") return;
    const zone = Number(digit) as Zone;
    pickZone(
      draft.value.startZone && !draft.value.endZone ? "right" : "left",
      zone
    );
    return;
  }
  const matches = (digits: string) =>
    players.value.some(p => String(p.number).startsWith(digits));
  const longer = draft.value.digits + digit;
  const digits = matches(longer) ? longer : matches(digit) ? digit : "";
  if (!digits) return;
  touch();
  draft.value.digits = digits;
  const player = players.value.find(p => String(p.number) === digits);
  if (player) draft.value.playerId = player.id;
  else delete draft.value.playerId;
}

const keyOf = (quality: Quality) =>
  Object.entries(QUALITY_KEYS)
    .find(([, value]) => value === quality)?.[0]
    .toUpperCase();

/** Verarbeitet eine Taste; false, wenn sie hier keine Bedeutung hat. */
function handleKey(key: string): boolean {
  const lower = key.toLowerCase();
  if (/^\d$/.test(key)) {
    typeDigit(key);
    return true;
  }
  if (key === "Escape") {
    if (!draft.value.stamp) return false;
    reset();
    return true;
  }
  if (lower === "x" && props.match.scouted === "both") {
    selectSide(opponent(side.value));
    return true;
  }
  const item = skills.value.find(s => SKILL_KEYS[s] === lower);
  if (item) {
    selectSkill(item);
    return true;
  }
  if (detailed.value && skill.value === "attack") {
    const type = attackTypes.value.find(k => TYPE_KEYS[k] === lower);
    if (type) {
      selectType(type);
      return true;
    }
  }
  if (skill.value) {
    const available = qualitiesFor(skill.value, props.match.detailLevel);
    const quality =
      QUALITY_KEYS[lower] ?? available.find(q => q === key) ?? null;
    if (quality && available.includes(quality)) {
      commit(quality);
      return true;
    }
  }
  return false;
}

defineExpose({ handleKey, reset, side, speak });
</script>

<style scoped lang="scss">
.players {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
  gap: 4px;
}
.players__name {
  max-width: 76px;
  overflow: hidden;
  font-size: 11px;
  line-height: 1.2;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.players__item {
  padding: 4px;
}
.court {
  max-width: 440px;
  margin-inline: auto;
}
</style>
