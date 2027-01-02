import { execFile } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const FROM_DOCUMENTS = ["My Games", "Rocket League", "TAGame", "Logs", "Launch.log"];

/** Asks Windows: the Documents folder can be on another drive, or in OneDrive. */
async function documentsFolder(): Promise<string> {
  const usual = join(homedir(), "Documents");
  if (process.platform !== "win32") return usual;
  const shell = join(process.env.SystemRoot ?? "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  const command = "[Console]::OutputEncoding = [Text.Encoding]::UTF8; [Environment]::GetFolderPath('MyDocuments')";
  // Everything is slow while Windows starts, and so does the Stream Deck app.
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const { stdout } = await promisify(execFile)(shell, ["-NoProfile", "-NonInteractive", "-Command", command], {
        windowsHide: true,
        timeout: 20_000,
      });
      return stdout.replace(/^\uFEFF/, "").trim() || usual;
    } catch {
      // Tried again, then the usual folder.
    }
  }
  return usual;
}

let found: Promise<string> | undefined;

/** Where the game writes its log. Asked once. */
export function defaultLogPath(): Promise<string> {
  return (found ??= documentsFolder().then((documents) => join(documents, ...FROM_DOCUMENTS)));
}
