import {
  beachPlayer,
  courtPlayers,
  isAllowed,
  suggestNext,
  type SetState
} from "./rally";
import { disciplineOf, RULES } from "./rules";
import { hasZones, qualitiesFor, skillsFor } from "./skills";
import { opponent, SIDES } from "./types";
import type { AttackType, Match, Quality, Side, Skill, Zone } from "./types";

export type SpeechCommand =
  | "undo"
  | "redo"
  | "discard"
  | "play"
  | "pause"
  | "back"
  | "forward"
  | "slower"
  | "faster";

interface Rating {
  quality: Quality;
  /** Aktionen, zu denen das Wort passt; ohne Angabe zu allen. */
  skills?: readonly Skill[];
}

export interface Said {
  side?: Side;
  number?: number;
  /** Kennungen aller Spieler, auf die ein genannter Name passt. */
  named?: string[];
  /** Ausdrücklich ohne Spieler. */
  nobody?: true;
  skill?: Skill;
  attackType?: AttackType;
  startZone?: Zone;
  endZone?: Zone;
  rating?: Rating;
  /** Punkt ohne Aktion für dieses Team. */
  point?: Side;
  command?: SpeechCommand;
}

/** Abschnitt einer Ansage: höchstens eine Aktion, ein Punkt oder Befehl. */
export interface Phrase {
  /** Anteil der Ansage (0 bis 1), der vor diesem Abschnitt liegt. */
  offset: number;
  said: Said;
  /** Nicht verstanden oder im Widerspruch zu vorher Gesagtem. */
  unclear: string[];
}

const POINT: Rating = { quality: "#", skills: ["serve", "attack", "block"] };

/** Neben den Begriffen der Oberfläche stehen hier übliche Verhörer. */
const VOCABULARY: readonly [string, Said][] = [
  ["aufschlag aufschläge", { skill: "serve" }],
  ["annahme abnahme", { skill: "receive" }],
  ["zuspiel zuspiele", { skill: "set" }],
  ["angriff angriffe", { skill: "attack" }],
  ["block blog", { skill: "block" }],
  ["abwehr feldabwehr", { skill: "dig" }],

  ["ass as", { rating: { quality: "#", skills: ["serve"] } }],
  ["punkt", { rating: POINT }],
  ["perfekt", { rating: { quality: "#" } }],
  ["gut", { rating: { quality: "+" } }],
  ["druckvoll", { rating: { quality: "+", skills: ["serve", "attack"] } }],
  ["neutral", { rating: { quality: "!" } }],
  ["schwach schlecht", { rating: { quality: "-" } }],
  ["überspielt", { rating: { quality: "/", skills: ["serve", "receive"] } }],
  ["geblockt", { rating: { quality: "/", skills: ["attack"] } }],
  ["fehler", { rating: { quality: "=" } }],

  ["hart", { attackType: "hard" }],
  ["leger", { attackType: "roll" }],
  ["finte finde", { attackType: "tip" }],
  ["cut cat", { attackType: "cut" }],
  ["longline", { attackType: "line" }],
  ["diagonal", { attackType: "cross" }],
  ["poke", { attackType: "poke" }],

  ["heim", { side: "home" }],
  ["gast gäste", { side: "away" }],
  ["unbekannt", { nobody: true }],

  ["rückgängig", { command: "undo" }],
  ["wiederherstellen", { command: "redo" }],
  ["verwerfen korrektur", { command: "discard" }],
  ["weiter abspielen", { command: "play" }],
  ["pause stopp stop", { command: "pause" }],
  ["zurück", { command: "back" }],
  ["vorwärts", { command: "forward" }],
  ["langsamer", { command: "slower" }],
  ["schneller", { command: "faster" }],

  // Füllwörter tragen nichts bei. „von“, „nach“ und „auf“ stehen vor Zonen.
  [
    "und dann der die das den dem nummer spieler spielerin mit zone ein eine " +
      "sehr shot bitte machen für also ja jetzt ok okay äh ähm von vom nach auf",
    {}
  ]
];

const UNITS = "ein zwei drei vier fünf sechs sieben acht neun".split(" ");
const TENS =
  "zwanzig dreißig vierzig fünfzig sechzig siebzig achtzig neunzig".split(" ");
