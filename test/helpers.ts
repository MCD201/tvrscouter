import type {
  ActionEvent,
  Match,
  Quality,
  Side,
  Skill,
  Team
} from "@/domain/types";

export function team(prefix: string): Team {
  return {
    id: prefix,
    name: prefix,
    players: [1, 2, 3, 4, 5, 6, 7, 8].map(n => ({
      id: `${prefix}${n}`,
      number: n,
      name: `Spieler ${n}`,
      position: n === 1 || n === 8 ? "S" : null
    }))
  };
}

const lineup = (p: string) => [1, 2, 3, 4, 5, 6].map(n => `${p}${n}`);

export function match(): Match {
  return {
    id: "m",
    date: "2026-01-01",
    teams: { home: team("h"), away: team("a") },
    bestOf: 5,
    detailLevel: "detailed",
    scouted: "both",
    video: null,
    sets: [
      {
        number: 1,
        firstServe: "home",
        home: { lineup: lineup("h"), setterId: "h1" },
        away: { lineup: lineup("a"), setterId: "a1" }
      }
    ],
    events: []
  };
}

let id = 0;
const base = () => ({
  id: `e${++id}`,
  set: 1,
  at: 0,
  videoTime: null,
  live: true
});

export function action(
  side: Side,
  skill: Skill,
  quality: Quality,
  extra: Partial<ActionEvent> = {}
): ActionEvent {
  return {
    ...base(),
    type: "action",
    side,
    skill,
    quality,
    playerId: null,
    ...extra
  };
}

export const point = (side: Side) => ({
  ...base(),
  type: "point" as const,
  side
});

export const sub = (side: Side, outId: string, inId: string) => ({
  ...base(),
  type: "substitution" as const,
  side,
  outId,
  inId
});
