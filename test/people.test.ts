import { describe, expect, it } from "vitest";
import { attackBreakdown } from "@/domain/attacks";
import { createBackup, parseBackup } from "@/domain/backup";
import {
  canMerge,
  distinctEntry,
  listPeople,
  mergedEntry,
  mergeSuggestions,
  personMatches,
  separatedEntries
} from "@/domain/people";
import { computeMatch } from "@/domain/rally";
import { partners, partnerSideOuts, partnerTable } from "@/domain/season";
import type { Match, MatchEvent, Person, Team } from "@/domain/types";
import { action, match } from "./helpers";

/** Spieler als „Kennung:Name“. */
const pair = (id: string, ...players: string[]): Team => ({
  id,
  name: id,
  discipline: "beach",
  players: players.map((text, index) => {
    const [playerId = "", name = ""] = text.split(":");
    return { id: playerId, number: index + 1, name, position: null };
  })
});
const ab = pair("ab", "anna1:Anna", "berta:Berta");
const ac = pair("ac", "cleo:Cleo", "anna2:Anna");
const xy = pair("xy", "x:Xenia", "y:Yara");

function game(
  id: string,
  date: string,
  home: Team,
  away: Team,
  events: MatchEvent[]
): Match {
  const side = (team: Team) => ({
    lineup: team.players.map(p => p.id),
    setterId: null
  });
  return {
    ...match(),
    id,
    date,
    discipline: "beach",
    teams: { home, away },
    sets: [
      { number: 1, firstServe: "home", home: side(home), away: side(away) }
    ],
    events
  };
}
const matches = [
  game("m2", "2026-06-02", xy, ac, [
    action("home", "serve", "+", { playerId: "x" }),
    action("away", "receive", "+", { playerId: "anna2" }),
    action("away", "attack", "#", { playerId: "anna2" })
  ]),
  game("m1", "2026-06-01", ab, xy, [
    action("home", "attack", "=", { playerId: "anna1" }),
    action("home", "attack", "#", { playerId: "berta" })
  ])
];
const teams = [ab, ac, xy];
const list = (persons: Person[] = []) => listPeople(persons, teams, matches);
const get = (id: string, persons: Person[] = []) =>
  list(persons).find(p => p.ids.includes(id))!;

/** Anna aus beiden Paaren zusammengeführt. */
const merged = [{ ...mergedEntry(get("anna1"), get("anna2")), updatedAt: 10 }];

describe("Personen", () => {
  it("leitet Personen aus Teams und Spielen ab, nicht aus der Halle", () => {
    expect(list().map(p => p.name)).toEqual([
      "Anna",
      "Anna",
      "Berta",
      "Cleo",
      "Xenia",
      "Yara"
    ]);
    expect(get("anna2")).toMatchObject({ partners: ["Cleo"], used: true });
    expect(listPeople([], [match().teams.home], [match()])).toEqual([]);
  });

  it("schlägt nur Gleichnamige vor, die nie zusammen gespielt haben", () => {
    expect(mergeSuggestions(list())).toHaveLength(1);
    const twins = pair("t", "t1:Mia", "t2:Mia");
    expect(mergeSuggestions(listPeople([], [twins], []))).toEqual([]);
    expect(canMerge(get("anna1"), get("berta"))).toBe(false);
    expect(canMerge(get("anna1"), get("x"))).toBe(false);
    const distinct = [distinctEntry(get("anna1"), get("anna2"))];
    expect(mergeSuggestions(list(distinct))).toEqual([]);
  });

  it("führt zusammen und trennt wieder", () => {
    expect(list(merged)).toHaveLength(5);
    expect(get("anna2", merged)).toMatchObject({
      id: "anna1",
      partners: ["Berta", "Cleo"]
    });
    const separated = separatedEntries(get("anna1", merged), "anna2", merged);
    expect(list(separated)).toHaveLength(6);
    expect(mergeSuggestions(list(separated))).toEqual([]);
  });

  it("verträgt entgegengesetzte Zusammenführungen zweier Geräte", () => {
    const both = [
      ...merged,
      { id: "anna2", name: "Anna C.", aliases: ["anna1"], updatedAt: 20 }
    ];
    expect(list(both)).toHaveLength(5);
    expect(get("anna1", both)).toMatchObject({ id: "anna2", name: "Anna C." });
    const separated = separatedEntries(get("anna1", both), "anna1", both);
    expect(list(separated)).toHaveLength(6);
  });

  it("wertet alle Spiele einer Person aus, je Partner und zusammen", () => {
    const people = list(merged);
    const anna = get("anna1", merged);
    const entries = personMatches(matches, anna, people).map(entry => ({
      ...entry,
      state: computeMatch(entry.match)
    }));
    expect(entries.map(e => `${e.match.id} ${e.side}`)).toEqual([
      "m1 home",
      "m2 away"
    ]);
    expect(partners(entries, anna.id).map(p => p.name)).toEqual([
      "Berta",
      "Cleo"
    ]);
    const table = partnerTable(entries, anna.id);
    expect(
      table.rows.map(r => [r.player?.name, r.stats.attack.killRate])
    ).toEqual([
      ["Berta", 0],
      ["Cleo", 100]
    ]);
    expect(table.total.attack).toMatchObject({ total: 2, killRate: 50 });
    expect(table.matches).toBe(2);
    expect(attackBreakdown(entries, null, anna.id).reception.total).toBe(1);
    expect(partnerSideOuts(entries, anna.id).at(-1)).toMatchObject({
      player: null,
      receiving: 1,
      sideOuts: 1
    });
    // Die gespeicherten Spiele bleiben unberührt.
    expect(matches[0]!.teams.away.players[1]!.id).toBe("anna2");
  });

  it("steht in der Sicherung, ältere kommen ohne aus", () => {
    const backup = createBackup({
      teams: [],
      matches: [],
      competitions: [],
      persons: merged,
      playlists: []
    });
    const parse = (persons: unknown) =>
      parseBackup(JSON.stringify({ ...backup, persons }));
    expect(parse(merged)?.persons).toEqual(merged);
    expect(parse(undefined)?.persons).toEqual([]);
    expect(parse([{ id: "x", name: "X", aliases: [1] }])).toBeNull();
  });
});
