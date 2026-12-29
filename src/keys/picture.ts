import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { elapsed, type Progress } from "../button/progress.ts";
import { openPicture } from "../intro/picture.ts";
import { shrinkBackground } from "./shrink.ts";

const MAX_SIZE = 1_000_000;
const PHOTO_TYPES: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg" };

/** An image file chosen in the settings of a key, ready to be sent to the app. */
export interface Picture {
  image: string;
  /** The same image as SVG, to draw over it. */
  svg: string;
}

/** An SVG, PNG or JPEG file, or null when there is no path or the file cannot be used. */
export async function readPicture(path: string | undefined): Promise<Picture | null> {
  if (!path) return null;
  try {
    const content = await readFile(path);
    if (content.length > MAX_SIZE) return null;
    const type = PHOTO_TYPES[extname(path).toLowerCase()];
    if (type) {
      const image = `data:${type};base64,${content.toString("base64")}`;
      return {
        image,
        svg: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="144" height="144" viewBox="0 0 144 144"><image width="144" height="144" xlink:href="${image}"/></svg>`,
      };
    }
    const svg = content.toString("utf8").trim();
    return viewBox(svg) && svg.endsWith("</svg>") ? { image: toDataUri(svg), svg } : null;
  } catch {
    return null;
  }
}

/** The images of a folder, to play in a loop, or the only one of a file. Empty when there is nothing to show. */
export async function readFrames(path: string | undefined): Promise<string[]> {
  const picture = await readPicture(path);
  if (picture || !path) return picture ? [picture.image] : [];
  const folder = await openPicture(path);
  return folder.ok ? folder.frames : [];
}

function toDataUri(svg: string): string {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function viewBox(svg: string): number[] | null {
  const box = /<svg[^>]*\sviewBox="([^"]+)"/.exec(svg)?.[1]?.trim().split(/[\s,]+/).map(Number);
  return box?.length === 4 && box.every(Number.isFinite) && box[2]! > 0 && box[3]! > 0 ? box : null;
}

/** A flat SVG icon loses its background as the time goes. Over any other image, a dark bar at the bottom fills up. */
export function withProgress({ svg, image }: Picture, progress: Progress, now: number): string {
  const shrunk = shrinkBackground(svg, 1 - elapsed(progress, now));
  if (shrunk) return toDataUri(shrunk);
  const box = viewBox(svg);
  if (!box) return image;
  const [left, top, width, height] = box as [number, number, number, number];
  const rect = (length: number, opacity: number): string =>
    `<rect x="${left + width / 8}" y="${top + height * 0.906}" width="${((width * 3 * length) / 4).toFixed(2)}" height="${height / 24}" rx="${height / 48}" fill="#0b0b0f" fill-opacity="${opacity}"/>`;
  return toDataUri(svg.slice(0, -"</svg>".length) + rect(1, 0.25) + rect(elapsed(progress, now), 1) + "</svg>");
}
