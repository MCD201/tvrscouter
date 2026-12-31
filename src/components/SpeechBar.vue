<template>
  <div class="row items-center no-wrap q-gutter-x-sm">
    <q-btn
      round
      unelevated
      :icon="status === 'on' ? 'mic' : 'mic_off'"
      :color="status === 'on' ? 'primary' : 'grey-3'"
      :text-color="status === 'on' ? 'white' : 'black'"
      :aria-label="t('speech.title')"
      :aria-pressed="status !== 'off'"
      @click="toggle"
    />
    <div class="col text-caption" aria-live="polite">
      <div v-if="failure" class="text-negative">
        {{ t(`speech.failure.${failure}`) }}
      </div>
      <div v-else-if="status === 'loading'">{{ t("speech.loading") }}</div>
      <div v-else-if="status === 'off'">
        {{ t("speech.title") }} <kbd>M</kbd>
      </div>
      <div v-else-if="interim" class="text-grey-8">{{ interim }} …</div>
      <template v-else-if="last">
        <div class="text-grey-8">„{{ last.text }}“</div>
        <div
          v-for="(item, index) in last.outcomes"
          :key="index"
          :class="item.ok ? '' : 'text-negative'"
        >
          <q-icon :name="item.ok ? 'check' : 'error_outline'" />
          {{ item.text }}
        </div>
      </template>
      <div v-else>{{ t("speech.listening") }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { Stamp } from "./ScoutPanel.vue";
import { useSpeech, type Heard } from "@/composables/useSpeech";
import { parseSpeech, speechHints, type Phrase } from "@/domain/speech";
import type { Match } from "@/domain/types";

export interface Outcome {
  ok: boolean;
  text: string;
}

const props = defineProps<{
  match: Match;
  clock: () => Stamp;
  /** Führt einen Abschnitt aus; bei `ok: false` entfällt der Rest. */
  execute: (phrase: Phrase, stamp: Stamp) => Outcome;
}>();

const { t } = useI18n();
const last = ref<{ text: string; outcomes: Outcome[] } | null>(null);

const { status, failure, interim, toggle } = useSpeech<Stamp>({
  clock: () => props.clock(),
  hints: () => speechHints(props.match),
  onHeard: heard => (queue = queue.then(() => run(heard)))
});
let queue: Promise<void> = Promise.resolve();

async function run({ text, start, end }: Heard<Stamp>) {
  // Wie bei den Tasten: Ein offener Dialog hat Vorrang.
  if (document.querySelector(".q-dialog")) return;
  const outcomes: Outcome[] = [];
  for (const phrase of parseSpeech(text, props.match)) {
    const outcome = props.execute(phrase, between(start, end, phrase.offset));
    outcomes.push(outcome);
    if (!outcome.ok) break;
    // Der nächste Abschnitt setzt am neuen Spielstand an.
    await nextTick();
  }
  if (!outcomes.length) {
    outcomes.push({ ok: false, text: t("speech.ignored") });
  }
  last.value = { text, outcomes };
}

function between(start: Stamp, end: Stamp, share: number): Stamp {
  const mix = (a: number, b: number) => a + Math.max(0, b - a) * share;
  return {
    at: Math.round(mix(start.at, end.at)),
    videoTime:
      start.videoTime === null || end.videoTime === null
        ? start.videoTime
        : mix(start.videoTime, end.videoTime)
  };
}

defineExpose({ toggle });
</script>
