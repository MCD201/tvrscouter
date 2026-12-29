import { describe, expect, it } from "vitest";
import { computeMatch, suggestNext } from "@/domain/rally";
import type { MatchEvent } from "@/domain/types";
import { action, match, point, sub } from "./helpers";

function play(...events: MatchEvent[]) {
  const m = match();
  m.events = events;
  return computeMatch(m);
}
const first = (...events: MatchEvent[]) => play(...events).sets[0]!;

describe("Spielstand", () => {
  it("zählt Ass, Fehler und geblockten Angriff richtig", () => {
    const s = first(
      action("home", "serve", "#"),
      action("home", "serve", "="),
      action("away", "serve", "+"),
      action("home", "receive", "#"),
      action("home", "attack", "/")
    );
    expect(s.score).toEqual({ home: 1, away: 2 });
    expect(s.rallyOpen).toBe(false);
  });

  it("wertet perfekte Annahme, Zuspiel und Abwehr nicht als Punkt", () => {
    const s = first(
      action("home", "serve", "-"),
      action("away", "receive", "#"),
      action("away", "set", "#"),
      action("away", "attack", "+"),
      action("home", "dig", "#")
    );
    expect(s.score).toEqual({ home: 0, away: 0 });
    expect(s.rallyOpen).toBe(true);
  });

  it("zählt Gegenstücke derselben Berührung nur einmal", () => {
    const s = first(
      action("home", "serve", "#"),
      action("away", "receive", "="),
      action("home", "serve", "!"),
      action("away", "attack", "/"),
      action("home", "block", "#"),
      action("home", "serve", "!"),
      action("away", "attack", "#"),
      action("home", "dig", "=")
    );
    expect(s.score).toEqual({ home: 2, away: 1 });
    expect(s.rallies).toHaveLength(3);
  });

  it("zählt Gegenstücke auch in umgekehrter Reihenfolge nur einmal", () => {
    const score = (...events: ReturnType<typeof action>[]) => {
      const m = match();
      m.events = events;
      return computeMatch(m).sets[0]!.score;
    };
    const receiveError = () => action("away", "receive", "=");
    const digError = () => action("away", "dig", "=");
    const ace = () => action("home", "serve", "#");
    const kill = () => action("home", "attack", "#");

    expect(score(receiveError(), ace())).toEqual({ home: 1, away: 0 });
    expect(score(digError(), kill())).toEqual({ home: 1, away: 0 });
    expect(score(receiveError(), ace(), ace())).toEqual({ home: 2, away: 0 });
    // Die Berührung steht schon da: Das Ass ist der nächste Ballwechsel.
    expect(score(action("home", "serve", "+"), receiveError(), ace())).toEqual({
      home: 2,
      away: 0
    });
    expect(score(action("home", "attack", "+"), digError(), kill())).toEqual({
      home: 2,
      away: 0
    });
  });

  it("zählt zwei Asse in Folge doppelt", () => {
    const s = first(action("home", "serve", "#"), action("home", "serve", "#"));
    expect(s.score.home).toBe(2);
  });

  it("zählt Annahmefehler in Folge, wenn der Gegner nicht erfasst wird", () => {
    const s = first(
      action("away", "receive", "="),
      action("away", "receive", "=")
    );
    expect(s.score.home).toBe(2);
  });
});

describe("Rotation", () => {
  it("rotiert nur bei Aufschlagwechsel", () => {
    const s = first(point("home"), point("away"), point("away"));
    expect(s.lineup.home[0]).toBe("h1");
    expect(s.lineup.away).toEqual(["a2", "a3", "a4", "a5", "a6", "a1"]);
    expect(s.setterPosition).toEqual({ home: 1, away: 6 });
    expect(s.serving).toBe("away");
  });

  it("merkt sich die Läuferposition vor der Rotation", () => {
    const s = first(point("away"));
    expect(s.rallies[0]!.setterPosition.away).toBe(1);
  });

  it("übernimmt beim Doppelwechsel den neuen Zuspieler", () => {
    const s = first(sub("home", "h1", "h7"), sub("home", "h4", "h8"));
    expect(s.lineup.home).toEqual(["h7", "h2", "h3", "h8", "h5", "h6"]);
    expect(s.setterPosition.home).toBe(4);
  });
});

describe("Satzende", () => {
  const points = (side: "home" | "away", n: number) =>
    Array.from({ length: n }, () => point(side));

  it("verlangt zwei Punkte Abstand", () => {
    expect(first(...points("away", 24), ...points("home", 25)).winner).toBe(
      null
    );
    expect(first(...points("away", 24), ...points("home", 26)).winner).toBe(
      "home"
    );
  });

  it("spielt den Entscheidungssatz bis 15", () => {
    const m = match();
    m.sets[0]!.number = 5;
    m.events = points("home", 15).map(e => ({ ...e, set: 5 }));
    expect(computeMatch(m).sets[0]!.winner).toBe("home");
  });

  it("ermittelt den Spielsieger", () => {
    const m = match();
    m.bestOf = 3;
    m.sets = [1, 2].map(number => ({ ...m.sets[0]!, number }));
    m.events = [1, 2].flatMap(set =>
      points("home", 25).map(e => ({ ...e, set }))
    );
    expect(computeMatch(m).winner).toBe("home");
  });
});

describe("Vorschlag", () => {
  it("führt durch einen typischen Ballwechsel", () => {
    expect(suggestNext(first(), "both")).toEqual({
      side: "home",
      skill: "serve",
      playerId: "h1"
    });
    const serve = action("home", "serve", "+");
    const receive = action("away", "receive", "+");
    const attack = action("away", "attack", "+");
    expect(suggestNext(first(serve), "both")).toMatchObject({
      side: "away",
      skill: "receive"
    });
    expect(suggestNext(first(serve, receive), "both")).toMatchObject({
      side: "away",
      skill: "attack"
    });
    expect(suggestNext(first(serve, receive, attack), "both")).toMatchObject({
      side: "home",
      skill: "dig"
    });
  });

  it("schlägt nie das nicht erfasste Team vor", () => {
    expect(suggestNext(first(), "away")).toMatchObject({
      side: "away",
      skill: "receive"
    });
    const s = first(action("home", "serve", "+"));
    expect(suggestNext(s, "home")).toMatchObject({
      side: "home",
      skill: "dig"
    });
  });
});
