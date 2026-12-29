import { describe, expect, it } from "vitest";
import { insertEvent, matchUntil, previousId } from "@/domain/insert";
import { computeMatch } from "@/domain/rally";
import { match, point } from "./helpers";

function twoSets() {
  const m = match();
  m.sets.push({ ...m.sets[0]!, number: 2 });
  m.events = [
    { ...point("home"), id: "a", at: 1000 },
    { ...point("home"), id: "b", at: 3000 },
    { ...point("away"), id: "c", at: 9000, set: 2 }
  ];
  return m;
}
const ids = (m: ReturnType<typeof match>) => m.events.map(e => e.id);

describe("Nachtragen", () => {
  it("fügt in der Mitte, am Anfang und am Ende eines früheren Satzes ein", () => {
    const m = twoSets();
    insertEvent(m, { set: 1, afterId: "a" }, { ...point("away"), id: "mid" });
    insertEvent(m, { set: 1, afterId: null }, { ...point("away"), id: "top" });
    insertEvent(m, { set: 1, afterId: "b" }, { ...point("away"), id: "end" });
    expect(ids(m)).toEqual(["top", "a", "mid", "b", "end", "c"]);
    expect(computeMatch(m).sets.map(s => s.score)).toEqual([
      { home: 2, away: 3 },
      { home: 0, away: 1 }
    ]);
  });

  it("fügt in einen leeren Satz vor späteren Sätzen ein", () => {
    const m = twoSets();
    m.events = m.events.filter(e => e.set === 2);
    insertEvent(m, { set: 1, afterId: null }, { ...point("home"), id: "x" });
    expect(ids(m)).toEqual(["x", "c"]);
  });

  it("schätzt Zeiten aus den Nachbarn, behält aber eine echte Videozeit", () => {
    const m = twoSets();
    m.events[0]!.videoTime = 10;
    m.events[1]!.videoTime = 12;
    insertEvent(m, { set: 1, afterId: "a" }, { ...point("away"), id: "x" });
    expect(m.events[1]).toMatchObject({ at: 2000, videoTime: 11 });
    insertEvent(
      m,
      { set: 1, afterId: "x" },
      { ...point("away"), id: "y", videoTime: 11.7, live: false }
    );
    expect(m.events[2]).toMatchObject({ id: "y", videoTime: 11.7 });
  });

  it("liefert den Stand an der Stelle, ohne das Spiel zu ändern", () => {
    const m = twoSets();
    const at = (afterId: string | null) =>
      computeMatch(matchUntil(m, { set: 1, afterId })).sets[0]!.score.home;
    expect([at(null), at("a"), at("b")]).toEqual([0, 1, 2]);
    expect(m.events).toHaveLength(3);
  });

  it("findet den Vorgänger nur im selben Satz", () => {
    const m = twoSets();
    expect(previousId(m, "b")).toBe("a");
    expect(previousId(m, "a")).toBeNull();
    expect(previousId(m, "c")).toBeNull();
  });
});
