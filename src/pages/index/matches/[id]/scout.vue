<template>
  <q-page padding>
    <p v-if="!match">{{ t("common.notFound") }}</p>
    <div v-else class="row q-col-gutter-md">
      <div class="col-12 col-md-7">
        <MatchVideo ref="video" :match="match" @change="setVideo" />

        <q-card flat bordered class="q-mt-sm">
          <div class="row items-center q-pa-sm">
            <div class="text-subtitle1">{{ t("scout.log") }}</div>
            <q-space />
            <q-btn-toggle
              v-if="match.sets.length > 1"
              v-model="shownSet"
              dense
              no-caps
              unelevated
              padding="2px 10px"
              color="grey-3"
              text-color="black"
              toggle-color="primary"
              :options="
                match.sets.map(s => ({
                  value: s.number,
                  label: t('set.label', { n: s.number })
                }))
              "
            />
            <q-btn
              flat
              dense
              no-caps
              icon="undo"
              :disable="!undoId"
              :label="t('scout.undo')"
              @click="undo"
            />
            <q-btn
              flat
              dense
              round
              icon="redo"
              :disable="!removed.length"
              :aria-label="t('scout.redo')"
              @click="redo"
            >
              <q-tooltip>{{ t("scout.redo") }}</q-tooltip>
            </q-btn>
          </div>
          <q-separator />
          <EventLog
            class="log"
            :match="match"
            :state="state"
            :set="shownSet"
            :insertion="insertion?.set === shownSet ? insertion : null"
            @insert="startInsert"
            @seek="time => video?.seek(time - 2)"
            @sync="sync"
            @edit="editing = $event"
            @remove="removeEvent"
          />
        </q-card>
      </div>

      <div class="col-12 col-md-5">
        <SetWarnings
          class="q-mb-sm"
          showable
          :match="match"
          :state="state"
          @show="shownSet = $event"
        />
        <q-banner v-if="insertion" class="bg-primary-soft q-mb-sm" rounded>
          <div class="text-weight-bold">
            {{ t("scout.insertTitle", { n: insertion.set }) }}
          </div>
          {{ t("scout.insertHint") }}
          <template #action>
            <q-btn
              flat
              no-caps
              color="primary"
              :label="t('scout.insertDone')"
              @click="stopInsert"
            />
          </template>
        </q-banner>
        <q-card flat bordered>
          <q-card-section>
            <div class="row items-center no-wrap text-center">
              <div v-for="side in SIDES" :key="side" class="col">
                <div class="text-subtitle1 ellipsis">
                  <q-icon
                    v-if="current?.serving === side"
                    name="sports_volleyball"
                    color="primary"
                  />
                  {{ match.teams[side].name }}
                </div>
                <div class="text-h3">{{ current?.score[side] ?? 0 }}</div>
                <div class="text-caption">
                  {{ statusLabel(side) }}
                </div>
              </div>
            </div>
            <div class="row items-center justify-center q-gutter-sm">
              <span v-if="current">
                {{ t("set.label", { n: current.number }) }} ({{
                  state.setsWon.home
                }}:{{ state.setsWon.away }})
              </span>
              <q-btn
                v-if="current"
                flat
                dense
                no-caps
                color="primary"
                :label="t(beach ? 'set.order' : 'set.edit')"
                @click="openSet(current.number)"
              />
              <q-btn
                flat
                dense
                no-caps
                color="primary"
                :to="`/matches/${match.id}/analysis`"
                :label="t('nav.analysis')"
              />
              <q-btn
                flat
                dense
                round
                icon="keyboard"
                :aria-label="t('scout.shortcuts')"
                @click="help = true"
              />
            </div>
          </q-card-section>

          <q-separator />

          <q-banner v-if="current?.sideChange" class="bg-amber-2" dense>
            <template #avatar><q-icon name="sync_alt" /></template>
            {{ t("scout.sideChange") }}
          </q-banner>

          <template v-if="current">
            <SpeechBar
              ref="speech"
              class="q-px-md q-py-sm"
              :match="match"
              :clock="clock"
              :execute="runPhrase"
            />
            <q-separator />
          </template>

          <q-card-section v-if="current && !current.winner">
            <ScoutPanel
              ref="panel"
              :match="match"
              :state="current"
              :clock="clock"
              @commit="addAction"
            />
            <div class="row q-gutter-xs q-mt-sm">
              <q-btn
                v-for="side in SIDES"
                :key="side"
                outline
                no-caps
                class="col"
                :label="t('scout.point', { team: match.teams[side].name })"
                @click="addPoint(side)"
              />
              <q-btn
                v-if="!beach"
                outline
                no-caps
                icon="swap_horiz"
                :label="t('scout.substitution')"
                @click="substituting = true"
              />
            </div>
          </q-card-section>

          <q-card-section v-else-if="insertion" class="text-center">
            {{ t("scout.insertSetOver") }}
          </q-card-section>

          <q-card-section v-else class="text-center q-gutter-y-md">
            <div v-if="current?.winner" class="text-h6">
              {{
                state.winner
                  ? t("set.matchWon", { team: match.teams[state.winner].name })
                  : t("set.won", { team: match.teams[current.winner].name })
              }}
            </div>
            <q-btn
              v-if="!state.winner"
              color="primary"
              size="lg"
              no-caps
              :label="t('set.start', { n: match.sets.length + 1 })"
              @click="openSet(match.sets.length + 1)"
            />
          </q-card-section>
        </q-card>
      </div>

      <component
        :is="beach ? BeachSetDialog : SetDialog"
        v-model="setOpen"
        :match="match"
        :number="setNumber"
        @save="saveSet"
        @remove="removeSet"
      />
      <SubstitutionDialog
        v-if="current && !beach"
        v-model="substituting"
        :match="match"
        :state="current"
        :side="panel?.side ?? 'home'"
        @save="substitute"
      />
      <ActionDialog
        :match="match"
        :action="editing"
        :clock="() => video?.getTime() ?? null"
        @save="replaceAction"
        @close="editing = null"
      />
      <q-dialog v-model="help">
        <q-card style="width: 520px">
          <q-card-section class="text-h6">
            {{ t("scout.shortcuts") }}
          </q-card-section>
          <q-list dense>
            <q-item v-for="[keys, label] in shortcuts" :key="label">
              <q-item-section side style="width: 170px">
                <div>
                  <kbd
                    v-for="key in keys.split(' ')"
                    :key="key"
                    class="q-mr-xs"
                  >
                    {{ key }}
                  </kbd>
                </div>
              </q-item-section>
              <q-item-section>{{ t(`keys.${label}`) }}</q-item-section>
            </q-item>
          </q-list>
          <q-card-section class="text-h6">
            {{ t("speech.title") }}
          </q-card-section>
          <q-card-section class="q-pt-none">
            {{ t("speech.help") }}
          </q-card-section>
          <q-list dense>
            <q-item v-for="key in SPEECH_EXAMPLES" :key="key">
              <q-item-section side style="width: 220px">
                „{{ t(`speech.example.${key}.say`) }}“
              </q-item-section>
              <q-item-section>
                {{ t(`speech.example.${key}.result`) }}
              </q-item-section>
            </q-item>
          </q-list>
          <q-card-actions align="right">
            <q-btn v-close-popup flat no-caps :label="t('common.close')" />
          </q-card-actions>
        </q-card>
      </q-dialog>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  useTemplateRef,
  watch
} from "vue";
import { useRoute } from "vue-router";
import { uid, useQuasar } from "quasar";
import ActionDialog from "@/components/ActionDialog.vue";
import EventLog from "@/components/EventLog.vue";
import MatchVideo from "@/components/MatchVideo.vue";
import ScoutPanel, {
  type NewAction,
  type Stamp
} from "@/components/ScoutPanel.vue";
import BeachSetDialog from "@/components/BeachSetDialog.vue";
import SpeechBar, { type Outcome } from "@/components/SpeechBar.vue";
import SetWarnings from "@/components/SetWarnings.vue";
import SetDialog from "@/components/SetDialog.vue";
import SubstitutionDialog from "@/components/SubstitutionDialog.vue";
import { useLabels } from "@/composables/useLabels";
import { useDataStore } from "@/stores/data";
import {
  insertEvent,
  matchUntil,
  previousId,
  type InsertPoint
} from "@/domain/insert";
import { isBeach } from "@/domain/rules";
import { computeMatch } from "@/domain/rally";
import type { Phrase, SpeechCommand, SpeechProblem } from "@/domain/speech";
import { SIDES } from "@/domain/types";
import type {
  ActionEvent,
  MatchEvent,
  SetSetup,
  Side,
  VideoSource
} from "@/domain/types";
import { syncLiveEvents } from "@/domain/video";