const IRREGULAR: Record<number, string> = {
  1: "eins",
  10: "zehn",
  11: "elf",
  12: "zwölf",
  16: "sechzehn",
  17: "siebzehn"
};

/** Zahlwort für eine Trikotnummer von 1 bis 99. */
export function numberWord(n: number): string {
  if (IRREGULAR[n]) return IRREGULAR[n];
  const unit = UNITS[(n % 10) - 1] ?? "";
  if (n < 10) return unit;
  if (n < 20) return `${unit}zehn`;
  const ten = TENS[Math.floor(n / 10) - 2] ?? "";
  return unit ? `${unit}und${ten}` : ten;
}

const plain = (text: string) =>
  text.normalize("NFC").toLowerCase().replaceAll("ß", "ss");

const LEXICON = new Map(
  VOCABULARY.flatMap(([words, said]) =>
    words.split(" ").map(word => [word, said] as const)
  )
);
const NUMBERS = new Map(
  Array.from({ length: 99 }, (_, i) => [plain(numberWord(i + 1)), i + 1])
);
NUMBERS.set("zwo", 2);

const numberOf = (word = "") =>
  /^\d+$/.test(word) ? Number(word) : NUMBERS.get(word);

// „Angriffsfehler“ sind zwei Angaben in einem Wort.
const COMPOUND =
  /^(aufschlag|annahme|zuspiel|angriff|block|abwehr)s?(punkt|fehler)$/;

const wordsOf = (text: string): string[] =>
  (plain(text).match(/[\p{L}\d]+/gu) ?? []).flatMap(
    word => COMPOUND.exec(word)?.slice(1) ?? word
  );

/** Namen dieses Spiels, ganz und in einzelnen Wörtern. */
function namesOf(match: Match): Map<string, Said> {
  const players = new Map<string, string[]>();
  const teams = new Map<string, Side[]>();
  const collect = <T>(target: Map<string, T[]>, name: string, value: T) => {
    const words = wordsOf(name);
    const keys = new Set(
      words.filter(w => w.length > 2 && !LEXICON.has(w) && !numberOf(w))
    );
    if (words.length > 1) keys.add(words.join(" "));
    for (const key of keys) {
      target.set(key, [...(target.get(key) ?? []), value]);
    }
  };
  for (const side of SIDES) {
    collect(teams, match.teams[side].name, side);
    for (const { id, name } of match.teams[side].players) {
      collect(players, name, id);
    }
  }
  const names = new Map<string, Said>();
  for (const [key, [side, other]] of teams) {
    if (side && !other) names.set(key, { side });
  }
  // Beach-Teams heißen oft wie ihre Spieler, dann ist der Spieler gemeint.
  for (const [key, named] of players) names.set(key, { named });
  return names;
}

interface Token {
  text: string;
  /** Stelle des ersten Worts in der Ansage. */
  index: number;
  /** null: unbekanntes Wort, leer: Füllwort. */
  said: Said | null;
}

function tokenize(words: readonly string[], match: Match): Token[] {
  const names = namesOf(match);
  const longest = Math.max(
    1,
    ...[...names.keys()].map(key => key.split(" ").length)
  );
  const tokens: Token[] = [];
  let index = 0;
  const push = (length: number, said: Said | null) => {
    const text = words.slice(index, index + length).join(" ");
    tokens.push({ text, index, said });
    index += length;
  };
  /** Zone hinter „von“, „nach“ oder „auf“, mit der Zahl der Wörter dazu. */
  const zoneAfter = (skip: readonly string[]) => {
    let at = index + 1;
    while (skip.includes(words[at] ?? "")) at++;
    const zone = numberOf(words[at]);
    return zone && zone <= 9
      ? { zone: zone as Zone, length: at + 1 - index }
      : null;
  };

  while (index < words.length) {
    const word = words[index]!;
    let length = Math.min(longest, words.length - index);
    while (length && !names.has(words.slice(index, index + length).join(" "))) {
      length--;
    }
    if (length) {
      push(length, names.get(words.slice(index, index + length).join(" "))!);
      continue;
    }
    const number = numberOf(word);
    if (number !== undefined) {
      push(1, { number });
      continue;
    }
    // „von der Sieben“ meint den Spieler, „von sieben“ die Zone.
    if (word === "von" || word === "vom") {
      const start = zoneAfter(["zone"]);
      push(start?.length ?? 1, start ? { startZone: start.zone } : {});
      continue;
    }
    if (word === "nach" || word === "auf") {
      const end = zoneAfter(["zone", "die"]);
      push(end?.length ?? 1, end ? { endZone: end.zone } : {});
      continue;
    }
    // „Gegner“ ist nur eindeutig, wenn ein einzelnes Team erfasst wird.
    if (word === "gegner" && match.scouted !== "both") {
      push(1, { side: opponent(match.scouted) });
      continue;
    }
    push(1, LEXICON.get(word) ?? null);
  }
  return tokens;
}

