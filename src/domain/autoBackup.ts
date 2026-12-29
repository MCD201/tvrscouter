/** So viele automatische Sicherungen bleiben je Gerät erhalten. */
export const KEEP_BACKUPS = 30;

/** Ohne eigene Sicherung wird nach so vielen Tagen erinnert. */
export const REMIND_AFTER_DAYS = 7;

const DAY = 24 * 60 * 60 * 1000;
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Eine Datei je Gerät und Tag. Die Gerätekennung verhindert, dass ein zweites
 * Gerät oder ein geleerter Browser fremde Sicherungen im Ordner überschreibt.
 */
export function backupFileName(
  deviceId: string,
  date: Date,
  snapshot = false
): string {
  const day = [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate())
  ].join("-");
  const time = [date.getHours(), date.getMinutes(), date.getSeconds()]
    .map(pad)
    .join("");
  return `tvrscouter-auto-${deviceId}-${day}${snapshot ? `-${time}` : ""}.json`;
}

/** Überzählige eigene Sicherungen; alle anderen Dateien bleiben unberührt. */
export function expiredBackups(names: string[], deviceId: string): string[] {
  const prefix = `tvrscouter-auto-${deviceId}-`;
  return names
    .filter(
      name =>
        name.startsWith(prefix) &&
        /^\d{4}-\d{2}-\d{2}(-\d{6})?\.json$/.test(name.slice(prefix.length))
    )
    .sort()
    .reverse()
    .slice(KEEP_BACKUPS);
}

export function needsReminder(lastBackup: number | null, now: number): boolean {
  return lastBackup === null || now - lastBackup > REMIND_AFTER_DAYS * DAY;
}
