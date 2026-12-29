import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { readImage } from "../emblems/folder.ts";

/** 10 seconds of animation. */
const MAX_FRAMES = 100;

export type Picture = { ok: true; frames: string[] } | { ok: false; error: "not-found" | "unreadable" | "no-image" };

/** One image, or a folder of images played in the order of their names ("2.png" before "10.png"). */
export async function openPicture(path: string): Promise<Picture> {
  try {
    if (!(await stat(path)).isDirectory()) {
      const image = await readImage(path);
      return image ? { ok: true, frames: [image] } : { ok: false, error: "unreadable" };
    }
    const files = (await readdir(path)).sort(new Intl.Collator("en", { numeric: true }).compare);
    const frames: string[] = [];
    for (const file of files) {
      const image = await readImage(join(path, file));
      if (image) frames.push(image);
      if (frames.length === MAX_FRAMES) break;
    }
    return frames.length > 0 ? { ok: true, frames } : { ok: false, error: "no-image" };
  } catch (error) {
    return { ok: false, error: (error as NodeJS.ErrnoException).code === "ENOENT" ? "not-found" : "unreadable" };
  }
}
