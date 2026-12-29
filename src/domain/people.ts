import { isBeach } from "./rules";
import type { TeamMatch } from "./season";
import { SIDES } from "./types";
import type { Match, Person, Player, Team } from "./types";

/** Eine Person im Beach mit allen Kennungen, unter denen sie vorkommt. */
export interface PersonInfo {
  id: string;
  name: string;
  ids: string[];
  /** Gespeicherter Eintrag; fehlt, solange nichts bearbeitet wurde. */
  stored: Person | null;
  /** Kennungen, die sich einzeln wieder abtrennen lassen. */
  linked: { id: string; name: string; partners: string[] }[];
  /** Namen der Partner aus Teams und Spielen. */
  partners: string[];
  /** Personen aus demselben Team oder Spiel, also sicher jemand anderes. */
  met: Set<string>;
  used: boolean;
}

interface Raw {
  name: string;
  partners: Set<string>;
  met: Set<string>;
}

/** Alle Personen aus Teams, Spielen und gespeicherten Einträgen. */
export function listPeople(
  persons: readonly Person[],
  teams: readonly Team[],
  matches: readonly Match[]
): PersonInfo[] {
  const raw = new Map<string, Raw>();
  const visit = (groups: readonly (readonly Player[])[]) => {
    const everyone = groups.flat();
    for (const group of groups) {
      for (const { id, name } of group) {
        const entry = raw.get(id) ?? {
          name,
          partners: new Set(),
          met: new Set()
        };
        entry.name = name;
        for (const other of group) {
          if (other.id !== id) entry.partners.add(other.id);
        }
        for (const other of everyone) {
          if (other.id !== id) entry.met.add(other.id);
        }
        raw.set(id, entry);
      }
    }
  };
  // Das Neueste zuletzt, damit dessen Namen gelten.
  matches
    .filter(isBeach)
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach(({ teams: { home, away } }) => {
      visit([home.players, away.players]);
    });
  teams.filter(isBeach).forEach(team => visit([team.players]));

  // Verknüpfte Kennungen bilden eine Gruppe, egal von wem die Angabe stammt.
  const stored = new Map(persons.map(p => [p.id, p]));
  const parent = new Map<string, string>();
  const root = (id: string): string => {
    const next = parent.get(id) ?? id;
    return next === id ? id : root(next);
  };
  for (const { id, aliases = [] } of persons) {
    for (const alias of aliases) parent.set(root(alias), root(id));
  }
  const groups = new Map<string, string[]>();
  for (const id of new Set([...raw.keys(), ...stored.keys()])) {
    groups.set(root(id), [...(groups.get(root(id)) ?? []), id]);
  }

  const heads = new Map<string, string>();
  const lists = [...groups.values()].map(ids => {
    // Haben zwei Geräte verschieden zusammengeführt, gilt das Neuere.
    const head = ids
      .flatMap(id => stored.get(id) ?? [])
      .sort(
        (a, b) =>
          (b.updatedAt ?? 0) - (a.updatedAt ?? 0) || a.id.localeCompare(b.id)
      )[0];
    const id = head?.id ?? ids[0]!;
    for (const x of ids) heads.set(x, id);
    return { id, ids, head: head ?? null };
  });

  const rawName = (id: string) => stored.get(id)?.name ?? raw.get(id)?.name;
  const nameOf = (id: string) => rawName(heads.get(id) ?? id) ?? "";
  const partnersOf = (ids: readonly string[]) => [
    ...new Set(
      ids.flatMap(id => [...(raw.get(id)?.partners ?? [])].map(nameOf))
    )
  ];

  return lists
    .map(({ id, ids, head }) => ({
      id,
      ids,
      name: nameOf(id),
      stored: head,
      linked: ids
        .filter(
          other =>
            other !== id &&
            (head?.aliases?.includes(other) ||
              stored.get(other)?.aliases?.includes(id))
        )
        .map(other => ({
          id: other,
          name: rawName(other) ?? "",
          partners: partnersOf([other])
        })),
      partners: partnersOf(ids).sort((a, b) => a.localeCompare(b, "de")),
      met: new Set(
        ids.flatMap(x =>
          [...(raw.get(x)?.met ?? [])].map(other => heads.get(other) ?? other)
        )
      ),
      used: ids.some(x => raw.has(x))
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
}

export const canMerge = (a: PersonInfo, b: PersonInfo): boolean =>
  a.id !== b.id && !a.met.has(b.id) && !b.met.has(a.id);

const normalized = (name: string) => name.trim().toLowerCase();

export const sameName = (a: string, b: string): boolean =>
  !!a.trim() && normalized(a) === normalized(b);

const markedDistinct = (a: PersonInfo, b: PersonInfo) =>
  !!a.stored?.distinct?.some(id => b.ids.includes(id)) ||
  !!b.stored?.distinct?.some(id => a.ids.includes(id));

/** Gleichnamige Personen, über die noch nicht entschieden ist. */
export function mergeSuggestions(
  people: readonly PersonInfo[]
): [PersonInfo, PersonInfo][] {
  return people.flatMap((a, index) =>
    people
      .slice(index + 1)
      .filter(
        b => sameName(a.name, b.name) && canMerge(a, b) && !markedDistinct(a, b)
      )
      .map((b): [PersonInfo, PersonInfo] => [a, b])
  );
}

/** Eintrag zum Speichern, mit dem Zeitstempel des bisherigen. */
export const personEntry = ({ id, name, stored }: PersonInfo): Person => ({
  ...(stored ?? { id }),
  name
});

const without = (list: readonly string[] | undefined, ...ids: string[]) =>
  (list ?? []).filter(id => !ids.includes(id));

/** `other` gehört ab jetzt zu `person`; dessen Einträge bleiben erhalten. */
export function mergedEntry(person: PersonInfo, other: PersonInfo): Person {
  const entry = personEntry(person);
  return {
    ...entry,
    aliases: [...without(entry.aliases, other.id), other.id],
    distinct: without(entry.distinct, ...other.ids)
  };
}

export function distinctEntry(person: PersonInfo, other: PersonInfo): Person {
  const entry = personEntry(person);
  return {
    ...entry,
    distinct: [...without(entry.distinct, other.id), other.id]
  };
}

/** Beide Einträge nach dem Trennen, soweit sie sich ändern. */
export function separatedEntries(
  person: PersonInfo,
  id: string,
  persons: readonly Person[]
): Person[] {
  const entry = personEntry(person);
  const other = persons.find(p => p.id === id);
  return [
    {
      ...entry,
      aliases: without(entry.aliases, id),
      // Sonst käme sofort wieder der Vorschlag zum Zusammenführen.
      distinct: [...without(entry.distinct, id), id]
    },
    ...(other?.aliases?.includes(person.id)
      ? [{ ...other, aliases: without(other.aliases, person.id) }]
      : [])
  ];
}

/** Ersetzt verknüpfte Kennungen durch die Person, auch in allen Aktionen. */
function unifyMatch(
  match: Match,
  byId: ReadonlyMap<string, PersonInfo>
): Match {
  const idOf = <T extends string | null>(id: T) =>
    (id === null ? id : (byId.get(id)?.id ?? id)) as T;
  const teamOf = (team: Team): Team => ({
    ...team,
    players: team.players.map(p => ({
      ...p,
      id: idOf(p.id),
      name: byId.get(p.id)?.name ?? p.name
    }))
  });
  return {
    ...match,
    teams: { home: teamOf(match.teams.home), away: teamOf(match.teams.away) },
    sets: match.sets.map(set => ({
      ...set,
      home: { ...set.home, lineup: set.home.lineup.map(idOf) },
      away: { ...set.away, lineup: set.away.lineup.map(idOf) }
    })),
    events: match.events.map(event =>
      event.type === "action"
        ? { ...event, playerId: idOf(event.playerId) }
        : event
    )
  };
}

/** Alle Beach-Spiele einer Person, das älteste zuerst. */
export function personMatches(
  matches: readonly Match[],
  person: PersonInfo,
  people: readonly PersonInfo[]
): TeamMatch[] {
  const byId = new Map(people.flatMap(p => p.ids.map(id => [id, p] as const)));
  return matches
    .filter(isBeach)
    .flatMap((match): TeamMatch[] => {
      const side = SIDES.find(s =>
        match.teams[s].players.some(p => person.ids.includes(p.id))
      );
      return side ? [{ match: unifyMatch(match, byId), side }] : [];
    })
    .sort((a, b) => a.match.date.localeCompare(b.match.date));
}