const SHORTCUTS = [
  ["0 – 9", "player"],
  ["X", "side"],
  ["A N Z G B V", "skills"],
  ["Q W E R T F", "quality"],
  ["H L K", "type"],
  ["1 – 9", "zones"],
  ["P", "point"],
  ["Leertaste", "play"],
  ["← →", "seek"],
  [", .", "rate"],
  ["S", "substitution"],
  ["Strg+Z", "undo"],
  ["Strg+Y", "redo"],
  ["Esc", "escape"],
  ["M", "speech"]
] as const;
const SPEECH_EXAMPLES = [
  "full",
  "short",
  "zones",
  "chain",
  "point",
  "undo",
  "video"
] as const;

const route = useRoute("//matches/[id]/scout");
const { t, playerLabel, qualityLabel } = useLabels();
const $q = useQuasar();
const data = useDataStore();

const video = useTemplateRef<InstanceType<typeof MatchVideo>>("video");
const panel = useTemplateRef<InstanceType<typeof ScoutPanel>>("panel");
const speech = useTemplateRef<InstanceType<typeof SpeechBar>>("speech");

const match = computed(() => data.matches.find(m => m.id === route.params.id));
const beach = computed(() => !!match.value && isBeach(match.value));
/** Im Beach gibt es andere Angriffsarten und keine Wechsel. */
const shortcuts = computed(() =>
  SHORTCUTS.filter(([, label]) => !beach.value || label !== "substitution").map(
    ([keys, label]) =>
      beach.value && label === "type"
        ? (["H C L D K", "beachType"] as const)
        : ([keys, label] as const)
  )
);
const state = computed(() =>
  match.value
    ? computeMatch(match.value)
    : {
        sets: [],
        setsWon: { home: 0, away: 0 },
        winner: null,
        contexts: new Map()
      }
);

