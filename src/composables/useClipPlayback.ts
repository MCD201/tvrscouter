import { nextTick, onBeforeUnmount, ref } from "vue";

export interface ClipPlayer {
  /** null, solange noch kein Video geladen ist. */
  getTime(): number | null;
  hasEnded(): boolean;
  seek(time: number): void;
  play(): void;
  pause(): void;
}

interface PlayableClip {
  id: string;
  from: number;
  until: number;
}

/** Spielt Ausschnitte einzeln oder nacheinander ab. */
export function useClipPlayback(
  clips: () => readonly PlayableClip[],
  player: () => ClipPlayer | null
) {
  const active = ref<string | null>(null);
  let timer: ReturnType<typeof setInterval> | undefined;

  function start(id: string | undefined, continuous: boolean) {
    clearInterval(timer);
    const clip = clips().find(c => c.id === id);
    if (!clip) {
      stop();
      return;
    }
    active.value = clip.id;

    let started = false;
    let arrived = false;
    const tick = () => {
      const current = player();
      const time = current?.getTime() ?? null;
      // Das Video lädt noch oder muss erst wieder verbunden werden.
      if (!current || time === null) return;
      if (!started) {
        started = true;
        current.seek(clip.from);
        current.play();
        return;
      }
      // Direkt nach dem Springen kann noch die alte Position gemeldet werden.
      arrived ||= time >= clip.from - 1 && time < clip.until;
      if (arrived && (time >= clip.until || current.hasEnded())) {
        const list = clips();
        const next = list[list.findIndex(c => c.id === clip.id) + 1];
        if (continuous && next) start(next.id, true);
        else stop();
      }
    };
    const own = setInterval(tick, 200);
    timer = own;
    // Erst nach dem Rendern gehört der Player sicher zum Spiel des Clips.
    void nextTick(() => {
      if (timer === own) tick();
    });
  }

  function stop() {
    clearInterval(timer);
    timer = undefined;
    if (active.value !== null) player()?.pause();
    active.value = null;
  }

  onBeforeUnmount(() => {
    clearInterval(timer);
    timer = undefined;
  });

  return { active, start, stop };
}
