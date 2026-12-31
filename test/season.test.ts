import { describe, expect, it } from "vitest";
import { axisTicks } from "@/domain/axis";
import { createBackup, parseBackup } from "@/domain/backup";
import { DEFAULT_COMPETITIONS } from "@/domain/competitions";
import { computeMatch } from "@/domain/rally";
import {
  filterMatches,
  hasMixedLevels,
  playedTeams,
  seasonOf,
  sideOutRows,
  seasonTable,
  teamMatches,
  trend,
  type Period
} from "@/domain/season";
import type { ActionEvent, Match } from "@/domain/types";
import { action, match } from "./helpers";

function game(id: string, date: string, extra: Partial<Match> = {}): Match {
  return { ...match(), id, date, ...extra };
}
/** Team "h" tritt auswärts an. */
function away(m: Match): Match {
  return { ...m, teams: { home: m.teams.away, away: m.teams.home } };
}
const attacks = (
  side: "home" | "away",
  playerId: string | null,
  qualities: string
): ActionEvent[] =>
  qualities
    .split("")
    .map(q =>
      action(side, "attack", q as ActionEvent["quality"], { playerId })
    );

describe("Saison", () => {
  it("reicht vom 1. Juli bis 30. Juni", () => {
    expect(seasonOf(new Date(2026, 11, 29))).toEqual({
      from: "2026-07-01",
      to: "2027-06-30"
    });
    expect(seasonOf(new Date(2026, 5, 30)).from).toBe("2025-07-01");
    expect(seasonOf(new Date(2026, 6, 1), -1).from).toBe("2025-07-01");
  });

  it("filtert nach Zeitraum und Wettbewerb", () => {
    const entries = teamMatches(
      [
        game("c", "2026-09-03", { competition: "cup" }),
        game("a", "2026-09-01", { competition: "league" }),
        // Ein gelöschter Wettbewerb zählt wie keiner.
        game("b", "2026-09-02", { competition: "weg" })
      ],
      "h"
    );
    const ids = (period: Period, chosen: string[]) =>
      filterMatches(entries, period, chosen, DEFAULT_COMPETITIONS).map(
        e => e.match.id
      );
    expect(ids({ from: "", to: "" }, [])).toEqual(["a", "b", "c"]);
    expect(ids({ from: "2026-09-02", to: "2026-09-02" }, [])).toEqual(["b"]);
    expect(ids({ from: "", to: "" }, ["cup", "none"])).toEqual(["b", "c"]);
  });

  it("summiert Heim- und Auswärtsspiele, Quoten aus allen Aktionen", () => {
    const first = game("1", "2026-09-01");
    first.events = [
      ...attacks("home", "h3", "#"),
      ...attacks("away", "a3", "###")
    ];
    const second = away(game("2", "2026-09-08"));
    second.events = [
      ...attacks("away", "h3", "#=!"),
      ...attacks("away", "h4", "#")
    ];
    const entries = teamMatches([second, first], "h");
    const roster = [{ id: "h3", number: 13, name: "Neu", position: null }];
    const table = seasonTable(entries, roster);

    expect(table.matches).toBe(2);
    expect(table.total.points).toBe(3);
    expect(table.rows.map(r => [r.player?.number, r.matches])).toEqual([
      [4, 1],
      [13, 2]
    ]);
    // 2 Punkte, 1 Fehler aus 4 Versuchen, nicht das Mittel aus 100 und 0.
    expect(table.rows[1]!.stats.attack.efficiency).toBe(25);
  });

  it("zeigt im Verlauf Lücken statt Nullen", () => {
    const played = game("1", "2026-09-01");
    played.events = attacks("home", "h3", "#=");
    const absent = game("2", "2026-09-08");
    absent.events = attacks("home", "h4", "#");
    const entries = teamMatches([played, absent], "h");
    const values = (...args: [string | null, "efficiency" | "aces"]) =>
      trend(entries, ...args).map(p => [p.value, p.attempts]);
    expect(values("h3", "efficiency")).toEqual([
      [0, 2],
      [null, 0]
    ]);
    expect(values("h3", "aces")).toEqual([
      [0, null],
      [null, null]
    ]);
    expect(values(null, "efficiency")).toEqual([
      [0, 2],
      [100, 1]
    ]);
  });

  it("summiert die Rotation über Heim und Auswärts", () => {
    const first = game("1", "2026-09-01");
    first.events = [action("home", "serve", "#")];
    const second = away(game("2", "2026-09-08"));
    // In den Aufstellungen steht "h" auf der Heimseite, also mittauschen.
    second.sets = second.sets.map(s => ({ ...s, home: s.away, away: s.home }));
    second.events = [action("home", "serve", "=")];
    const entries = teamMatches([first, second], "h").map(e => ({
      ...e,
      state: computeMatch(e.match)
    }));
    expect(sideOutRows(entries)[0]).toEqual({
      setterPosition: 1,
      serving: 1,
      breakPoints: 1,
      receiving: 1,
      sideOuts: 1
    });
  });

  it("erkennt gemischte Detailstufen nur mit eigenen Aktionen", () => {
    const simple = game("1", "2026-09-01", { detailLevel: "simple" });
    const other = game("2", "2026-09-08");
    other.events = attacks("home", "h3", "#");
    const entries = teamMatches([simple, other], "h");
    expect(hasMixedLevels(entries)).toBe(false);
    simple.events = attacks("home", "h3", "#");
    expect(hasMixedLevels(entries)).toBe(true);
  });

  it("nennt nur Teams mit Spielen, auch gelöschte", () => {
    const m = game("1", "2026-09-01");
    const renamed = { ...m.teams.home, name: "Neu" };
    const unused = { id: "x", name: "Ohne Spiel", players: [] };
    expect(playedTeams([m], [renamed, unused]).map(x => x.name)).toEqual([
      "Neu",
      "a"
    ]);
  });
});

it("liest Sicherungen ohne Wettbewerbe und weist falsche ab", () => {
  const backup = createBackup({
    teams: [],
    matches: [match()],
    competitions: [],
    persons: [],
    playlists: []
  });
  const parse = (extra: object) =>
    parseBackup(JSON.stringify({ ...backup, ...extra }));
  expect(parse({ competitions: undefined })?.competitions).toEqual([]);
  expect(parse({ competitions: [{ id: "x" }] })).toBeNull();
  expect(parse({ matches: [{ ...match(), competition: 5 }] })).toBeNull();
});

it("wählt runde Achsenwerte", () => {
  expect(axisTicks([30, 80], true)).toEqual([0, 25, 50, 75, 100]);
  expect(axisTicks([-20], true)).toEqual([-50, 0, 50, 100]);
  expect(axisTicks([0], false)).toEqual([0, 1]);
  expect(axisTicks([3], false)).toEqual([0, 1, 2, 3]);
  expect(axisTicks([17], false)).toEqual([0, 5, 10, 15, 20]);
});
