import { readdir } from "node:fs/promises";
import { extname, join } from "node:path";

const EXTENSIONS = new Set([".wav", ".mp3", ".ogg", ".flac", ".m4a", ".aac", ".opus"]);

/** Full paths of the sounds of a folder. Read at each press: a sound added to the folder is available at once. */
export async function listSounds(folder: string): Promise<string[]> {
  const entries = await readdir(folder, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && EXTENSIONS.has(extname(entry.name).toLowerCase()))
    .map((entry) => join(folder, entry.name))
    .sort();
}

/** A random sound, never the previous one again unless it is the only one. */
export function draw(sounds: string[], previous?: string, random = Math.random): string | undefined {
  const others = sounds.filter((sound) => sound !== previous);
  const choices = others.length ? others : sounds;
  return choices[Math.floor(random() * choices.length)];
}
