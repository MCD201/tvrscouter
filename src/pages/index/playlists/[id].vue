<template>
  <q-page padding>
    <p v-if="!playlist">{{ t("playlists.notFound") }}</p>
    <template v-else>
      <div class="row items-center q-gutter-sm q-mb-md">
        <q-btn
          flat
          round
          icon="arrow_back"
          to="/playlists"
          :aria-label="t('playlists.title')"
        />
        <h1 class="text-h5 q-my-none">{{ playlist.name }}</h1>
        <span class="text-grey-8">
          {{ t("analysis.clipCount", { n: playlist.clips.length }) }}
        </span>
      </div>

      <p v-if="!clips.length" class="text-grey-8">
        {{ t("playlists.noClips") }}
      </p>
      <div v-else class="row q-col-gutter-md">
        <div class="col-12 col-md-7">
          <template v-if="shown?.source">
            <!-- Je Spiel ein eigener Player, weil jedes sein eigenes Video hat. -->
            <MatchVideo
              :key="shown.source.match.id"
              ref="video"
              :match="shown.source.match"
              @change="setVideo"
            />
            <div class="text-subtitle1 q-mt-sm">{{ title(shown.source) }}</div>
            <div class="text-caption text-grey-8">
              {{ matchLabel(shown.source.match) }}
            </div>
            <p v-if="shown.clip.note" class="text-h6 note q-mt-sm">
              {{ shown.clip.note }}
            </p>
          </template>
        </div>

        <div class="col-12 col-md-5">
          <q-card flat bordered>
            <div class="row items-center q-gutter-sm q-pa-sm">
              <q-btn
                color="primary"
                no-caps
                :icon="active === null ? 'play_arrow' : 'stop'"
                :label="
                  t(active === null ? 'analysis.playAll' : 'analysis.stop')
                "
                :disable="!playable.length"
                @click="active === null ? start(playable[0]?.id, true) : stop()"
              />
              <q-btn
                flat
                round
                icon="skip_previous"
                :disable="!neighbour(-1)"
                :aria-label="t('playlists.previous')"
                @click="start(neighbour(-1), true)"
              />
              <q-btn
                flat
                round
                icon="skip_next"
                :disable="!neighbour(1)"
                :aria-label="t('playlists.next')"
                @click="start(neighbour(1), true)"
              />
              <span v-if="playable.length < clips.length" class="text-grey-8">
                {{
                  t("playlists.unplayable", {
                    n: clips.length - playable.length
                  })
                }}
              </span>
            </div>
            <q-separator />
            <q-list separator class="clips">
              <q-item
                v-for="(item, index) in clips"
                :key="item.clip.id"
                :clickable="!!item.source"
                :active="item.clip.id === shown?.clip.id"
                active-class="bg-primary-soft text-black"
                @click="select(item)"
              >
                <q-item-section side>{{ index + 1 }}</q-item-section>
                <q-item-section>
                  <template v-if="item.source">
                    <q-item-label>
                      {{ title(item.source) }}
                      <q-badge
                        :color="
                          qualityColor(
                            item.source.action.skill,
                            item.source.action.quality
                          )
                        "
                      >
                        {{
                          qualityLabel(
                            item.source.action.skill,
                            item.source.action.quality
                          )
                        }}
                      </q-badge>
                    </q-item-label>
                    <q-item-label caption>
                      {{ matchLabel(item.source.match) }} ·
                      {{ t("set.label", { n: item.source.action.set }) }} ·
                      {{ timeLabel(item.source) }}
                    </q-item-label>
                  </template>
                  <q-item-label v-else>{{ t("playlists.gone") }}</q-item-label>
                  <q-item-label v-if="item.clip.note" class="note">
                    {{ item.clip.note }}
                  </q-item-label>
                </q-item-section>
                <q-item-section side>
                  <div class="row no-wrap">
                    <q-btn
                      flat
                      round
                      dense
                      size="sm"
                      icon="arrow_upward"
                      :disable="index === 0"
                      :aria-label="t('playlists.up')"
                      @click.stop="save(moveClip(playlist, item.clip.id, -1))"
                    />
                    <q-btn
                      flat
                      round
                      dense
                      size="sm"
                      icon="arrow_downward"
                      :disable="index === clips.length - 1"
                      :aria-label="t('playlists.down')"
                      @click.stop="save(moveClip(playlist, item.clip.id, 1))"
                    />
                    <q-btn
                      flat
                      round
                      dense
                      size="sm"
                      icon="edit"
                      :aria-label="t('playlists.editClip')"
                      @click.stop="edit(item.clip)"
                    />
                    <q-btn
                      flat
                      round
                      dense
                      size="sm"
                      icon="close"
                      :aria-label="t('playlists.removeClip')"
                      @click.stop="remove(item.clip.id)"
                    />
                  </div>
                </q-item-section>
              </q-item>
            </q-list>
          </q-card>
        </div>
      </div>
      <ClipDialog
        v-if="editing"
        v-model="editOpen"
        :clip="editing"
        @save="replaceClip"
      />
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from "vue";
import { useRoute } from "vue-router";
import ClipDialog from "@/components/ClipDialog.vue";
import MatchVideo from "@/components/MatchVideo.vue";
import { useClipPlayback } from "@/composables/useClipPlayback";
import { formatDate, qualityColor, useLabels } from "@/composables/useLabels";
import { useDataStore } from "@/stores/data";
import { moveClip, resolveClips, type ResolvedClip } from "@/domain/playlists";
import type {
  Match,
  Playlist,
  PlaylistClip,
  VideoSource
} from "@/domain/types";
import { formatTime } from "@/domain/video";

