/** What a key shows for a moment when a press failed. Knows nothing about the Stream Deck SDK. */
import { readFileSync } from "node:fs";

/** Stream Deck starts the plugin in its own folder. */
const FOLDER = "imgs/problems";

/** Those a server can ask for. They also come without their name, to write another one. */
export const ICONS = ["obs-closed", "no-source", "server-off", "not-live", "password", "no-sound", "error"] as const;

/** Every drawing comes in English and in French. */
export const DRAWINGS = [
  ...ICONS,
  "no-folder",
  "bad-folder",
  "obs-address",
  "not-in-scene",
  "not-a-media",
  "refused",
  "address",
  "invalid-json",
  "bad-answer",
] as const;
export type Drawing = (typeof DRAWINGS)[number];

export interface Problem {
  icon: (typeof ICONS)[number];
  /** Replaces the name of the drawing. */
  text?: string;
}

export const REQUEST_DRAWINGS = {
  "bad-address": "address",
  "bad-body": "invalid-json",
  unreachable: "server-off",
  refused: "refused",
  "bad-answer": "bad-answer",
} as const satisfies Record<string, Drawing>;

/** What fits inside the outline. */
const MAX_LENGTH = 12;

/** Reads { icon, message } in the answer of a server that refuses: one of them is enough. */
export function parseProblem(answer: unknown): Problem | undefined {
  const { icon, message } = (answer ?? {}) as Record<string, unknown>;
  const known = ICONS.find((name) => name === icon);
  const text = typeof message === "string" ? message.trim().slice(0, MAX_LENGTH).toUpperCase() : "";
  if (!known && !text) return undefined;
  return { icon: known ?? "error", ...(text && { text }) };
}

const drawings = new Map<string, string>();

function drawing(path: string): string {
  let svg = drawings.get(path);
  if (!svg) drawings.set(path, (svg = readFileSync(`${FOLDER}/${path}.svg`, "utf8").trim()));
  return svg;
}

const RED = "#FF6166";
const TRACK = "#4A1A1D";
/** Visible width of the outline. Above 9, it would reach the longest names. */
const WIDTH = 8;
/** Of the key, estimated: Elgato does not give it. It only changes the inside of the corners, the key itself cuts the outside. */
const RADIUS = 14;

const beforeEnd = (svg: string, more: string): string => svg.slice(0, -"</svg>".length) + more + "</svg>";
const escape = (text: string): string => text.replace(/[\u0000-\u001f]/g, " ").replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`);

/** The drawing of a problem as SVG, in a box of 96 x 96, without its outline. */
export function problemPicture(problem: Drawing | Problem, language: "en" | "fr"): string {
  if (typeof problem === "string") return drawing(`${language}/${problem}`);
  const { icon, text } = problem;
  if (!text) return drawing(`${language}/${icon}`);
  return beforeEnd(
    drawing(`no-label/${icon}`),
    `<text x="48" y="76" font-family="Montserrat, Segoe UI, Arial, sans-serif" font-size="8.2" font-weight="bold" text-anchor="middle" fill="#E4E4EA">${escape(text)}</text>`,
  );
}

/** Edge of the key, clockwise from the middle of the top, as short segments: every SVG engine draws a part of it. */
const OUTLINE: readonly [number, number][] = (() => {
  const far = 96 - RADIUS;
  const points: [number, number][] = [[48, 0]];
  for (const [x, y, from] of [[far, RADIUS, -90], [far, far, 0], [RADIUS, far, 90], [RADIUS, RADIUS, 180]] as const) {
    for (let step = 0; step <= 6; step++) {
      const angle = ((from + step * 15) * Math.PI) / 180;
      points.push([x + RADIUS * Math.cos(angle), y + RADIUS * Math.sin(angle)]);
    }
  }
  return [...points, [48, 0]];
})();

function outline(left: number, color: string): string {
  const lengths = OUTLINE.slice(1).map(([x, y], i) => Math.hypot(x - OUTLINE[i]![0], y - OUTLINE[i]![1]));
  let gone = (1 - left) * lengths.reduce((sum, length) => sum + length, 0);
  let i = 0;
  while (i < lengths.length && gone >= lengths[i]!) gone -= lengths[i++]!;
  if (i === lengths.length) return "";
  const [a, b] = [OUTLINE[i]!, OUTLINE[i + 1]!];
  const part = gone / lengths[i]!;
  const start: [number, number] = [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part];
  const path = [start, ...OUTLINE.slice(i + 1)].map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L");
  // Centered on the edge: the outer half is out of the image.
  return `<path d="M${path}" fill="none" stroke="${color}" stroke-width="${2 * WIDTH}" stroke-linejoin="round"/>`;
}

/** @param left part of the time left, from 1 to 0 */
export const problemImage = (picture: string, left: number): string =>
  `data:image/svg+xml,${encodeURIComponent(beforeEnd(picture, outline(1, TRACK) + outline(left, RED)))}`;
