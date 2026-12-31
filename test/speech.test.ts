import { describe, expect, it } from "vitest";
import { computeMatch } from "@/domain/rally";
import {
  numberWord,
  parseSpeech,
  resolvePhrase,
  speechHints,
  type Selection
} from "@/domain/speech";
import type { Match, MatchEvent } from "@/domain/types";
import { action, match, team } from "./helpers";

function game(events: MatchEvent[] = [], extra: Partial<Match> = {}): Match {
  const home = team("h");
  const away = team("a");
  home.name = "TV Rottenburg";
  away.name = "SV Fellbach";
  home.players[1]!.name = "Lisa Müller";
  home.players[2]!.name = "Anna Müller";
  away.players[4]!.name = "Eva Groß";
  return { ...match(), teams: { home, away }, events, ...extra };
}

/** Der erste Abschnitt einer Ansage, aufgelöst am aktuellen Spielstand. */
function say(
  text: string,
  events: MatchEvent[] = [],
  extra: Partial<Match> = {},
  selection: Selection = {}
) {
  const m = game(events, extra);
  const state = computeMatch(m).sets.at(-1)!;
  return resolvePhrase(parseSpeech(text, m)[0]!, selection, state, m);
}
const served = [action("home", "serve", "!", { playerId: "h1" })];
const received = [
  ...served,
  action("away", "receive", "+", { playerId: "a5" })
];
const said = (text: string, extra: Partial<Match> = {}) =>
  parseSpeech(text, game([], extra)).map(p => p.said);

describe("Ansagen zerlegen", () => {
  it("kennt Zahlwörter und Ziffern", () => {
    expect([1, 7, 12, 16, 17, 20, 21, 30, 99].map(numberWord)).toEqual([
      "eins",
      "sieben",
      "zwölf",
      "sechzehn",
      "siebzehn",
      "zwanzig",
      "einundzwanzig",
      "dreißig",
      "neunundneunzig"
    ]);
    for (const text of ["12", "Zwölf", "Nummer zwölf."]) {
      expect(said(text)).toEqual([{ number: 12 }]);
    }
    expect(said("dreissig")).toEqual(said("dreißig"));
  });

  it("trennt mehrere Aktionen nach der Bewertung", () => {
    const phrases = parseSpeech(
      "Eins Aufschlag neutral, fünf Annahme gut, drei Angriff Punkt",
      game()
    );
    expect(phrases.map(p => p.said.number)).toEqual([1, 5, 3]);
    expect(phrases.map(p => p.offset)).toEqual([0, 3 / 9, 6 / 9]);
  });

  it("trennt zusammengesetzte Wörter", () => {
    expect(said("Drei Angriffsfehler")).toEqual(said("drei Angriff Fehler"));
    expect(said("Blockpunkt")).toEqual(said("Block Punkt"));
  });

  it("unterscheidet Zonen und Trikotnummern", () => {
    expect(said("drei Angriff von vier nach Zone eins")).toEqual([
      { number: 3, skill: "attack", startZone: 4, endZone: 1 }
    ]);
    expect(said("Annahme von der Fünf")).toEqual([
      { skill: "receive", number: 5 }
    ]);
    expect(said("Aufschlag auf die Fünf")).toEqual([
      { skill: "serve", endZone: 5 }
    ]);
  });

  it("erkennt Punkte ohne Aktion", () => {
    for (const text of ["Punkt Heim", "Heim Punkt", "Punkt für Rottenburg"]) {
      expect(said(text)).toEqual([{ point: "home" }]);
    }
    expect(said("Punkt SV Fellbach")).toEqual([{ point: "away" }]);
    expect(said("Punkt Gegner", { scouted: "home" })).toEqual([
      { point: "away" }
    ]);
  });

  it("nimmt Befehle nur für sich allein", () => {
    expect(said("Rückgängig machen")).toEqual([{ command: "undo" }]);
    expect(parseSpeech("sieben zurück", game())[0]!.unclear).toEqual([
      "zurück"
    ]);
  });

  it("übergeht Gespräche und meldet einzelne fremde Wörter", () => {
    expect(parseSpeech("kommst du heute Abend noch vorbei", game())).toEqual(
      []
    );
    expect(parseSpeech("", game())).toEqual([]);
    expect(parseSpeech("drei Angriff Pumpe", game())[0]!.unclear).toEqual([
      "pumpe"
    ]);
  });

  it("nennt der Erkennung Begriffe, Nummern und Namen", () => {
    const hints = speechHints(game());
    expect(hints).toEqual(
      expect.arrayContaining(["aufschlag", "acht", "Lisa Müller"])
    );
    expect(new Set(hints).size).toBe(hints.length);
  });
});