/** Gesetzt, solange nachgetragen wird; `added` sind die neuen Einträge. */
const insertion = ref<(InsertPoint & { added: string[] }) | null>(null);

/** Stand, an dem die nächste Eingabe ansetzt. */
const current = computed(() => {
  const point = insertion.value;
  if (!match.value || !point) return state.value.sets.at(-1) ?? null;
  return (
    computeMatch(matchUntil(match.value, point)).sets.find(
      s => s.number === point.set
    ) ?? null
  );
});
const currentEvents = computed(
  () => match.value?.events.filter(e => e.set === current.value?.number) ?? []
);

interface Removed {
  event: MatchEvent;
  index: number;
  /** Beim Nachtragen entstanden, kehrt also auch dorthin zurück. */
  added: boolean;
}
/** Entfernte Einträge seit der letzten Eingabe, der neueste zuletzt. */
const removed = ref<Removed[]>([]);

/** Beim Nachtragen nur Nachgetragenes, nie das Ende des Satzes. */
const undoId = computed(() =>
  insertion.value
    ? insertion.value.added.at(-1)
    : currentEvents.value.at(-1)?.id
);

const shownSet = ref(match.value?.sets.length ?? 1);
watch(
  () => match.value?.sets.length,
  n => (shownSet.value = n || 1)
);

const setOpen = ref(false);
const setNumber = ref(1);
const substituting = ref(false);
const editing = ref<ActionEvent | null>(null);
const help = ref(false);

/** Halle: Läuferposition. Beach: wer beim aufschlagenden Team dran ist. */
function statusLabel(side: Side): string {
  const set = current.value;
  if (!match.value || !set) return "–";
  if (beach.value) {
    return set.serving === side
      ? t("scout.server", {
          player: playerLabel(match.value, side, set.lineup[side][0] ?? null)
        })
      : "–";
  }
  const position = set.setterPosition[side];
  return position ? t("scout.rotation", { n: position }) : "–";
}

function save() {
  if (match.value) void data.saveMatch(match.value);
}

const clock = (): Stamp => ({
  at: Date.now(),
  videoTime: video.value?.getTime() ?? null
});

