import { db } from "@/db";

/*
 * Lokale Videos werden nicht kopiert. Browser mit File System Access API
 * (Chrome, Edge) merken sich einen Verweis, sonst wird die Datei nach jedem
 * Neuladen erneut ausgewählt.
 */
interface PickerWindow {
  showOpenFilePicker?: (options: {
    types: { description: string; accept: Record<string, string[]> }[];
  }) => Promise<FileSystemFileHandle[]>;
}

type PermissionHandle = FileSystemFileHandle & {
  queryPermission(o: { mode: "read" }): Promise<PermissionState>;
  requestPermission(o: { mode: "read" }): Promise<PermissionState>;
};

/** Für die laufende Sitzung geöffnete Dateien, je Spiel. */
const openFiles = new Map<string, File>();

function pickWithInput(): Promise<File | null> {
  return new Promise(resolve => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "video/*";
    input.addEventListener("change", () => resolve(input.files?.[0] ?? null));
    input.addEventListener("cancel", () => resolve(null));
    input.click();
  });
}

export async function pickVideo(matchId: string): Promise<File | null> {
  const picker = (window as PickerWindow).showOpenFilePicker;
  let file: File | null = null;
  if (picker) {
    try {
      const [handle] = await picker({
        types: [
          {
            description: "Video",
            accept: { "video/*": [".mp4", ".m4v", ".mov", ".webm", ".mkv"] }
          }
        ]
      });
      if (handle) {
        file = await handle.getFile();
        await db.videoHandles.put({ matchId, handle });
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        throw error;
      }
    }
  } else {
    file = await pickWithInput();
  }
  if (file) openFiles.set(matchId, file);
  return file;
}

/** Öffnet die gemerkte Datei; `ask` darf nur nach einem Klick gesetzt sein. */
export async function reopenVideo(
  matchId: string,
  ask: boolean
): Promise<File | null> {
  const open = openFiles.get(matchId);
  if (open) return open;
  const entry = await db.videoHandles.get(matchId);
  if (!entry) return null;
  const handle = entry.handle as PermissionHandle;
  try {
    let permission = await handle.queryPermission({ mode: "read" });
    if (permission !== "granted" && ask) {
      permission = await handle.requestPermission({ mode: "read" });
    }
    if (permission !== "granted") return null;
    const file = await handle.getFile();
    openFiles.set(matchId, file);
    return file;
  } catch {
    // Datei verschoben oder gelöscht: Der Nutzer wählt sie neu aus.
    return null;
  }
}

export async function forgetVideo(matchId: string): Promise<void> {
  openFiles.delete(matchId);
  await db.videoHandles.delete(matchId);
}
