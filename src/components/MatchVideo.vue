<template>
  <div>
    <template v-if="playable">
      <VideoPlayer
        :key="playerKey"
        ref="player"
        :file="file"
        :youtube-id="
          match.video?.kind === 'youtube' ? match.video.videoId : null
        "
        @error="failed = true"
      />
      <div class="row items-center q-mt-xs">
        <span v-if="failed" class="text-negative">{{ t("video.failed") }}</span>
        <q-space />
        <q-btn
          flat
          dense
          no-caps
          size="sm"
          icon="link_off"
          :label="t('video.remove')"
          @click="remove"
        />
      </div>
    </template>

    <q-card v-else flat bordered>
      <q-card-section
        v-if="match.video?.kind === 'file'"
        class="row q-gutter-sm"
      >
        <q-btn
          color="primary"
          no-caps
          icon="play_circle"
          :label="t('video.reconnect', { name: match.video.name })"
          @click="reconnect"
        />
        <q-btn
          flat
          no-caps
          icon="link_off"
          :label="t('video.remove')"
          @click="remove"
        />
      </q-card-section>
      <q-card-section v-else class="q-gutter-y-sm">
        <div class="row items-center q-gutter-sm">
          <q-btn
            color="primary"
            no-caps
            icon="movie"
            :label="t('video.choose')"
            @click="choose"
          />
          <q-input
            v-model="link"
            class="col"
            dense
            outlined
            :label="t('video.youtube')"
            :error="linkInvalid"
            :error-message="t('video.youtubeInvalid')"
            hide-bottom-space
            @update:model-value="linkInvalid = false"
            @keydown.enter="applyLink"
          >
            <template #append>
              <q-btn
                flat
                dense
                no-caps
                color="primary"
                :disable="!link"
                :label="t('video.apply')"
                @click="applyLink"
              />
            </template>
          </q-input>
        </div>
        <div class="text-caption text-grey-8">{{ t("video.live") }}</div>
      </q-card-section>
    </q-card>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import { useQuasar } from "quasar";
import VideoPlayer from "./VideoPlayer.vue";
import { forgetVideo, pickVideo, reopenVideo } from "@/composables/videoFiles";
import { parseYouTubeId } from "@/domain/video";
import type { Match, VideoSource } from "@/domain/types";

const props = defineProps<{ match: Match }>();
const emit = defineEmits<{ change: [video: VideoSource | null] }>();

const { t } = useI18n();
const $q = useQuasar();
const player = useTemplateRef<InstanceType<typeof VideoPlayer>>("player");
const file = shallowRef<File | null>(null);
const link = ref("");
const linkInvalid = ref(false);
const failed = ref(false);

const playable = computed(
  () => props.match.video?.kind === "youtube" || file.value !== null
);
const playerKey = computed(() =>
  props.match.video?.kind === "youtube"
    ? props.match.video.videoId
    : `${file.value?.name}-${file.value?.lastModified}`
);

onMounted(async () => {
  if (props.match.video?.kind === "file") {
    file.value = await reopenVideo(props.match.id, false);
  }
});

async function choose() {
  try {
    const picked = await pickVideo(props.match.id);
    if (!picked) return;
    failed.value = false;
    file.value = picked;
    emit("change", { kind: "file", name: picked.name });
  } catch (error) {
    console.error(error);
    $q.notify({ type: "negative", message: t("video.failed") });
  }
}

async function reconnect() {
  file.value = await reopenVideo(props.match.id, true);
  if (!file.value) await choose();
}

function applyLink() {
  const videoId = parseYouTubeId(link.value);
  linkInvalid.value = !videoId;
  if (!videoId) return;
  link.value = "";
  failed.value = false;
  emit("change", { kind: "youtube", videoId });
}

async function remove() {
  file.value = null;
  failed.value = false;
  emit("change", null);
  await forgetVideo(props.match.id);
}

defineExpose({
  getTime: () => player.value?.getTime() ?? null,
  hasEnded: () => player.value?.hasEnded() ?? false,
  seek: (time: number) => player.value?.seek(time),
  play: () => player.value?.play(),
  pause: () => player.value?.pause(),
  toggle: () => player.value?.toggle(),
  changeRate: (step: 1 | -1) => player.value?.changeRate(step) ?? null
});
</script>
