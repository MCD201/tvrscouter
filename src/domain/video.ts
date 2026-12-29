import type { Match } from "./types";

/** Liest die Video-ID aus einem YouTube-Link oder einer reinen ID. */
export function parseYouTubeId(input: string): string | null {
  const text = input.trim();
  const validId = (id: string | null | undefined) =>
    id && /^[\w-]{11}$/.test(id) ? id : null;
  if (validId(text)) return text;

  let url: URL;
  try {
    url = new URL(text.includes("://") ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www|m)\./, "");
  const [first, second] = url.pathname.split("/").filter(Boolean);
  let id: string | null | undefined = null;
  if (host === "youtu.be") {
    id = first;
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id = ["embed", "live", "shorts"].includes(first ?? "")
      ? second
      : url.searchParams.get("v");
  }
  return validId(id);
}

/**
 * Verknüpft live erfasste Events mit dem Video: Das Referenz-Event liegt bei
 * `time`, alle anderen folgen aus dem zeitlichen Abstand der Eingaben.
 * Bereits synchronisierte frühere Events bleiben, damit Videos mit Schnitten
 * (z. B. Satzpausen) abschnittsweise synchronisiert werden können.
 */
export function syncLiveEvents(
  match: Match,
  referenceId: string,
  time: number
): void {
  const index = match.events.findIndex(e => e.id === referenceId);
  const reference = match.events[index];
  if (!reference) return;
  match.events.forEach((event, i) => {
    if (!event.live) return;
    if (i < index && event.videoTime !== null) return;
    event.videoTime = Math.max(0, time + (event.at - reference.at) / 1000);
  });
}

export function formatTime(seconds: number): string {
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}