type Source = NonNullable<ResolvedClip["source"]>;

const route = useRoute("//playlists/[id]");
const { t, qualityLabel, playerLabel } = useLabels();
const data = useDataStore();
const video = useTemplateRef<InstanceType<typeof MatchVideo>>("video");

const playlist = computed(() =>
  data.playlists.find(p => p.id === route.params.id)
);
const clips = computed(() =>
  playlist.value ? resolveClips(playlist.value, data.matches) : []
);
const playable = computed(() =>
  clips.value.flatMap(({ clip, range }) =>
    range ? [{ id: clip.id, ...range }] : []
  )
);

const { active, start, stop } = useClipPlayback(
  () => playable.value,
  () => video.value
);
/** Zuletzt gewählter Clip; er bleibt nach dem Abspielen stehen. */
const selectedId = ref<string | null>(null);
watch(active, id => {
  if (id !== null) selectedId.value = id;
});
watch(playable, list => {
  if (active.value !== null && !list.some(c => c.id === active.value)) stop();
});

const shown = computed(() => {
  const id = active.value ?? selectedId.value;
  return (
    clips.value.find(c => c.clip.id === id && c.source) ??
    clips.value.find(c => c.range) ??
    clips.value.find(c => c.source)
  );
});

/** Abspielbarer Clip vor oder nach dem gezeigten. */
function neighbour(step: 1 | -1): string | undefined {
  const index = clips.value.findIndex(c => c === shown.value);
  const list =
    step === 1
      ? clips.value.slice(index + 1)
      : clips.value.slice(0, Math.max(0, index)).reverse();
  return list.find(c => c.range)?.clip.id;
}

/** Ohne Videozeit wird nur das Spiel gezeigt, etwa um ein Video zu wählen. */
function select(item: ResolvedClip) {
  if (item.range) {
    start(item.clip.id, false);
  } else {
    stop();
    selectedId.value = item.clip.id;
  }
}

const title = ({ match, action }: Source) =>
  `${playerLabel(match, action.side, action.playerId)} · ${t(`skill.${action.skill}`)}`;
const matchLabel = (match: Match) =>
  `${match.teams.home.name} – ${match.teams.away.name}, ${formatDate(match.date)}`;

function timeLabel({ match, action }: Source): string {
  if (!match.video) return t("playlists.noVideo");
  return action.videoTime === null
    ? t("analysis.noTime")
    : formatTime(action.videoTime);
}

const save = (next: Playlist) => void data.savePlaylist(next);

const editOpen = ref(false);
const editing = ref<PlaylistClip | null>(null);
function edit(clip: PlaylistClip) {
  editing.value = clip;
  editOpen.value = true;
}

function replaceClip(clip: PlaylistClip) {
  if (!playlist.value) return;
  save({
    ...playlist.value,
    clips: playlist.value.clips.map(c => (c.id === clip.id ? clip : c))
  });
}

function remove(id: string) {
  if (!playlist.value) return;
  save({
    ...playlist.value,
    clips: playlist.value.clips.filter(c => c.id !== id)
  });
}

function setVideo(source: VideoSource | null) {
  const match = shown.value?.source?.match;
  if (!match) return;
  match.video = source;
  void data.saveMatch(match);
}
</script>

<style scoped>
.clips {
  max-height: 70vh;
  overflow-y: auto;
}
.note {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