describe("Ansagen auflösen", () => {
  it("nutzt den Vorschlag für alles Ungesagte", () => {
    expect(say("Ass")).toEqual({
      pick: { side: "home", skill: "serve" },
      quality: "#",
      problem: null
    });
    expect(say("fünf gut", served)).toEqual({
      pick: { side: "away", playerId: "a5" },
      quality: "+",
      problem: null
    });
  });

  it("leitet das Team aus Aufschlag, Annahme und Namen ab", () => {
    expect(say("fünf Annahme gut").pick).toEqual({
      side: "away",
      skill: "receive",
      playerId: "a5"
    });
    expect(say("Lisa Angriff Punkt", received)).toMatchObject({
      pick: { side: "home", playerId: "h2" },
      quality: "#"
    });
    expect(say("Heim drei Block Punkt", received).pick).toEqual({
      side: "home",
      skill: "block",
      playerId: "h3"
    });
  });

  it("ergänzt eine begonnene Auswahl", () => {
    const selection = { skill: "attack", playerId: "a3" } as const;
    expect(say("geblockt", received, {}, selection)).toMatchObject({
      pick: { side: "away", skill: "attack" },
      quality: "/",
      problem: null
    });
    // Beim Wechsel des Teams gilt die alte Auswahl nicht mehr.
    expect(say("Heim gut", received, {}, selection).problem?.code).toBe(
      "noSkill"
    );
  });

  it("speichert nichts Unvollständiges oder Widersprüchliches", () => {
    const code = (...args: Parameters<typeof say>) => {
      const { quality, problem } = say(...args);
      expect(quality).toBeNull();
      return problem?.code;
    };
    expect(code("Angriff Punkt", received)).toBe("noPlayer");
    expect(code("sieben Angriff Punkt", received)).toBe("player");
    expect(code("Müller Aufschlag gut")).toBe("player");
    expect(code("drei vier Angriff Punkt", received)).toBe("unclear");
    expect(code("drei Angriff Pumpe Punkt", received)).toBe("unclear");
    expect(code("Heim eins Annahme gut")).toBe("skill");
    expect(code("fünf Annahme Punkt", served)).toBe("rating");
    expect(code("fünf Annahme von vier gut", served)).toBe("detail");
    expect(code("drei Angriff", received)).toBeUndefined();
  });

  it("beachtet Detailstufe und erfasstes Team", () => {
    const simple = { detailLevel: "simple" } as const;
    expect(say("fünf Annahme gut", served, simple).problem?.code).toBe(
      "rating"
    );
    expect(say("fünf Annahme perfekt", served, simple).quality).toBe("#");
    expect(say("drei Zuspiel gut", received, simple).problem?.code).toBe(
      "skill"
    );
    expect(say("drei Finte Punkt", received, simple).problem?.code).toBe(
      "detail"
    );
    expect(say("Gast fünf Angriff Punkt", [], { scouted: "home" })).toEqual({
      pick: { side: "home" },
      quality: null,
      problem: { code: "side", value: "SV Fellbach" }
    });
  });

  it("erlaubt eine Aktion ausdrücklich ohne Spieler", () => {
    expect(say("unbekannt Angriff Punkt", received)).toEqual({
      pick: { side: "away", skill: "attack", playerId: null },
      quality: "#",
      problem: null
    });
  });
});

describe("Ansagen im Beachvolleyball", () => {
  const base = game();
  const beach: Partial<Match> = {
    discipline: "beach",
    bestOf: 3,
    teams: {
      home: {
        ...base.teams.home,
        name: "Groß / Klein",
        players: [
          { id: "h1", number: 1, name: "Eva Groß", position: null },
          { id: "h2", number: 2, name: "Ida Klein", position: null }
        ]
      },
      away: {
        ...base.teams.away,
        name: "Paar 2",
        players: base.teams.away.players.slice(0, 2)
      }
    },
    sets: [
      {
        number: 1,
        firstServe: "home",
        home: { lineup: ["h1", "h2"], setterId: null },
        away: { lineup: ["a1", "a2"], setterId: null }
      }
    ]
  };

  it("versteht Namen statt Nummern und kennt die Angriffsarten", () => {
    expect(say("Klein Cut Punkt", served, beach)).toEqual({
      pick: {
        side: "home",
        skill: "attack",
        playerId: "h2",
        attackType: "cut"
      },
      quality: "#",
      problem: null
    });
    expect(say("Finte Punkt", received, beach).problem?.code).toBe("detail");
  });

  it("schlägt nach der Annahme den Angreifer vor", () => {
    const events = [
      ...served,
      action("away", "receive", "+", { playerId: "a2" })
    ];
    expect(say("Longline Shot Punkt", events, beach)).toMatchObject({
      pick: { side: "away", skill: "attack", attackType: "line" },
      quality: "#",
      problem: null
    });
  });
});
