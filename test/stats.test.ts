import { describe, expect, it } from "vitest";
import { createBackup, parseBackup } from "@/domain/backup";
import { computeMatch } from "@/domain/rally";
import {
  computeStats,
  directions,
  filterActions,
  matchTable,
  rotationRows
} from "@/domain/stats";
import { parseYouTubeId, syncLiveEvents } from "@/domain/video";
import { cellOf } from "@/domain/court";
import { action, match, point } from "./helpers";

describe("Statistik", () => {
  it("berechnet Angriffs- und Annahmequoten", () => {
    const s = computeStats([
      action("home", "attack", "#"),
      action("home", "attack", "#"),
      action("home", "attack", "="),
      action("home", "attack", "/"),
      action("home", "receive", "#"),
      action("home", "receive", "+"),
      action("home", "receive", "-"),
      action("home", "receive", "=")
    ]);
    expect(s.attack).toMatchObject({ killRate: 50, efficiency: 0, blocked: 1 });
    expect(s.receive).toMatchObject({ positive: 50, perfect: 25, errors: 1 });
    expect(s).toMatchObject({ points: 2, errors: 3 });
    expect(s.serve.total).toBe(0);
  });

  it("liefert ohne Versuche keine Quote", () => {
    expect(computeStats([]).attack.killRate).toBeNull();
  });

  it("führt Aktionen ohne Spieler getrennt auf", () => {
    const m = match();
    m.events = [
      action("home", "attack", "#", { playerId: "h3" }),
      action("home", "attack", "#")
    ];
    expect(matchTable(m, "home", null).rows.map(r => r.player?.id)).toEqual([
      "h3",
      undefined
    ]);
  });

  it("berechnet Side-out und Breakpunkte je Läufer", () => {
    const m = match();
    // Läufer 1 schlägt auf: Punkt, Punkt, Verlust. Dann Side-out als Läufer 1.
    m.events = [point("home"), point("home"), point("away"), point("home")];
    const rows = rotationRows(computeMatch(m), "home", null);
    expect(rows[0]).toEqual({
      setterPosition: 1,
      receiving: 1,
      sideOuts: 1,
      serving: 3,
      breakPoints: 2
    });
  });

  it("filtert nach Läufer und fasst Richtungen zusammen", () => {
    const m = match();
    const zones = { startZone: 4, endZone: 5 } as const;
    m.events = [
      action("home", "attack", "#", zones),
      point("away"),
      point("home"),
      action("home", "attack", "#", zones)
    ];
    const state = computeMatch(m);
    const all = filterActions(m, state, { skill: "attack" });
    expect(directions(all)).toEqual([{ start: 4, end: 5, count: 2 }]);
    expect(filterActions(m, state, { setterPosition: 6 })).toHaveLength(1);
  });
});

describe("Video", () => {
  it("erkennt YouTube-Links", () => {
    const id = "dQw4w9WgXcQ";
    for (const url of [
      id,
      `https://www.youtube.com/watch?v=${id}&t=30`,
      `youtu.be/${id}?si=x`,
      `https://www.youtube.com/live/${id}`
    ]) {
      expect(parseYouTubeId(url)).toBe(id);
    }
    expect(parseYouTubeId(`https://example.com/watch?v=${id}`)).toBeNull();
    expect(parseYouTubeId("Unsinn")).toBeNull();
  });

  it("synchronisiert Live-Events abschnittsweise", () => {
    const m = match();
    m.events = [0, 10, 100, 110].map(s =>
      action("home", "serve", "+", { at: s * 1000 })
    );
    m.events.push(
      action("home", "serve", "+", { at: 0, live: false, videoTime: 7 })
    );
    syncLiveEvents(m, m.events[1]!.id, 30);
    expect(m.events.map(e => e.videoTime)).toEqual([20, 30, 120, 130, 7]);
    syncLiveEvents(m, m.events[2]!.id, 50);
    expect(m.events.map(e => e.videoTime)).toEqual([20, 30, 50, 60, 7]);
  });
});

describe("Spielfeld", () => {
  it("legt Zone 4 links ans Netz, gegenüber der gegnerischen Zone 2", () => {
    expect(cellOf(4, "left")).toMatchObject({ col: 2, row: 0 });
    expect(cellOf(2, "right")).toMatchObject({ col: 3, row: 0 });
    expect(cellOf(1, "right")).toMatchObject({ col: 5, row: 0 });
  });
});

describe("Sicherung", () => {
  it("übersteht Export und Import, weist Fremdes ab", () => {
    const m = match();
    m.events = [point("home")];
    const backup = createBackup({
      teams: [m.teams.home],
      matches: [m],
      competitions: [{ id: "x", name: "Kreispokal", discipline: "indoor" }],
      persons: [],
      playlists: []
    });
    expect(parseBackup(JSON.stringify(backup))).toEqual(backup);
    expect(parseBackup("{}")).toBeNull();
    expect(parseBackup("kein json")).toBeNull();
    expect(
      parseBackup(JSON.stringify({ ...backup, matches: [{ id: "x" }] }))
    ).toBeNull();
  });
});
