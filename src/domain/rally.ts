import type {
  ActionEvent,
  Lineup,
  Match,
  MatchEvent,
  Player,
  Quality,
  SetSetup,
  Side,
  Skill
} from "./types";
import { opponent } from "./types";
import { disciplineOf, isBeach, targetScore } from "./rules";
import { rallyWinner } from "./skills";

export type Score = Record<Side, number>;

export interface Rally {
  set: number;
  serving: Side;
  winner: Side;
  /** Position (1-6) des Zuspielers beim Aufschlag, null wenn unbekannt. */
  setterPosition: Record<Side, number | null>;
  /** Wer aufschlug: laut Eingabe, sonst laut Reihenfolge. */
  serverId: string | null;
  /** Wer annahm, null ohne erfasste Annahme. */
  receiverId: string | null;
}

/** Erster Angriff nach der eigenen Annahme oder jeder spätere. */
export type AttackOrigin =
  | { kind: "reception"; quality: Quality }
  | { kind: "counter" };

export interface EventContext {
  event: MatchEvent;
  scoreAfter: Score;
  setterPosition: Record<Side, number | null>;
  /** Nur bei Angriffen; null, wenn die Annahme davor fehlt. */
  attackOrigin: AttackOrigin | null;
}

export interface SetState {
  number: number;
  beach: boolean;
  score: Score;
  serving: Side;
  /** Aktuelle Aufstellung, Index 0 = Position 1. */
  lineup: Record<Side, Lineup>;
  setterPosition: Record<Side, number | null>;
  /** Es wurde schon eine Aktion im laufenden Ballwechsel erfasst. */
  rallyOpen: boolean;
  lastAction: ActionEvent | null;
  winner: Side | null;
  /** Einträge nach dem Satzende, mit dem Spielstand am Satzende. */
  overrun: { score: Score; count: number } | null;
  /** Nur Beach: Vor dem nächsten Aufschlag wechseln die Teams die Seite. */
  sideChange: boolean;
  rallies: Rally[];
}

export interface MatchState {
  sets: SetState[];
  setsWon: Score;
  winner: Side | null;
  contexts: Map<string, EventContext>;
}

/**
 * Gegenstücke derselben Ballberührung, z. B. Ass und Annahmefehler. Werden
 * beide erfasst, darf nur die erste Aktion einen Punkt zählen.
 */
const COUNTERPARTS: Partial<Record<Skill, readonly Skill[]>> = {
  serve: ["receive"],
  attack: ["block", "dig"],
  block: ["attack"]
};

/**
 * Dieselben Paare in umgekehrter Reihenfolge erfasst, z. B. erst der
 * Annahmefehler, dann das Ass. Das gilt nur, wenn der Gegner die Berührung
 * nicht schon vorher eingetragen hat: Nach Aufschlag und Annahmefehler gehört
 * ein Ass zum nächsten Ballwechsel.
 */
const REVERSED: Partial<Record<Skill, Skill>> = {
  receive: "serve",
  dig: "attack"
};

function setWinner(score: Score, target: number): Side | null {
  if (score.home >= target && score.home - score.away >= 2) return "home";
  if (score.away >= target && score.away - score.home >= 2) return "away";
  return null;
}

/**
 * Ordnet einen Angriff ein. `before` sind die Aktionen desselben Ballwechsels
 * davor. War schon der Gegner am Ball oder das eigene Team in Abwehr oder
 * Angriff, ist es ein Gegenangriff.
 */
function attackOrigin(
  side: Side,
  before: readonly ActionEvent[],
  serving: Side
): AttackOrigin | null {
  let reception: Quality | null = null;
  for (const action of before) {
    if (action.side !== side) {
      if (action.skill !== "serve") return { kind: "counter" };
    } else if (action.skill === "receive") {
      // Überspielt: Der Gegner hatte den Ball, auch wenn er nicht erfasst wird.
      if (action.quality === "/") return { kind: "counter" };
      reception = action.quality;
    } else if (action.skill !== "set") {
      return { kind: "counter" };
    }
  }
  if (reception) return { kind: "reception", quality: reception };
  return serving === side ? { kind: "counter" } : null;
}

/** Position 2 rückt auf 1, Position 1 ans Ende. Im Beach tauschen beide. */
export function rotate(lineup: Lineup): Lineup {
  return [...lineup.slice(1), lineup[0] ?? null];
}

function findSetter(setup: SetSetup, side: Side): number | null {
  const { lineup, setterId } = setup[side];
  const index = setterId ? lineup.indexOf(setterId) : -1;
  return index < 0 ? null : index + 1;
}