function append(event: MatchEvent) {
  if (!match.value) return;
  removed.value = [];
  if (insertion.value) {
    insertEvent(match.value, insertion.value, event);
    insertion.value.afterId = event.id;
    insertion.value.added.push(event.id);
  } else {
    match.value.events.push(event);
  }
  save();
}

function startInsert(afterId: string | null) {
  insertion.value = { set: shownSet.value, afterId, added: [] };
  panel.value?.reset();
  const time = match.value?.events.find(e => e.id === afterId)?.videoTime;
  if (typeof time === "number") video.value?.seek(time);
}

function stopInsert() {
  insertion.value = null;
  panel.value?.reset();
}

// Ein anderer Tab kann die Stelle entfernt haben.
watch(match, value => {
  removed.value = [];
  const point = insertion.value;
  if (!point) return;
  const exists = point.afterId
    ? value?.events.some(e => e.id === point.afterId)
    : value?.sets.some(s => s.number === point.set);
  if (!exists) stopInsert();
});

function dropEvent(id: string) {
  if (!match.value) return;
  const point = insertion.value;
  const index = match.value.events.findIndex(e => e.id === id);
  const event = match.value.events[index];
  if (!event) return;
  const added = point?.added.includes(id) ?? false;
  removed.value.push({ event, index, added });
  if (point) {
    if (point.afterId === id) point.afterId = previousId(match.value, id);
    point.added = point.added.filter(x => x !== id);
  }
  match.value.events = match.value.events.filter(e => e.id !== id);
  save();
}

function base(stamp: Stamp) {
  return {
    id: uid(),
    set: current.value?.number ?? 1,
    ...stamp,
    live: stamp.videoTime === null
  };
}

function addAction(action: NewAction) {
  append({
    ...action,
    ...base({ at: action.at, videoTime: action.videoTime }),
    type: "action"
  });
}

function addPoint(side: Side, stamp = clock()) {
  append({ ...base(stamp), type: "point", side });
}

function substitute(side: Side, outId: string, inId: string) {
  append({ ...base(clock()), type: "substitution", side, outId, inId });
}

function undo() {
  if (undoId.value) dropEvent(undoId.value);
}

function redo() {
  const last = removed.value.pop();
  if (!match.value || !last) return;
  const { event, index, added } = last;
  match.value.events.splice(index, 0, event);
  const point = insertion.value;
  if (
    point &&
    added &&
    point.set === event.set &&
    point.afterId === previousId(match.value, event.id)
  ) {
    point.afterId = event.id;
    point.added.push(event.id);
  }
  shownSet.value = event.set;
  save();
}

function removeEvent(id: string) {
  $q.dialog({ message: t("scout.deleteConfirm"), cancel: true }).onOk(() =>
    dropEvent(id)
  );
}

function replaceAction(action: ActionEvent) {
  if (!match.value) return;
  match.value.events = match.value.events.map(e =>
    e.id === action.id ? action : e
  );
  save();
}

function sync(id: string) {
  const time = video.value?.getTime() ?? null;
  if (!match.value || time === null) return;
  syncLiveEvents(match.value, id, time);
  // Entfernte Einträge kämen sonst ohne passende Videozeit zurück.
  removed.value = [];
  save();
  $q.notify({ type: "positive", message: t("scout.synced") });
}

function setVideo(source: VideoSource | null) {
  if (!match.value) return;
  match.value.video = source;
  save();
}

function openSet(number: number) {
  setNumber.value = number;
  setOpen.value = true;
}

function saveSet(setup: SetSetup) {
  if (!match.value) return;
  const index = match.value.sets.findIndex(s => s.number === setup.number);
  if (index < 0) match.value.sets.push(setup);
  else match.value.sets[index] = setup;
  save();
}

function removeSet() {
  insertion.value = null;
  removed.value = [];
  match.value?.sets.pop();
  setOpen.value = false;
  save();
}

function seekBy(seconds: number) {
  const time = video.value?.getTime() ?? null;
  if (time !== null) video.value?.seek(time + seconds);
}

function changeRate(step: 1 | -1) {
  const rate = video.value?.changeRate(step);
  if (!rate) return;
  $q.notify({
    message: `${t("video.speed")}: ${rate}×`,
    timeout: 800,
    group: "rate"
  });
}

