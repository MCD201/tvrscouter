import { describe, expect, it } from "vitest";
import { fileName, toCsv } from "@/domain/csv";
import { parseTime } from "@/domain/video";

describe("CSV", () => {
  it("maskiert Sonderzeichen und Formeln, lässt Zahlen unverändert", () => {
    expect(
      toCsv([
        ['7 "Max"; Müller', -12, 1.5, null],
        ["=1+1", 0, 0, 0]
      ])
    ).toBe('\uFEFF"7 ""Max""; Müller";-12;1,5;\r\n\'=1+1;0;0;0\r\n');
  });

  it("bildet erlaubte Dateinamen", () => {
    expect(fileName("2026-01-01", "TV A/B", "", "Satz 1")).toBe(
      "2026-01-01-TV_A_B-Satz_1"
    );
  });
});

it("liest Videozeiten", () => {
  expect(["75", "1:15", "1:02:03", "0:07,5"].map(parseTime)).toEqual([
    75, 75, 3723, 7.5
  ]);
  expect(["", "1:75", "abc", "1:", "-3"].map(parseTime)).toEqual(
    Array(5).fill(null)
  );
});
