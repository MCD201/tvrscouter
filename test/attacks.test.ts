import { describe, expect, it } from "vitest";
import { attackBreakdown } from "@/domain/attacks";
import { setIssues } from "@/domain/issues";
import { computeMatch } from "@/domain/rally";
import type { ActionEvent, MatchEvent, Side } from "@/domain/types";
import { action, match, point } from "./helpers";

/** Herkunft aller Angriffe in der Reihenfolge der Eingabe; Heim schlägt auf. */
function origins(...events: MatchEvent[]) {
  const m = match();
  m.events = events;
  const { contexts } = computeMatch(m);
  return events
    .filter((e): e is ActionEvent => e.type === "action")
    .filter(e => e.skill === "attack")
    .map(e => {
      const origin = contexts.get(e.id)!.attackOrigin;
      return origin?.kind === "reception" ? origin.quality : origin?.kind;
    });
}

describe("Herkunft der Angriffe", () => {
  it("trennt den ersten Angriff nach Annahme vom Gegenangriff", () => {
    expect(
      origins(
        action("home", "serve", "+"),
        action("away", "receive", "+"),
        action("away", "set", "#"),
        action("away", "attack", "!"),
        action("home", "dig", "+"),
        action("home", "attack", "!"),
        action("away", "dig", "+"),
        action("away", "attack", "#")
      )
    ).toEqual(["+", "counter", "counter"]);
  });

  it("wertet einen zweiten Angriff nach Blockabpraller als Gegenangriff", () => {
    expect(
      origins(
        action("away", "receive", "#"),
        action("away", "attack", "!"),
        action("away", "attack", "#")
      )
    ).toEqual(["#", "counter"]);
  });

  it("wertet Angriffe nach überspielter Annahme als Gegenangriff", () => {
    expect(
      origins(
        action("away", "receive", "/"),
        action("home", "attack", "!"),
        action("away", "attack", "#")
      )
    ).toEqual(["counter", "counter"]);
    // Nur das annehmende Team erfasst.
    expect(
      origins(action("away", "receive", "/"), action("away", "attack", "#"))
    ).toEqual(["counter"]);
  });

  it("ordnet ohne Annahme nur zu, was eindeutig ist", () => {
    expect(origins(action("away", "attack", "#"))).toEqual([undefined]);
    expect(origins(action("home", "attack", "#"))).toEqual(["counter"]);
    expect(
      origins(action("away", "dig", "+"), action("away", "attack", "#"))
    ).toEqual(["counter"]);
  });

  it("erkennt Angriffe, die nach Block oder Abwehrfehler erfasst werden", () => {
    for (const [skill, ending, quality] of [
      ["block", "#", "/"],
      ["dig", "=", "#"]
    ] as const) {
      expect(
        origins(
          action("home", "serve", "+"),
          action("away", "receive", "-"),
          action("home", skill, ending),
          action("away", "attack", quality)
        )
      ).toEqual(["-"]);
    }
  });

  it("nimmt keine Annahme aus dem vorigen Ballwechsel mit", () => {
    expect(
      origins(
        action("away", "receive", "#"),
        point("home"),
        action("away", "attack", "#")
      )
    ).toEqual([undefined]);
  });
});

describe("Angriffstabelle", () => {
  const m = match();
  m.events = [
    action("away", "receive", "#"),
    action("away", "attack", "#", { attackType: "hard", playerId: "a2" }),
    action("home", "receive", "-"),
    action("home", "attack", "!"),
    action("away", "attack", "=", { attackType: "tip", playerId: "a3" }),
    action("away", "receive", "-"),
    action("away", "attack", "/", { playerId: "a2" })
  ];
  const entries = [{ match: m, side: "away" as Side, state: computeMatch(m) }];

  it("zerlegt alle Versuche nach Herkunft und Art", () => {
    const data = attackBreakdown(entries);
    expect(data.total).toMatchObject({ total: 3, killRate: 33 });
    expect(data.reception).toMatchObject({ total: 2, efficiency: 0 });
    expect(
      data.byReception.map(r => [r.quality, r.stats.total, r.stats.killRate])
    ).toEqual([
      ["#", 1, 100],
      ["-", 1, 0]
    ]);
    expect(data.counter).toMatchObject({ total: 1, errors: 1 });
    expect(data.unassigned.total).toBe(0);
    expect(data.byType.map(r => [r.type, r.stats.total])).toEqual([
      ["hard", 1],
      ["tip", 1],
      [null, 1]
    ]);
  });

  it("filtert nach Spieler und Satz und summiert Spiele", () => {
    const player = attackBreakdown(entries, null, "a3");
    expect(player.total.total).toBe(1);
    expect(player.counter.total).toBe(1);
    expect(attackBreakdown(entries, 2).total.total).toBe(0);
    expect(attackBreakdown([...entries, ...entries]).reception.total).toBe(4);
  });

  it("zeigt ohne erfasste Angriffsart keine Arten", () => {
    const plain = match();
    plain.events = [action("home", "attack", "#")];
    const state = computeMatch(plain);
    expect(
      attackBreakdown([{ match: plain, side: "home", state }]).byType
    ).toEqual([]);
  });
});

describe("Unstimmige Sätze", () => {
  const points = (side: Side, n: number, set = 1) =>
    Array.from({ length: n }, () => ({ ...point(side), set }));

  function issues(sets: number, ...events: MatchEvent[]) {
    const m = match();
    m.bestOf = 3;
    m.sets = Array.from({ length: sets }, (_, i) => ({
      ...m.sets[0]!,
      number: i + 1
    }));
    m.events = events;
    return setIssues(computeMatch(m), m.bestOf);
  }

  it("meldet laufende und regulär beendete Sätze nicht", () => {
    expect(issues(1, ...points("home", 10))).toEqual([]);
    expect(issues(2, ...points("home", 25), ...points("home", 3, 2))).toEqual(
      []
    );
  });

  it("meldet Einträge nach dem Satzende", () => {
    expect(
      issues(1, ...points("away", 23), ...points("home", 25), point("away"))
    ).toEqual([
      { kind: "overrun", set: 1, score: { home: 25, away: 23 }, count: 1 }
    ]);
  });

  it("zählt das Gegenstück des letzten Punkts nicht als Eintrag danach", () => {
    expect(
      issues(
        1,
        ...points("home", 24),
        action("home", "serve", "#"),
        action("away", "receive", "=")
      )
    ).toEqual([]);
  });

  it("meldet frühere Sätze ohne Sieger und überzählige Sätze", () => {
    expect(issues(2, ...points("home", 24))).toEqual([
      { kind: "unfinished", set: 1, score: { home: 24, away: 0 } }
    ]);
    expect(issues(3, ...points("home", 25), ...points("home", 25, 2))).toEqual([
      { kind: "surplus", set: 3 }
    ]);
  });
});
