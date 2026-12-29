type Cell = string | number | null;

function field(value: Cell): string {
  if (typeof value === "number") return String(value).replace(".", ",");
  // Tabellenprogramme würden Namen mit diesen Anfängen als Formel ausführen.
  const text = (value ?? "").replace(/^[=+\-@\t\r]/, "'$&");
  return /[;"\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** CSV für deutsches Excel: Semikolon, Dezimalkomma, UTF-8 mit Kennung. */
export function toCsv(rows: readonly (readonly Cell[])[]): string {
  return `\uFEFF${rows.map(row => row.map(field).join(";")).join("\r\n")}\r\n`;
}

/** Entfernt Zeichen, die in Dateinamen nicht erlaubt sind. */
export function fileName(...parts: string[]): string {
  return parts
    .map(part => part.trim().replace(/[\\/:*?"<>|\s]+/g, "_"))
    .filter(Boolean)
    .join("-");
}
