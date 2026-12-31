import "fake-indexeddb/auto";
import { createPinia, setActivePinia } from "pinia";
import { describe, expect, it, vi } from "vitest";
import { useDataStore } from "@/stores/data";
import { createBackup, parseBackup } from "@/domain/backup";
import { addClips, moveClip, resolveClips } from "@/domain/playlists";
import type { Match, Playlist, PlaylistClip } from "@/domain/types";
import { action, match } from "./helpers";

vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key: string) => key }) }));
vi.mock("quasar", () => ({ Notify: { create: vi.fn() } }));

const clip = (eventId: string, matchId = "m"): PlaylistClip => ({
  id: `c-${eventId}`,
  matchId,
  eventId,
  note: "",
  before: 3,
  after: 5
});
const playlist = (...clips: PlaylistClip[]): Playlist => ({
  id: "p",
  discipline: "indoor",
  name: "Besprechung",
  clips
});
const scouted = (): Match => ({
  ...match(),
  video: { kind: "youtube", videoId: "x" },
  events: [
    { ...action("home", "serve", "+"), id: "a", videoTime: 1 },
    { ...action("home", "attack", "#"), id: "b", videoTime: 20 },
    { ...action("home", "attack", "#"), id: "c", videoTime: null }
  ]
});
const ids = (p: Playlist) => p.clips.map(c => c.eventId);

describe("Playlists", () => {
  it("berechnet Abschnitte aus der aktuellen Videozeit", () => {
    const m = scouted();
    const p = playlist(clip("a"), clip("b"), clip("c"));
    const ranges = () => resolveClips(p, [m]).map(c => c.range);
    expect(ranges()).toEqual([
      { from: 0, until: 6 },
      { from: 17, until: 25 },
      null
    ]);
    m.events[1]!.videoTime = 30;
    expect(ranges()[1]).toEqual({ from: 27, until: 35 });
    m.video = null;
    expect(ranges()).toEqual([null, null, null]);
  });

  it("behält Clips gelöschter Aktionen und Spiele ohne Quelle", () => {
    const p = playlist(clip("weg"), clip("a", "anderes"), clip("a"));
    expect(resolveClips(p, [scouted()]).map(c => c.source !== null)).toEqual([
      false,
      false,
      true
    ]);
  });

  it("nimmt jede Aktion nur einmal auf", () => {
    const first = { ...clip("a"), note: "bleibt" };
    const next = addClips(playlist(first), [clip("a"), clip("b")]);
    expect(ids(next)).toEqual(["a", "b"]);
    expect(next.clips[0]!.note).toBe("bleibt");
  });

  it("verschiebt Clips nur innerhalb der Liste", () => {
    const p = playlist(clip("a"), clip("b"), clip("c"));
    expect(ids(moveClip(p, "c-a", 1))).toEqual(["b", "a", "c"]);
    expect(ids(moveClip(p, "c-c", -1))).toEqual(["a", "c", "b"]);
    expect(ids(moveClip(p, "c-a", -1))).toEqual(["a", "b", "c"]);
    expect(ids(moveClip(p, "c-c", 1))).toEqual(["a", "b", "c"]);
    expect(ids(p)).toEqual(["a", "b", "c"]);
  });

  it("sichert Playlists und liest Sicherungen ohne sie", () => {
    const backup = createBackup({
      teams: [],
      matches: [],
      competitions: [],
      persons: [],
      playlists: [playlist(clip("a"))]
    });
    const parse = (extra: object) =>
      parseBackup(JSON.stringify({ ...backup, ...extra }));
    expect(parse({})?.playlists).toEqual(backup.playlists);
    expect(parse({ playlists: undefined })?.playlists).toEqual([]);
    expect(
      parse({ playlists: [playlist({ ...clip("a"), before: "3" } as never)] })
    ).toBeNull();
  });

  it("speichert, importiert und löscht Playlists", async () => {
    setActivePinia(createPinia());
    const data = useDataStore();
    await data.load();
    await data.savePlaylist(playlist());
    await data.savePlaylist(addClips(data.playlists[0]!, [clip("a")]));
    expect(ids(data.playlistsFor("indoor")[0]!)).toEqual(["a"]);
    expect(data.playlistsFor("beach")).toEqual([]);
    await data.importEntries({
      teams: [],
      matches: [],
      competitions: [],
      persons: [],
      playlists: [{ ...playlist(), id: "q", discipline: "beach" }]
    });
    expect(data.playlistsFor("beach").map(p => p.id)).toEqual(["q"]);
    await data.deletePlaylist("p");
    expect(data.playlists.map(p => p.id)).toEqual(["q"]);
  });
});