/** Aufstellung, bei der Index 0 aufschlägt, sobald das Team dran ist. */
function startLineup(match: Match, setup: SetSetup, side: Side): Lineup {
  const lineup = [...setup[side].lineup];
  // Das annehmende Team rotiert vor seinem ersten Aufschlag. Im Beach soll
  // dann der gewählte erste Aufschläger dran sein, nicht sein Partner.
  return isBeach(match) && setup.firstServe !== side ? rotate(lineup) : lineup;
}

function computeSet(
  match: Match,
  setup: SetSetup,
  contexts: Map<string, EventContext>
): SetState {
  const target = targetScore(setup.number, match.bestOf, disciplineOf(match));
  const state: SetState = {
    number: setup.number,
    beach: isBeach(match),
    score: { home: 0, away: 0 },
    serving: setup.firstServe,
    lineup: {
      home: startLineup(match, setup, "home"),
      away: startLineup(match, setup, "away")
    },
    setterPosition: {
      home: findSetter(setup, "home"),
      away: findSetter(setup, "away")
    },
    rallyOpen: false,
    lastAction: null,
    winner: null,
    overrun: null,
    sideChange: false,
    rallies: []
  };
  let closing: {
    event: ActionEvent;
    winner: Side;
    /** Letzte Aktion des Gegners in diesem Ballwechsel. */
    opponentSkill: Skill | undefined;
  } | null = null;
  let lastSkill: Partial<Record<Side, Skill>> = {};
  let serverId: string | null = null;
  let receiverId: string | null = null;
  /** Aktionen des laufenden oder eben beendeten Ballwechsels. */
  let rallyActions: ActionEvent[] = [];
  let endScore: Score | null = null;
  let rallySetters = { ...state.setterPosition };

  const finishRally = (winner: Side) => {
    state.rallies.push({
      set: setup.number,
      serving: state.serving,
      winner,
      setterPosition: { ...state.setterPosition },
      serverId: serverId ?? state.lineup[state.serving][0] ?? null,
      receiverId
    });
    serverId = null;
    receiverId = null;
    state.score = { ...state.score, [winner]: state.score[winner] + 1 };
    if (winner !== state.serving) {
      state.serving = winner;
      state.lineup[winner] = rotate(state.lineup[winner]);
      const position = state.setterPosition[winner];
      if (position !== null) {
        state.setterPosition[winner] = position === 1 ? 6 : position - 1;
      }
    }
    state.rallyOpen = false;
    lastSkill = {};
    state.winner = setWinner(state.score, target);
    if (state.winner) endScore ??= state.score;
  };

  const checkOverrun = () => {
    if (!endScore) return;
    const count = (state.overrun?.count ?? 0) + 1;
    state.overrun = { score: endScore, count };
  };

  for (const event of match.events) {
    if (event.set !== setup.number) continue;
    let origin: AttackOrigin | null = null;

    if (event.type === "substitution") {
      const index = state.lineup[event.side].indexOf(event.outId);
      if (index >= 0) {
        state.lineup[event.side][index] = event.inId;
        const player = match.teams[event.side].players.find(
          p => p.id === event.inId
        );
        // Doppelwechsel: Kommt ein Zuspieler, zählt ab jetzt dessen Position.
        if (player?.position === "S") {
          state.setterPosition[event.side] = index + 1;
        }
      }
    } else if (event.type === "point") {
      checkOverrun();
      rallySetters = { ...state.setterPosition };
      finishRally(event.side);
      closing = null;
      state.lastAction = null;
    } else {
      const winner = rallyWinner(event.side, event.skill, event.quality);
      const isCounterpart: boolean =
        closing !== null &&
        !state.rallyOpen &&
        winner === closing.winner &&
        event.side !== closing.event.side &&
        (COUNTERPARTS[closing.event.skill]?.includes(event.skill) ||
          (REVERSED[closing.event.skill] === event.skill &&
            closing.opponentSkill !== event.skill));

      if (isCounterpart) {
        // Gehört noch zum eben beendeten Ballwechsel.
        const rally = state.rallies.at(-1);
        if (rally && event.skill === "attack") {
          // Der beendende Block oder Abwehrfehler ist dieselbe Berührung.
          const before = rallyActions.filter(a => a !== closing?.event);
          origin = attackOrigin(event.side, before, rally.serving);
        }
        if (rally && event.skill === "serve") {
          rally.serverId = event.playerId ?? rally.serverId;
        } else if (rally && event.skill === "receive") {
          rally.receiverId ??= event.playerId;
        }
        closing = null;
      } else {
        checkOverrun();
        if (!state.rallyOpen) rallyActions = [];
        if (event.skill === "attack") {
          origin = attackOrigin(event.side, rallyActions, state.serving);
        }
        rallyActions.push(event);
        rallySetters = { ...state.setterPosition };
        if (event.skill === "serve") serverId = event.playerId;
        else if (event.skill === "receive") receiverId ??= event.playerId;
        state.rallyOpen = true;
        closing = null;
        if (winner) {
          const opponentSkill = lastSkill[opponent(event.side)];
          finishRally(winner);
          closing = { event, winner, opponentSkill };
        } else {
          lastSkill[event.side] = event.skill;
        }
      }
      state.lastAction = event;
    }

    contexts.set(event.id, {
      event,
      scoreAfter: { ...state.score },
      setterPosition: rallySetters,
      attackOrigin: origin
    });
  }
  const played = state.score.home + state.score.away;
  state.sideChange =
    state.beach &&
    !state.rallyOpen &&
    !state.winner &&
    played > 0 &&
    played % (target === 15 ? 5 : 7) === 0;
  return state;
}

