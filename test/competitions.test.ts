import "fake-indexeddb/auto";
import Dexie from "dexie";
import { expect, it } from "vitest";
import { db } from "@/db";
import { parseBackup } from "@/domain/backup";
import { splitCompetitions, validNames } from "@/domain/competitions";
import type { Competition, Match } from "@/domain/types";
import { match } from "./helpers";

const names = async () =>
  (await db.competitions.toArray()).map(c => c.name).sort();
const DEFAULTS = ["Liga", "Pokal", "Test", "Turnier"].flatMap(x => [x, x]);

it("legt Startwerte an, auch beim Update einer alten Datenbank", async () => {
  await db.open();
  expect(await names()).toEqual(DEFAULTS);
  await db.delete();

  const old = new Dexie("tvrscouter");
  old.version(1).stores({
    teams: "id",
    matches: "id",
    videoHandles: "matchId"
  });
  old.version(2).stores({ settings: "key" });
  await old.table("matches").put(match());
  old.close();

  await db.open();
  expect(await names()).toEqual(DEFAULTS);
  expect(await db.matches.count()).toBe(1);
});

it("legt gelöschte Startwerte beim nächsten Start nicht wieder an", async () => {
  await db.competitions.delete("friendly");
  db.close();
  await db.open();
  expect(await names()).toEqual(
    [...DEFAULTS].filter((x, i) => i !== DEFAULTS.indexOf("Test"))
  );
});

it("verlangt eigene Namen", () => {
  const check = (...list: string[]) =>
    validNames(list.map(name => ({ id: name, name })));
  expect(check("Liga", "Pokal")).toBe(true);
  expect(check("Liga", " liga ")).toBe(false);
  expect(check("Liga", " ")).toBe(false);
});

const game = (
  id: string,
  discipline: Match["discipline"] | null,
  competition: string
): Match => ({
  ...match(),
  id,
  ...(discipline && { discipline }),
  competition,
  sets: []
});

const shared: Competition[] = [
  { id: "league", name: "Liga", updatedAt: 5 },
  { id: "cup", name: "Pokal" },
  { id: "tournament", name: "Turnier" },
  { id: "friendly", name: "Test" }
];
const games = [
  game("h1", null, "league"),
  game("h2", "indoor", "cup"),
  game("b1", "beach", "cup"),
  game("b2", "beach", "tournament"),
  game("b3", "beach", "weg")
];
const ids = (list: readonly Competition[]) =>
  list.map(c => `${c.discipline} ${c.id}`).sort();
const SPLIT = [
  "beach cup-beach",
  "beach tournament-beach",
  "indoor cup",
  "indoor friendly",
  "indoor league"
];

it("teilt die gemeinsame Liste nach Benutzung auf", () => {
  const split = splitCompetitions(shared, games);
  expect(ids(split.competitions)).toEqual(SPLIT);
  expect(split.matches.map(m => m.competition)).toEqual([
    "league",
    "cup",
    "cup-beach",
    "tournament-beach",
    "weg"
  ]);
  expect(split.competitions.find(c => c.id === "league")?.updatedAt).toBe(5);
  // Ein zweiter Durchlauf ändert nichts mehr.
  expect(splitCompetitions(split.competitions, split.matches)).toEqual(split);
});

it("ordnet Beach-Spiele älterer Geräte dem vorhandenen Gegenstück zu", () => {
  const { competitions } = splitCompetitions(shared, games);
  const late = splitCompetitions(competitions, [game("b9", "beach", "league")]);
  expect(late.matches[0]!.competition).toBe("league-beach");
  expect(ids(late.competitions)).toEqual(
    [...SPLIT, "beach league-beach"].sort()
  );
});

it("teilt Datenbank und alte Sicherung gleich auf", async () => {
  await db.delete();
  const old = new Dexie("tvrscouter");
  old.version(3).stores({
    teams: "id",
    matches: "id",
    videoHandles: "matchId",
    settings: "key",
    competitions: "id"
  });
  await old.table("matches").bulkPut(games);
  await old.table("competitions").bulkPut(shared);
  old.close();
  await db.open();
  const stored = await db.competitions.toArray();
  expect(ids(stored)).toEqual(SPLIT);

  const backup = parseBackup(
    JSON.stringify({
      app: "tvrscouter",
      version: 1,
      teams: [],
      matches: games,
      competitions: shared
    })
  )!;
  const text = (list: { id: string }[]) =>
    list.map(x => JSON.stringify(x)).sort();
  // Sonst meldete der Import nach dem Update unnötige Konflikte.
  expect(text(backup.competitions)).toEqual(text(stored));
  expect(text(backup.matches)).toEqual(text(await db.matches.toArray()));
});

it("gibt Beach beim Update ohne Beach-Spiele die Startwerte", async () => {
  await db.delete();
  const old = new Dexie("tvrscouter");
  old.version(3).stores({ matches: "id", competitions: "id" });
  await old.table("competitions").bulkPut(shared);
  old.close();
  await db.open();
  expect(await names()).toEqual(DEFAULTS);
});
