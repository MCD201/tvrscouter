import { describe, expect, it } from "vitest";
import { createBackup, parseBackup } from "@/domain/backup";
import {
  beachPlayer,
  computeMatch,
  nextHomeRight,
  suggestNext
} from "@/domain/rally";
import { canRemoveSet } from "@/domain/rules";
import { seasonOf, sideOutRows } from "@/domain/season";
import type { ActionEvent, Match, MatchEvent, Side } from "@/domain/types";
import { action, match, point } from "./helpers";

function beach(events: MatchEvent[] = [], extra: Partial<Match> = {}): Match {
  const base = match();
  const pair = (side: Side) => ({
    ...base.teams[side],
    discipline: "beach" as const,
    players: base.teams[side].players.slice(0, 2)
  });
  return {
    ...base,
    discipline: "beach",
    bestOf: 3,
    teams: { home: pair("home"), away: pair("away") },
    sets: [1, 2, 3].map(number => ({
      number,
      firstServe: "home",
      home: { lineup: ["h1", "h2"], setterId: null },
      away: { lineup: ["a1", "a2"], setterId: null }
    })),
    events,
    ...extra
  };
}
const points = (side: Side, count: number, set = 1) =>
  Array.from({ length: count }, () => ({ ...point(side), set }));
const by = (
  side: Side,
  skill: ActionEvent["skill"],
  quality: ActionEvent["quality"],
  playerId: string
) => action(side, skill, quality, { playerId });
const first = (events: MatchEvent[], extra: Partial<Match> = {}) =>
  computeMatch(beach(events, extra)).sets[0]!;

