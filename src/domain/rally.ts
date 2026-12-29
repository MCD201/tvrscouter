import type {
  ActionEvent,
  Lineup,
  Match,
  MatchEvent,
  SetSetup,
  Side,
  Skill
} from "./types";
import { opponent } from "./types";
import { rallyWinner } from "./skills";

export type Score = Record<Side, number>;

export interface Rally {
  set: number;
  serving: Side;
  winner: Side;
  /** Position (1-6) des Zuspielers beim Aufschlag, null wenn unbekannt. */
  setterPosition: Record<Side, number | null>;
}

export interface EventContext {
  event: MatchEvent;
  scoreAfter: Score;
  setterPosition: Record<Side, number | null>;
}

export interface SetState {
  number: number;
  score: Score;
  serving: Side;
  /** Aktuelle Aufstellung, Index 0 = Position 1. */
  lineup: Record<Side, Lineup>;
  setterPosition: Record<Side, number | null>;
  /** Es wurde schon eine Aktion im laufenden Ballwechsel erfasst. */
  rallyOpen: boolean;
  lastAction: ActionEvent | null;
  winner: Side | null;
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

export function targetScore(set: number, bestOf: 3 | 5): number {
  return set === bestOf ? 15 : 25;
}

function setWinner(score: Score, target: number): Side | null {
  if (score.home >= target && score.home - score.away >= 2) return "home";
  if (score.away >= target && score.away - score.home >= 2) return "away";
  return null;
}

/** Eine Rotation: Position 2 rückt auf 1, Position 1 auf 6. */
export function rotate(lineup: Lineup): Lineup {
  return [...lineup.slice(1), lineup[0] ?? null];
}

function findSetter(setup: SetSetup, side: Side): number | null {
  const { lineup, setterId } = setup[side];
  const index = setterId ? lineup.indexOf(setterId) : -1;
  return index < 0 ? null : index + 1;
}

function computeSet(
  match: Match,
  setup: SetSetup,
  contexts: Map<string, EventContext>
): SetState {
  const target = targetScore(setup.number, match.bestOf);
  const state: SetState = {
    number: setup.number,
    score: { home: 0, away: 0 },
    serving: setup.firstServe,
    lineup: { home: [...setup.home.lineup], away: [...setup.away.lineup] },
    setterPosition: {
      home: findSetter(setup, "home"),
      away: findSetter(setup, "away")
    },
    rallyOpen: false,
    lastAction: null,
    winner: null,
    rallies: []
  };
  let closing: {
    event: ActionEvent;
    winner: Side;
    /** Letzte Aktion des Gegners in diesem Ballwechsel. */
    opponentSkill: Skill | undefined;
  } | null = null;
  let lastSkill: Partial<Record<Side, Skill>> = {};
  let rallySetters = { ...state.setterPosition };

  const finishRally = (winner: Side) => {
    state.rallies.push({
      set: setup.number,
      serving: state.serving,
      winner,
      setterPosition: { ...state.setterPosition }
    });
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
  };

  for (const event of match.events) {
    if (event.set !== setup.number) continue;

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
        closing = null;
      } else {
        rallySetters = { ...state.setterPosition };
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
      setterPosition: rallySetters
    });
  }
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

/** Schlägt die wahrscheinlich nächste Aktion vor, um Eingaben zu sparen. */
export function suggestNext(
  state: SetState,
  scouted: Side | "both"
): Suggestion {
  const isScouted = (side: Side) => scouted === "both" || scouted === side;
  const next = (side: Side, skill: Skill): Suggestion => {
    if (isScouted(side)) return { side, skill, playerId: null };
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
