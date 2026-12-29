<template>
  <div class="player">
    <video
      v-if="file"
      ref="video"
      :src="fileUrl"
      controls
      playsinline
      preload="auto"
      @error="$emit('error')"
    />
    <div v-else ref="host" class="player__host" />
  </div>
</template>

<script setup lang="ts">
import {
  onBeforeUnmount,
  onMounted,
  shallowRef,
  useTemplateRef,
  watch
} from "vue";
import { loadYouTubeApi, type YouTubePlayer } from "@/composables/youtube";

/** Spielt genau eine Quelle ab: lokale Datei oder YouTube-Video. */
const props = defineProps<{ file?: File | null; youtubeId?: string | null }>();
const emit = defineEmits<{ error: [] }>();

const RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];

const video = useTemplateRef<HTMLVideoElement>("video");
const host = useTemplateRef<HTMLDivElement>("host");
const youtube = shallowRef<YouTubePlayer | null>(null);
const fileUrl = shallowRef<string>();
let disposed = false;

watch(
  () => props.file,
  file => {
    if (fileUrl.value) URL.revokeObjectURL(fileUrl.value);
    fileUrl.value = file ? URL.createObjectURL(file) : undefined;
  },
  { immediate: true }
);

onMounted(async () => {
  if (props.file || !props.youtubeId) return;
  try {
    const api = await loadYouTubeApi();
    if (disposed || !host.value) return;
    const target = document.createElement("div");
    host.value.append(target);
    const player = new api.Player(target, {
      width: "100%",
      height: "100%",
      videoId: props.youtubeId,
      playerVars: { playsinline: 1, rel: 0 },
      events: {
        onReady: () => {
          if (!disposed) youtube.value = player;
        },
        onError: () => emit("error")
      }
    });
  } catch {
    if (!disposed) emit("error");
  }
});

onBeforeUnmount(() => {
  disposed = true;
  youtube.value?.destroy();
  if (fileUrl.value) URL.revokeObjectURL(fileUrl.value);
});

/** Aktuelle Position in Sekunden, null solange nichts geladen ist. */
function getTime(): number | null {
  if (video.value) {
    return video.value.readyState > 0 ? video.value.currentTime : null;
  }
  return youtube.value?.getCurrentTime() ?? null;
}

function seek(time: number) {
  const target = Math.max(0, time);
  if (video.value) video.value.currentTime = target;
  else youtube.value?.seekTo(target, true);
}

function play() {
  if (video.value) video.value.play().catch(() => emit("error"));
  else youtube.value?.playVideo();
}

function pause() {
  if (video.value) video.value.pause();
  else youtube.value?.pauseVideo();
}

function toggle() {
  const playing = video.value
    ? !video.value.paused
    : youtube.value?.getPlayerState() === 1;
  if (playing) pause();
  else play();
}

/** Wechselt zur nächsten Geschwindigkeitsstufe und liefert sie zurück. */
function changeRate(step: 1 | -1): number {
  const current =
    video.value?.playbackRate ?? youtube.value?.getPlaybackRate() ?? 1;
  const index = RATES.indexOf(current) + step;
  const rate = RATES[Math.min(RATES.length - 1, Math.max(0, index))] ?? 1;
  if (video.value) video.value.playbackRate = rate;
  else youtube.value?.setPlaybackRate(rate);
  return rate;
}

function hasEnded(): boolean {
  return video.value?.ended ?? youtube.value?.getPlayerState() === 0;
}

defineExpose({ getTime, hasEnded, seek, play, pause, toggle, changeRate });
</script>

<style scoped lang="scss">
.player {
  aspect-ratio: 16 / 9;
  max-height: 58vh;
  width: 100%;
  background: #000;
}
video,
.player__host,
.player__host :deep(iframe) {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
