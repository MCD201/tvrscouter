import "fake-indexeddb/auto";
import Dexie from "dexie";
import { expect, it } from "vitest";
import { db } from "@/db";
import { validNames } from "@/domain/competitions";
import { match } from "./helpers";

const names = async () =>
  (await db.competitions.toArray()).map(c => c.name).sort();
const DEFAULTS = ["Liga", "Pokal", "Test", "Turnier"];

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
  expect(await names()).toEqual(["Liga", "Pokal", "Turnier"]);
});

it("verlangt eigene Namen", () => {
  const check = (...list: string[]) =>
    validNames(list.map(name => ({ id: name, name })));
  expect(check("Liga", "Pokal")).toBe(true);
  expect(check("Liga", " liga ")).toBe(false);
  expect(check("Liga", " ")).toBe(false);
});
