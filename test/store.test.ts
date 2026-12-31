import "fake-indexeddb/auto";
import { createPinia, setActivePinia } from "pinia";
import { expect, it, vi } from "vitest";
import { db } from "@/db";
import { useDataStore } from "@/stores/data";
import { match, point } from "./helpers";

vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key: string) => key }) }));
vi.mock("quasar", () => ({ Notify: { create: vi.fn() } }));

it("zeigt nach dem Import auch Einträge ohne Zeitstempel neu an", async () => {
  await db.matches.put(match());
  setActivePinia(createPinia());
  const data = useDataStore();
  await data.load();
  const incoming = { ...match(), events: [point("home")] };
  expect(
    await data.importEntries({
      teams: [],
      matches: [incoming],
      competitions: [],
      persons: [],
      playlists: []
    })
  ).toBe(true);
  expect(data.matches[0]!.events).toHaveLength(1);
});
