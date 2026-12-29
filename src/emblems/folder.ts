import { readdir, readFile, stat } from "node:fs/promises";
import { extname, join } from "node:path";
import { RANK_IDS, shortName, type RankId } from "../protocol/ranks.ts";

const MAX_BYTES = 10 * 1024 * 1024;
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff]);

/** Accepted extensions, in order of preference. */
const FORMATS: Record<string, { mime: string; matches: (bytes: Buffer) => boolean }> = {
  ".png": { mime: "image/png", matches: (b) => b.subarray(0, 8).equals(PNG) },
  ".svg": { mime: "image/svg+xml", matches: (b) => /<svg[\s>]/i.test(b.toString("utf8")) },
  ".jpg": { mime: "image/jpeg", matches: (b) => b.subarray(0, 3).equals(JPEG) },
  ".jpeg": { mime: "image/jpeg", matches: (b) => b.subarray(0, 3).equals(JPEG) },
};

export type Emblem =
  | { status: "found"; file: string; dataUri: string }
  | { status: "unreadable"; file: string }
  | { status: "missing" };

export type EmblemFolder =
  | { ok: true; emblems: Record<RankId, Emblem> }
  | { ok: false; error: "not-found" | "not-a-folder" | "not-readable" };

/** "Diamond-2" and "diamond 2" are the same name as "diamond_2". */
function normalize(name: string): string {
  return name.toLowerCase().replace(/[-\s]+/g, "_");
}

/** Standard name first, then short name ("d2"). */
function candidates(id: RankId): string[] {
  return [id, shortName(id).toLowerCase()].flatMap((name) =>
    Object.keys(FORMATS).map((extension) => name + extension),
  );
}

/** The image as a data URI, or null when it cannot be used. */
export async function readImage(path: string): Promise<string | null> {
  const format = FORMATS[extname(path).toLowerCase()];
  try {
    const info = await stat(path);
    if (format && info.isFile() && info.size <= MAX_BYTES) {
      const bytes = await readFile(path);
      if (format.matches(bytes)) return `data:${format.mime};base64,${bytes.toString("base64")}`;
    }
  } catch {
    // Reported below, like any other file that cannot be used.
  }
  return null;
}

async function readEmblem(directory: string, file: string): Promise<Emblem> {
  const dataUri = await readImage(join(directory, file));
  return dataUri ? { status: "found", file, dataUri } : { status: "unreadable", file };
}

/** Reads the 23 emblems of a folder once. Read-only, subfolders are ignored. */
export async function openEmblemFolder(directory: string): Promise<EmblemFolder> {
  let files: string[];
  try {
    files = await readdir(directory);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return { ok: false, error: "not-found" };
    return { ok: false, error: code === "ENOTDIR" ? "not-a-folder" : "not-readable" };
  }
  const byName = new Map(files.map((file) => [normalize(file), file]));
  const entries = RANK_IDS.map(async (id): Promise<[RankId, Emblem]> => {
    const file = candidates(id).flatMap((name) => byName.get(name) ?? [])[0];
    return [id, file ? await readEmblem(directory, file) : { status: "missing" }];
  });
  return { ok: true, emblems: Object.fromEntries(await Promise.all(entries)) as Record<RankId, Emblem> };
}