/** Leitet Spielstand, Aufschlag und Rotation vollständig aus den Events ab. */
export function computeMatch(match: Match): MatchState {
  const contexts = new Map<string, EventContext>();
  const sets = match.sets.map(setup => computeSet(match, setup, contexts));
  const setsWon: Score = { home: 0, away: 0 };
  for (const set of sets) if (set.winner) setsWon[set.winner]++;
  const needed = Math.ceil(match.bestOf / 2);
  const winner =
    setsWon.home >= needed ? "home" : setsWon.away >= needed ? "away" : null;
  return { sets, setsWon, winner, contexts };
}

export interface Suggestion {
  side: Side;
  skill: Skill;
  playerId: string | null;
}

/**
 * Beach: Aus der letzten Berührung folgt meist, wer als Nächstes spielt. Wer
 * annimmt oder abwehrt, greift an; dazwischen spielt der Partner zu.
 */
export function beachPlayer(
  state: SetState,
  side: Side,
  skill: Skill
): string | null {
  const lineup = state.lineup[side];
  if (skill === "serve") return lineup[0] ?? null;
  const last = state.rallyOpen ? state.lastAction : null;
  if (!last?.playerId || last.side !== side) return null;
  const partner = lineup.find(id => id !== last.playerId) ?? null;
  const defended = last.skill === "receive" || last.skill === "dig";
  if (skill === "attack") {
    if (defended) return last.playerId;
    return last.skill === "set" ? partner : null;
  }
  return skill === "set" && defended ? partner : null;
}

/** Feldspieler und Liberos; ohne vollständige Aufstellung der ganze Kader. */
export function courtPlayers(
  match: Match,
  state: SetState,
  side: Side
): Player[] {
  const lineup = state.lineup[side];
  const roster = match.teams[side].players;
  return lineup.includes(null)
    ? roster
    : roster.filter(p => p.position === "L" || lineup.includes(p.id));
}

/** Aufschlag und Annahme hängen davon ab, wer gerade aufschlägt. */
export function isAllowed(state: SetState, side: Side, skill: Skill): boolean {
  if (skill === "serve") return side === state.serving && !state.rallyOpen;
  if (skill === "receive") return side !== state.serving;
  return true;
}

/** Schlägt die wahrscheinlich nächste Aktion vor, um Eingaben zu sparen. */
export function suggestNext(
  state: SetState,
  scouted: Side | "both"
): Suggestion {
  const isScouted = (side: Side) => scouted === "both" || scouted === side;
  const next = (side: Side, skill: Skill): Suggestion => {
    if (isScouted(side)) {
      const playerId = state.beach ? beachPlayer(state, side, skill) : null;
      return { side, skill, playerId };
    }
    // Das andere Team wird nicht erfasst: weiter mit dessen Gegenüber.
    return { side: opponent(side), skill: "dig", playerId: null };
  };

  if (!state.rallyOpen || !state.lastAction) {
    if (isScouted(state.serving)) {
      return {
        side: state.serving,
        skill: "serve",
        playerId: state.lineup[state.serving][0] ?? null
      };
    }
    return {
      side: opponent(state.serving),
      skill: "receive",
      playerId: null
    };
  }

  const { side, skill, quality } = state.lastAction;
  switch (skill) {
    case "serve":
      return next(opponent(side), "receive");
    case "receive":
      // Überspielte Annahme: der Gegner ist am Ball.
      return next(quality === "/" ? opponent(side) : side, "attack");
    case "attack":
      return next(opponent(side), "dig");
    default:
      return next(side, "attack");
  }
}
