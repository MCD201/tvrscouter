import type { Match, MatchEvent } from "./types";

/** Stelle im Spielverlauf, an der nachgetragen wird. */
export interface InsertPoint {
  set: number;
  /** Eintrag direkt davor, null für den Satzanfang. */
  afterId: string | null;
}

function neighbors(match: Match, { set, afterId }: InsertPoint) {
  const events = match.events.filter(e => e.set === set);
  const index = afterId ? events.findIndex(e => e.id === afterId) : -1;
  return { previous: events[index], next: events[index + 1] };
}

/** Das Spiel, wie es an dieser Stelle stand: alles Spätere im Satz fehlt. */
export function matchUntil(match: Match, { set, afterId }: InsertPoint): Match {
  const events = match.events.filter(e => e.set === set);
  const end = afterId ? events.findIndex(e => e.id === afterId) + 1 : 0;
  return { ...match, events: events.slice(0, end) };
}

/** Mitte zwischen den Nachbarn, am Rand der Wert des einzigen Nachbarn. */
function between(a: number | null | undefined, b: number | null | undefined) {
  if (a === null || a === undefined) return b ?? null;
  if (b === null || b === undefined) return a;
  return (a + b) / 2;
}

/**
 * Trägt einen Eintrag nach. Die Uhrzeit kommt von den Nachbarn, sonst läge er
 * nach dem Verknüpfen mit dem Video an der falschen Stelle. Ohne laufendes
 * Video gilt das auch für die Videozeit.
 */
export function insertEvent(
  match: Match,
  point: InsertPoint,
  event: MatchEvent
): void {
  const { previous, next } = neighbors(match, point);
  const inserted: MatchEvent = {
    ...event,
    set: point.set,
    at: between(previous?.at, next?.at) ?? event.at,
    videoTime: event.videoTime ?? between(previous?.videoTime, next?.videoTime)
  };
  let index = match.events.length;
  if (previous) index = match.events.indexOf(previous) + 1;
  else if (next) index = match.events.indexOf(next);
  else {
    const later = match.events.findIndex(e => e.set > point.set);
    if (later >= 0) index = later;
  }
  match.events.splice(index, 0, inserted);
}

/** Der Eintrag vor `id` im selben Satz, null am Satzanfang. */
export function previousId(match: Match, id: string): string | null {
  const event = match.events.find(e => e.id === id);
  const events = match.events.filter(e => e.set === event?.set);
  return events[events.findIndex(e => e.id === id) - 1]?.id ?? null;
}