describe("Beachvolleyball", () => {
  it("wechselt den Aufschläger bei jedem neuen Aufschlagrecht", () => {
    const events: MatchEvent[] = [];
    const servers = (
      ["home", "away", "away", "home", "away", "home"] as const
    ).map(winner => {
      const set = first(events);
      events.push(point(winner));
      return set.lineup[set.serving][0];
    });
    // h1 behält nach dem ersten Punkt, das Gastteam beginnt mit a1.
    expect(servers).toEqual(["h1", "h1", "a1", "a1", "h2", "a2"]);
  });

  it("spielt bis 21, 21 und 15, einen einzelnen Satz bis 21", () => {
    expect(first(points("home", 20)).winner).toBeNull();
    expect(first(points("home", 21)).winner).toBe("home");
    const third = (n: number) =>
      computeMatch(beach(points("away", n, 3))).sets[2]!.winner;
    expect([third(14), third(15)]).toEqual([null, "away"]);

    const single = beach(points("home", 15), { bestOf: 1 });
    single.sets = single.sets.slice(0, 1);
    expect(computeMatch(single).winner).toBeNull();
    single.events = points("home", 21);
    expect(computeMatch(single).winner).toBe("home");
  });

  it("spielt mit Satzlänge 15 alle Sätze bis 15, Seitenwechsel alle 5", () => {
    const short = { setPoints: 15 } as const;
    expect(first(points("home", 14), short).winner).toBeNull();
    expect(first(points("home", 15), short).winner).toBe("home");
    // Auch hier braucht es zwei Punkte Abstand.
    const close = [...points("home", 14), ...points("away", 14)];
    expect(first([...close, point("home")], short).winner).toBeNull();
    expect(first([...close, ...points("home", 2)], short).winner).toBe("home");
    expect(
      [5, 7, 10, 15].map(n => first(points("home", n), short).sideChange)
    ).toEqual([true, false, true, false]);

    const single = beach(points("home", 15), { ...short, bestOf: 1 });
    expect(computeMatch(single).winner).toBe("home");
    // Ausdrücklich 21 gilt wie ohne Angabe, der dritte Satz bleibt bei 15.
    const long = { setPoints: 21 } as const;
    expect(first(points("home", 20), long).winner).toBeNull();
    expect(first(points("home", 21), long).winner).toBe("home");
    const third = computeMatch(beach(points("away", 15, 3), long)).sets[2]!;
    expect(third.winner).toBe("away");
  });

  it("meldet den Seitenwechsel alle 7, im Entscheidungssatz alle 5 Punkte", () => {
    const at = (n: number, set = 1) =>
      computeMatch(beach(points("home", n, set))).sets[set - 1]!.sideChange;
    expect([0, 6, 7, 8, 14, 21].map(n => at(n))).toEqual([
      false,
      false,
      true,
      false,
      true,
      // Der Satz ist zu Ende.
      false
    ]);
    expect([5, 7, 10].map(n => at(n, 3))).toEqual([true, false, true]);
    // Sobald der nächste Ballwechsel läuft, ist der Hinweis weg.
    const open = [...points("home", 7), by("home", "serve", "+", "h1")];
    expect(first(open).sideChange).toBe(false);
    const indoor = match();
    indoor.events = points("home", 7);
    expect(computeMatch(indoor).sets[0]!.sideChange).toBe(false);
  });

  it("dreht das Spielfeld bei jedem Seitenwechsel", () => {
    const right = (n: number, extra: Partial<Match> = {}) =>
      first(points("home", n), extra).homeRight;
    expect([0, 6, 7, 13, 14, 20].map(n => right(n))).toEqual([
      false,
      false,
      true,
      true,
      false,
      false
    ]);
    expect([4, 5, 10].map(n => right(n, { setPoints: 15 }))).toEqual([
      false,
      true,
      false
    ]);
    // Am Satzende (15) wird nicht mehr gewechselt.
    expect(right(15, { setPoints: 15 })).toBe(false);

    // Beginnt das Heimteam rechts, ist alles umgekehrt.
    const m = beach(points("home", 8));
    m.sets[0]!.homeRight = true;
    const state = computeMatch(m);
    expect(state.sets[0]!.homeRight).toBe(false);
    // Der siebte Ballwechsel lief noch vor dem Wechsel.
    expect(
      m.events.slice(5).map(e => state.contexts.get(e.id)!.homeRight)
    ).toEqual([true, true, false]);
  });

  it("schlägt die Seite im nächsten Satz vor", () => {
    expect(nextHomeRight(undefined)).toBe(false);
    // Beach: bleibt wie zuletzt, bei 21:0 nach zwei, bei 21:1 nach drei Wechseln.
    expect(nextHomeRight(first(points("home", 21)))).toBe(false);
    const odd = [...points("away", 1), ...points("home", 21)];
    expect(nextHomeRight(first(odd))).toBe(true);
    // Halle: Die Teams wechseln nach jedem Satz.
    const indoor = match();
    expect(nextHomeRight(computeMatch(indoor).sets[0])).toBe(true);
    indoor.sets[0]!.homeRight = true;
    expect(nextHomeRight(computeMatch(indoor).sets[0])).toBe(false);
  });

  it("schlägt vor, wer als Nächstes spielt", () => {
    const events: MatchEvent[] = [];
    const next = () => suggestNext(first(events), "both");
    expect(next()).toEqual({ side: "home", skill: "serve", playerId: "h1" });
    events.push(by("home", "serve", "+", "h1"));
    expect(next()).toEqual({ side: "away", skill: "receive", playerId: null });
    events.push(by("away", "receive", "+", "a2"));
    expect(next()).toEqual({ side: "away", skill: "attack", playerId: "a2" });
    expect(beachPlayer(first(events), "away", "set")).toBe("a1");
    events.push(by("away", "set", "+", "a1"));
    expect(next()).toEqual({ side: "away", skill: "attack", playerId: "a2" });
    events.push(by("away", "attack", "!", "a2"));
    expect(next()).toEqual({ side: "home", skill: "dig", playerId: null });
    events.push(by("home", "dig", "+", "h1"));
    expect(next()).toEqual({ side: "home", skill: "attack", playerId: "h1" });
  });

  it("zählt Side-out beim Annehmenden, Breakpunkt beim Aufschläger", () => {
    const m = beach([
      // Side-out nach Annahme von a2
      by("home", "serve", "+", "h1"),
      by("away", "receive", "+", "a2"),
      by("away", "attack", "#", "a2"),
      // a1 schlägt ein Ass, der Annahmefehler folgt danach
      by("away", "serve", "#", "a1"),
      by("home", "receive", "=", "h2"),
      // Aufschlagfehler von a1: Side-out ohne Annahme
      by("away", "serve", "=", "a1")
    ]);
    const rows = (side: Side) =>
      sideOutRows([{ match: m, side, state: computeMatch(m) }]).map(row => [
        "player" in row ? (row.player?.id ?? null) : "?",
        `${row.sideOuts}/${row.receiving}`,
        `${row.breakPoints}/${row.serving}`
      ]);
    expect(rows("away")).toEqual([
      ["a1", "0/0", "1/2"],
      ["a2", "1/1", "0/0"],
      [null, "1/1", "1/2"]
    ]);
    expect(rows("home")).toEqual([
      ["h1", "0/0", "0/1"],
      ["h2", "0/1", "0/0"],
      [null, "1/2", "0/1"]
    ]);
  });

  it("rechnet die Saison im Kalenderjahr", () => {
    expect(seasonOf(new Date(2026, 7, 1), -1, "beach")).toEqual({
      from: "2025-01-01",
      to: "2025-12-31"
    });
  });

  it("liest Beach-Sicherungen und prüft die Aufstellung", () => {
    const parse = (m: Match) =>
      parseBackup(
        JSON.stringify(
          createBackup({
            teams: [],
            matches: [m],
            competitions: [],
            persons: [],
            playlists: []
          })
        )
      );
    expect(parse(beach())).not.toBeNull();
    expect(parse(beach([], { setPoints: 15 }))?.matches[0]?.setPoints).toBe(15);
    expect(parse(beach([], { setPoints: 18 as unknown as 15 }))).toBeNull();
    expect(parse(beach([], { discipline: "indoor" }))).toBeNull();
    expect(parse({ ...match(), discipline: "beach" })).toBeNull();
    expect(
      parse(beach([], { discipline: "sand" as unknown as "beach" }))
    ).toBeNull();
  });

  it("lässt nur den letzten leeren Satz entfernen", () => {
    const m = beach(points("home", 1, 1));
    expect([1, 2, 3].map(n => canRemoveSet(m, n))).toEqual([
      false,
      false,
      true
    ]);
  });
});
