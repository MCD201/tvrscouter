import { describe, expect, it } from "vitest";
import {
  backupFileName,
  expiredBackups,
  KEEP_BACKUPS,
  needsReminder
} from "@/domain/autoBackup";

describe("Automatische Sicherung", () => {
  it("benennt Dateien nach Gerät und lokalem Tag", () => {
    const date = new Date(2026, 0, 5, 9, 7, 3);
    expect(backupFileName("ab12", date)).toBe(
      "tvrscouter-auto-ab12-2026-01-05.json"
    );
    expect(backupFileName("ab12", date, true)).toBe(
      "tvrscouter-auto-ab12-2026-01-05-090703.json"
    );
  });

  it("löscht nur die ältesten eigenen Sicherungen", () => {
    const own = Array.from({ length: KEEP_BACKUPS + 2 }, (_, i) =>
      backupFileName("ab12", new Date(2026, 0, 1 + i))
    );
    const others = [
      "tvrscouter-auto-zz99-2020-01-01.json",
      "tvrscouter-2020-01-01.json",
      "tvrscouter-auto-ab12-2020-01-01 Kopie.json",
      "Trainingsplan.pdf"
    ];
    expect(expiredBackups([...others, ...own], "ab12").sort()).toEqual(
      own.slice(0, 2)
    );
  });

  it("erinnert ohne oder bei alter Sicherung", () => {
    const now = Date.UTC(2026, 0, 20);
    expect(needsReminder(null, now)).toBe(true);
    expect(needsReminder(Date.UTC(2026, 0, 10), now)).toBe(true);
    expect(needsReminder(Date.UTC(2026, 0, 15), now)).toBe(false);
  });
});