const COMMANDS: Record<SpeechCommand, () => void> = {
  undo,
  redo,
  discard: () => panel.value?.reset(),
  play: () => video.value?.play(),
  pause: () => video.value?.pause(),
  back: () => seekBy(-5),
  forward: () => seekBy(5),
  slower: () => changeRate(-1),
  faster: () => changeRate(1)
};

function problemText({ code, value = "" }: SpeechProblem): string {
  const isSkill = code === "skill" || code === "rating";
  return t(`speech.problem.${code}`, {
    value: isSkill ? t(`skill.${value}`) : value
  });
}

/** Führt einen Abschnitt einer Ansage aus und beschreibt das Ergebnis. */
function runPhrase(phrase: Phrase, stamp: Stamp): Outcome {
  const { command, point } = phrase.said;
  if (command) {
    COMMANDS[command]();
    return { ok: true, text: t(`speech.command.${command}`) };
  }
  if (!match.value || !panel.value) {
    return { ok: false, text: problemText({ code: "setOver" }) };
  }
  if (point) {
    addPoint(point, stamp);
    const team = match.value.teams[point].name;
    return { ok: true, text: t("scout.point", { team }) };
  }
  const { action, problem } = panel.value.speak(phrase, stamp);
  if (problem) return { ok: false, text: problemText(problem) };
  if (!action) return { ok: true, text: t("speech.incomplete") };
  const { side, playerId, skill, quality } = action;
  return {
    ok: true,
    text: [
      playerLabel(match.value, side, playerId),
      t(`skill.${skill}`),
      qualityLabel(skill, quality)
    ].join(" · ")
  };
}

/** Liefert true, wenn die Taste verarbeitet wurde. */
function handleKey(event: KeyboardEvent): boolean {
  if (event.ctrlKey || event.metaKey) {
    const key = event.key.toLowerCase();
    if (key === "y" || (key === "z" && event.shiftKey)) redo();
    else if (key === "z") undo();
    else return false;
    return true;
  }
  if (event.altKey) return false;
  switch (event.key) {
    case " ":
      video.value?.toggle();
      return true;
    case "ArrowLeft":
    case "ArrowRight":
      seekBy(event.key === "ArrowLeft" ? -5 : 5);
      return true;
    case ",":
    case ".":
      changeRate(event.key === "," ? -1 : 1);
      return true;
  }
  if (event.key.toLowerCase() === "m" && speech.value) {
    speech.value.toggle();
    return true;
  }
  if (event.key === "Escape") {
    if (panel.value?.handleKey(event.key)) return true;
    if (!insertion.value) return false;
    stopInsert();
    return true;
  }
  if (!panel.value) return false;
  if (event.key.toLowerCase() === "p") {
    addPoint(panel.value.side);
    return true;
  }
  if (event.key.toLowerCase() === "s" && !beach.value) {
    substituting.value = true;
    return true;
  }
  return panel.value.handleKey(event.key);
}

function onKeydown(event: KeyboardEvent) {
  const target = event.target as HTMLElement | null;
  if (
    target?.closest?.("input, textarea, [contenteditable], .q-dialog") ||
    document.querySelector(".q-dialog")
  ) {
    return;
  }
  // Gedrückt gehaltene Tasten dürfen nur beim Spulen wiederholen.
  if (event.repeat && !event.key.startsWith("Arrow")) return;
  if (handleKey(event)) {
    event.preventDefault();
    event.stopPropagation();
    // Sonst löst die Leertaste den zuletzt geklickten Knopf aus.
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }
}

/** Ein Klick ins YouTube-Fenster würde sonst alle Tastenkürzel schlucken. */
function onWindowBlur() {
  setTimeout(() => {
    if (document.activeElement instanceof HTMLIFrameElement) {
      document.activeElement.blur();
      window.focus();
    }
  }, 200);
}

onMounted(() => {
  window.addEventListener("keydown", onKeydown, { capture: true });
  window.addEventListener("blur", onWindowBlur);
});
onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeydown, { capture: true });
  window.removeEventListener("blur", onWindowBlur);
});
</script>

<style scoped>
.log {
  max-height: 34vh;
  overflow-y: auto;
}
</style>
