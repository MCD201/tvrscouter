import type { ActionEvent, Match, Playlist, PlaylistClip } from "./types";

export interface ResolvedClip {
  clip: PlaylistClip;
  /** null, wenn das Spiel oder die Aktion inzwischen gelöscht ist. */
  source: { match: Match; action: ActionEvent } | null;
  /** Abschnitt im Video, null ohne Video oder Videozeit. */
  range: { from: number; until: number } | null;
}

export const clipRange = (time: number, before: number, after: number) => ({
  from: Math.max(0, time - before),
  until: time + after
});

/** Sucht zu jedem Clip die Aktion; Korrekturen im Spiel wirken dadurch mit. */
export function resolveClips(
  playlist: Playlist,
  matches: readonly Match[]
): ResolvedClip[] {
  const byId = new Map(matches.map(m => [m.id, m]));
  return playlist.clips.map(clip => {
    const match = byId.get(clip.matchId);
    const action = match?.events.find(e => e.id === clip.eventId);
    if (!match || action?.type !== "action") {
      return { clip, source: null, range: null };
    }
    return {
      clip,
      source: { match, action },
      range:
        match.video && action.videoTime !== null
          ? clipRange(action.videoTime, clip.before, clip.after)
          : null
    };
  });
}

/** Hängt Clips an. Aktionen, die schon enthalten sind, bleiben unverändert. */
export function addClips(
  playlist: Playlist,
  clips: readonly PlaylistClip[]
): Playlist {
  const known = new Set(playlist.clips.map(c => c.eventId));
  return {
    ...playlist,
    clips: [...playlist.clips, ...clips.filter(c => !known.has(c.eventId))]
  };
}

export function moveClip(
  playlist: Playlist,
  id: string,
  step: 1 | -1
): Playlist {
  const clips = [...playlist.clips];
  const index = clips.findIndex(c => c.id === id);
  const target = index + step;
  if (index >= 0 && target >= 0 && target < clips.length) {
    clips.splice(target, 0, ...clips.splice(index, 1));
  }
  return { ...playlist, clips };
}