/** Übernimmt Angaben; liefert false, wenn sie früheren widersprechen. */
function merge(target: Said, said: Said): boolean {
  const entries = Object.entries(said) as [keyof Said, unknown][];
  if (entries.some(([key, v]) => key in target && target[key] !== v)) {
    return false;
  }
  Object.assign(target, said);
  return true;
}

/**
 * Zerlegt eine Ansage in Abschnitte. Eine Bewertung schließt eine Aktion ab,
 * danach beginnt die nächste. Was überwiegend aus fremden Wörtern besteht, war
 * nicht für die App gedacht und ergibt eine leere Liste.
 */
export function parseSpeech(text: string, match: Match): Phrase[] {
  const words = wordsOf(text);
  const tokens = tokenize(words, match);
  const unknown = tokens.filter(token => !token.said).length;
  if (unknown > tokens.length - unknown) return [];

  const meaningful = tokens.filter(
    ({ said }) => !said || Object.keys(said).length > 0
  );
  const phrases: Phrase[] = [];
  let phrase: Phrase | null = null;
  for (let i = 0; i < meaningful.length; i++) {
    const { text: word, index, said } = meaningful[i]!;
    if (!phrase) {
      phrase = { offset: index / words.length, said: {}, unclear: [] };
      phrases.push(phrase);
    }
    const before = Object.keys(phrase.said);
    const isFirst = !before.length && !phrase.unclear.length;
    if (!said || (said.command && !isFirst)) {
      phrase.unclear.push(word);
      continue;
    }
    if (said.rating === POINT) {
      // „Punkt Heim“ und „Heim Punkt“ zählen ohne Aktion.
      const next = isFirst ? meaningful[i + 1]?.said?.side : undefined;
      const point = next ?? (before.join() === "side" && phrase.said.side);
      if (point && !phrase.unclear.length) {
        phrase.said = { point };
        phrase = null;
        if (next) i++;
        continue;
      }
    }
    if (!merge(phrase.said, said)) phrase.unclear.push(word);
    if (said.rating || said.command) phrase = null;
  }
  return phrases;
}

/** Was vor der Ansage schon gewählt war, per Taste, Maus oder Stimme. */
export interface Selection {
  side?: Side;
  skill?: Skill;
  playerId?: string | null;
}

export interface SpeechProblem {
  code:
    | "unclear"
    | "side"
    | "player"
    | "noPlayer"
    | "noSkill"
    | "skill"
    | "detail"
    | "rating"
    | "setOver";
  value?: string;
}

export interface Resolved {
  /** Zu übernehmende Auswahl, nur Eindeutiges. */
  pick: Selection &
    Pick<Said, "attackType" | "startZone" | "endZone"> & { side: Side };
  /** Gesetzt, wenn die Aktion vollständig ist und gespeichert werden darf. */
  quality: Quality | null;
  problem: SpeechProblem | null;
}

