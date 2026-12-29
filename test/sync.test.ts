import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { ref } from "vue";
import { db } from "@/db";
import { ConflictError, syncedTable } from "@/db/syncedTable";
import { planImport } from "@/domain/importPlan";
import type { Match } from "@/domain/types";
import { match, point } from "./helpers";

async function openTab() {
  const list = ref<Match[]>([]);
  const table = syncedTable(db.matches, list);
  await table.load();
  return { list, table };
}
const stored = async () => (await db.matches.get("m"))?.events.length;

describe("Mehrere Tabs", () => {
  beforeEach(async () => {
    await db.matches.clear();
    // Ohne Zeitstempel, wie von einer älteren Version gespeichert.
    await db.matches.put(match());
  });

  it("speichert schnelle Eingaben eines Tabs vollständig", async () => {
    const { list, table } = await openTab();
    const saves = [1, 2, 3].map(() => {
      list.value[0]!.events.push(point("home"));
      return table.save(list.value[0]!);
    });
    await Promise.all(saves);
    expect(await stored()).toBe(3);
  });

  it("verwirft veraltete Eingaben und zeigt den fremden Stand", async () => {
    const a = await openTab();
    const b = await openTab();
    a.list.value[0]!.events.push(point("home"), point("home"));
    await a.table.save(a.list.value[0]!);

    b.list.value[0]!.events.push(point("away"));
    await expect(b.table.save(b.list.value[0]!)).rejects.toThrow(ConflictError);
    expect(await stored()).toBe(2);
    expect(b.list.value[0]!.events).toHaveLength(2);

    b.list.value[0]!.events.push(point("away"));
    await b.table.save(b.list.value[0]!);
    expect(await stored()).toBe(3);
  });

  it("verwirft eine Eingabe, die eine laufende Aktualisierung kreuzt", async () => {
    const a = await openTab();
    const b = await openTab();
    a.list.value[0]!.events.push(point("home"), point("home"));
    await a.table.save(a.list.value[0]!);

    const refreshing = b.table.refresh("m");
    b.list.value[0]!.events.push(point("away"));
    await expect(b.table.save(b.list.value[0]!)).rejects.toThrow(ConflictError);
    await refreshing;
    expect(await stored()).toBe(2);
  });

  it("weist einen Dialog mit veralteter Kopie ab", async () => {
    const a = await openTab();
    const b = await openTab();
    const draft = { ...b.list.value[0]! };
    await a.table.save(a.list.value[0]!);
    await b.table.refresh("m");
    await expect(b.table.save(draft)).rejects.toThrow(ConflictError);
  });

  it("legt ein anderswo gelöschtes Spiel nicht wieder an", async () => {
    const a = await openTab();
    const b = await openTab();
    await a.table.remove("m");
    await expect(b.table.save(b.list.value[0]!)).rejects.toThrow(ConflictError);
    expect(await stored()).toBeUndefined();
    expect(b.list.value).toHaveLength(0);
  });

  it("holt nach einem Schreibfehler alles nach", async () => {
    const { list, table } = await openTab();
    const fail = () => {
      throw new Error("voll");
    };
    db.matches.hook("updating", fail);
    list.value[0]!.events.push(point("home"));
    await expect(table.save(list.value[0]!)).rejects.toThrow();
    db.matches.hook("updating").unsubscribe(fail);
    list.value[0]!.events.push(point("home"));
    await table.save(list.value[0]!);
    expect(await stored()).toBe(2);
  });
});

describe("Import", () => {
  it("trennt Neues, Neueres und Konflikte", () => {
    const entry = (id: string, updatedAt?: number, name = "") => ({
      id,
      name,
      ...(updatedAt ? { updatedAt } : {})
    });
    const plan = planImport(
      [entry("same", 5), entry("old", 5), entry("new", 5), entry("none")],
      [
        entry("same", 1),
        entry("old", 9, "x"),
        entry("new", 1, "x"),
        entry("none", undefined, "x"),
        entry("added")
      ]
    );
    const ids = (list: { id: string }[]) => list.map(x => x.id);
    expect(ids(plan.added)).toEqual(["added"]);
    expect(ids(plan.newer)).toEqual(["old"]);
    expect(ids(plan.conflicts)).toEqual(["new", "none"]);
  });
});