/** Ergänzt eine Ansage um Auswahl und Vorschlag und prüft sie. */
export function resolvePhrase(
  { said, unclear }: Phrase,
  selection: Selection,
  state: SetState,
  match: Match
): Resolved {
  const { number, named, rating, attackType, startZone, endZone } = said;
  const suggestion = suggestNext(state, match.scouted);
  const problems: SpeechProblem[] = [];
  const fail = (code: SpeechProblem["code"], value?: string | number) =>
    problems.push(
      value === undefined ? { code } : { code, value: String(value) }
    );
  if (unclear.length) fail("unclear", unclear.join(", "));

  // „Finte“ gibt es nur im Angriff, „Ass“ nur beim Aufschlag.
  const implied: Skill | undefined = attackType
    ? "attack"
    : rating?.skills?.length === 1
      ? rating.skills[0]
      : undefined;
  const nameSides = SIDES.filter(side =>
    courtPlayers(match, state, side).some(p => named?.includes(p.id))
  );
  const spokenSkill = said.skill ?? selection.skill ?? implied;
  const side =
    said.side ??
    (nameSides.length === 1 ? nameSides[0] : undefined) ??
    selection.side ??
    (spokenSkill === "serve"
      ? state.serving
      : spokenSkill === "receive"
        ? opponent(state.serving)
        : suggestion.side);
  const pick: Resolved["pick"] = { side };
  if (match.scouted !== "both" && match.scouted !== side) {
    fail("side", match.teams[side].name);
    return {
      pick: { side: match.scouted },
      quality: null,
      problem: problems[0]!
    };
  }

  // Beim Wechsel des Teams beginnt die Auswahl von vorn.
  const kept = side === (selection.side ?? suggestion.side) ? selection : {};
  const isSuggested = side === suggestion.side;
  const skill =
    said.skill ??
    kept.skill ??
    implied ??
    (isSuggested ? suggestion.skill : null);
  const canPlay =
    skill !== null &&
    skillsFor(match.detailLevel).includes(skill) &&
    isAllowed(state, side, skill);
  if (skill && !canPlay) fail("skill", skill);
  else if (skill && (said.skill || implied)) pick.skill = skill;

  let playerId = kept.playerId;
  if (said.nobody) playerId = pick.playerId = null;
  if (number !== undefined || named) {
    const [found, other] = courtPlayers(match, state, side).filter(
      p =>
        (number === undefined || p.number === number) &&
        (!named || named.includes(p.id))
    );
    if (found && !other) playerId = pick.playerId = found.id;
    else {
      const names = match.teams[side].players.filter(p =>
        named?.includes(p.id)
      );
      fail("player", number ?? names.map(p => p.name).join(", "));
    }
  }
  if (playerId === undefined && skill) {
    const guess = state.beach
      ? beachPlayer(state, side, skill)
      : isSuggested && skill === suggestion.skill
        ? suggestion.playerId
        : null;
    playerId = guess ?? undefined;
  }

  if (attackType || startZone || endZone) {
    const fits =
      match.detailLevel === "detailed" &&
      canPlay &&
      hasZones(skill) &&
      (!attackType ||
        (skill === "attack" &&
          RULES[disciplineOf(match)].attackTypes.includes(attackType)));
    if (fits) {
      if (attackType) pick.attackType = attackType;
      if (startZone) pick.startZone = startZone;
      if (endZone) pick.endZone = endZone;
    } else fail("detail");
  }

  if (rating) {
    if (!skill) fail("noSkill");
    else if (
      !(rating.skills ?? [skill]).includes(skill) ||
      !qualitiesFor(skill, match.detailLevel).includes(rating.quality)
    ) {
      fail("rating", skill);
    }
    if (playerId === undefined) fail("noPlayer");
  }
  const problem = problems[0] ?? null;
  return { pick, quality: problem ? null : (rating?.quality ?? null), problem };
}

/** Begriffe, die die Erkennung bevorzugen soll. */
export function speechHints(match: Match): string[] {
  const players = SIDES.flatMap(side => match.teams[side].players);
  const words = VOCABULARY.filter(([, said]) => Object.keys(said).length).map(
    ([spoken]) => spoken.split(" ")[0]!
  );
  return [
    ...new Set([
      ...words,
      ...Array.from({ length: 9 }, (_, i) => numberWord(i + 1)),
      ...players.map(p => numberWord(p.number)),
      ...players.map(p => p.name.trim()),
      ...SIDES.map(side => match.teams[side].name.trim())
    ])
  ].filter(Boolean);
}
