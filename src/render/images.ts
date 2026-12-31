import type { Tier } from "../protocol/ranks.ts";

export const GAIN = "#2ee64a";
export const LOSS = "#ff4a4a";
export const NEUTRAL = "#8a8a96";

export const TIER_COLORS: Record<Tier, string> = {
  unranked: "#8a8a8a",
  bronze: "#b66e2e",
  silver: "#bfc3c7",
  gold: "#e8c94d",
  platinum: "#69c5e8",
  diamond: "#1d7bff",
  champion: "#a46af2",
  grand_champion: "#e91e4d",
  supersonic_legend: "#f5f5f5",
};

const GRAPH = { width: 105, height: 30, top: 3, bottom: 26, fade: 28 };

export function svg(width: number, height: number, content: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${content}</svg>`;
}

/** Progress graph, or null when there are not enough points to draw a line. */
export function graph(history: readonly number[], color: string): string | null {
  if (history.length < 2) return null;
  const { width, height, top, bottom, fade } = GRAPH;
  const low = Math.min(...history);
  const range = Math.max(...history) - low;
  const line = history
    .map((mmr, i) => {
      const x = (i * width) / (history.length - 1);
      const y = range === 0 ? (top + bottom) / 2 : bottom - ((mmr - low) * (bottom - top)) / range;
      return `${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join("L");
  // The fade is a black gradient laid over the graph: simpler to support than an SVG mask.
  return svg(
    width,
    height,
    `<defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="${color}" stop-opacity="0.5"/><stop offset="1" stop-color="${color}" stop-opacity="0.05"/></linearGradient>` +
      `<linearGradient id="fade" x1="0" y1="0" x2="1" y2="0">` +
      `<stop offset="0" stop-color="#000000" stop-opacity="1"/><stop offset="1" stop-color="#000000" stop-opacity="0"/></linearGradient></defs>` +
      `<path d="M${line}L${width} ${height}L0 ${height}Z" fill="url(#fill)"/>` +
      `<path d="M${line}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linejoin="round"/>` +
      `<rect x="0" y="0" width="${fade}" height="${height}" fill="url(#fade)"/>`,
  );
}

/** Arrow of the last change: above the number for a gain, below it for a loss. */
export function arrow(direction: "up" | "down"): string {
  const path = direction === "up" ? "M1 6h10L6 0z" : "M1 14h10l-5 6z";
  return svg(12, 20, `<path d="${path}" fill="${direction === "up" ? GAIN : LOSS}"/>`);
}

export function divisionDots(division: number): string {
  const dots = [1, 2, 3, 4].map(
    (n) => `<circle cx="${n * 5 - 2.5}" cy="2.5" r="1.5" fill="${n <= division ? "#ffffff" : "#555555"}"/>`,
  );
  return svg(20, 5, dots.join(""));
}

/** Halo behind the emblem. A gradient, because SVG blur filters may not be supported. */
export function glow(color: string): string {
  return svg(
    36,
    34,
    `<defs><radialGradient id="glow" gradientUnits="userSpaceOnUse" cx="18" cy="17" r="17">` +
      `<stop offset="0" stop-color="${color}" stop-opacity="0.35"/><stop offset="0.4" stop-color="${color}" stop-opacity="0.24"/>` +
      `<stop offset="0.7" stop-color="${color}" stop-opacity="0.08"/>` +
      `<stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient></defs>` +
      `<circle cx="18" cy="17" r="17" fill="url(#glow)"/>`,
  );
}

/** Shown when the emblem folder has no usable file for the rank. */
export function fallbackEmblem(color: string): string {
  return svg(
    28,
    28,
    `<path d="M14 2l11 6v12l-11 6-11-6V8z" fill="${color}" fill-opacity="0.2" stroke="${color}" stroke-width="2"/>` +
      `<path d="M14 8l5 6-5 6-5-6z" fill="#ffffff"/>`,
  );
}

/** Luminance of the activity background, from 0 (black) to 1 (white). */
const BACKGROUND_LUMINANCE = 0.008;

/** Opacity that makes any color equally dark over black: a yellow needs less than a blue. */
export function backgroundOpacity(color: string): number {
  const [red, green, blue] = [1, 3, 5].map((i) => (parseInt(color.slice(i, i + 2), 16) / 255) ** 2.2) as [number, number, number];
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return Math.min(0.25, (BACKGROUND_LUMINANCE / Math.max(luminance, 0.001)) ** (1 / 2.2));
}

/** Time left, from 1 down to 0: fills the whole background, dark enough to read the texts over it. */
export function activityBar(left: number, color: string): string {
  const width = 232 * left;
  return svg(
    232,
    50,
    `<rect width="${width.toFixed(1)}" height="50" fill="${color}" fill-opacity="${backgroundOpacity(color).toFixed(3)}"/>` +
      `<rect x="${Math.max(0, width - 1).toFixed(1)}" width="1" height="50" fill="${color}" fill-opacity="0.6"/>`,
  );
}

/** Five bars that move like a voice. Each one has its own rhythm, so they never move together. */
export function voiceIcon(frame: number, color: string): string {
  const bars = [6, 10, 16, 10, 6].map((full, i) => {
    const height = full * (0.75 + 0.25 * Math.sin(frame * (1.3 + 0.35 * ((i * 2) % 5)) + i * 2));
    return `<rect x="${1 + i * 4}" y="${(10 - height / 2).toFixed(1)}" width="2" height="${height.toFixed(1)}" fill="${color}"/>`;
  });
  return svg(20, 20, bars.join(""));
}

/** "ACTIVE" badge, drawn with paths because the text would be too small for the fonts of the app. */
export function activeBadge(frame: number): string {
  const letters = ["M0 5L2 0L4 5M.8 3.4H3.200", "M4 .8Q3.400 0 2.200 0Q0 0 0 2.500T2.200 5Q3.400 5 4 4.200", "M0 0H4M2 0V5", "M2 0V5", "M0 0L2 5L4 0", "M4 0H.4V5H4M.4 2.500H3.400"];
  const paths = letters.map((path, i) => `<path transform="translate(${9 + i * 4} 3) scale(0.75)" d="${path}"/>`);
  const dot = frame % 8 < 4 ? 1 : 0.4;
  return svg(
    36,
    10,
    `<rect width="36" height="10" rx="5" fill="#00ff11" fill-opacity="0.2"/><circle cx="5" cy="5" r="1.5" fill="#00ff11" fill-opacity="${dot}"/>` +
      `<g fill="none" stroke="#00ff11" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">${paths.join("")}</g>`,
  );
}

/** Why the values are old: the provider does not answer any more, or it says so itself. */
export type OldSign = "unplugged" | "clock";

/** One color for the notch and the frame, with a dark icon cut to the height of the text. */
export const OLD_SIGNS: Record<OldSign, { width: number; height: number; color: string; path: string }> = {
  unplugged: {
    width: 11.62,
    height: 10.35,
    color: "#ff7a7e",
    path: "M8.82 2.93L8.65 2.65L8.45 2.39L8.23 2.15L7.99 1.93L7.73 1.73L7.45 1.57L7.16 1.43L6.85 1.32L6.53 1.24L6.21 1.19L5.89 1.17L5.56 1.19L5.24 1.24L4.92 1.32L4.62 1.43L4.49 1.49L5.39 2.39L5.46 2.37L5.67 2.34L5.89 2.33L6.1 2.34L6.31 2.37L6.52 2.42L6.72 2.49L6.91 2.58L7.09 2.69L7.26 2.82L7.42 2.96L7.56 3.12L7.69 3.29L7.8 3.47L7.89 3.67L7.96 3.87L8.01 4.07L8.05 4.28L8.05 4.4L8.06 4.51L8.08 4.62L8.12 4.73L8.16 4.84L8.21 4.94L8.28 5.03L8.35 5.12L8.43 5.2L8.52 5.27L8.61 5.33L8.71 5.38L8.81 5.43L8.92 5.46L9.03 5.48L9.14 5.49L9.16 5.49L9.33 5.5L9.45 5.52L9.57 5.55L9.69 5.59L9.8 5.65L9.91 5.71L10.01 5.78L10.1 5.87L10.18 5.96L10.26 6.06L10.32 6.16L10.38 6.28L10.42 6.39L10.45 6.51L10.47 6.64L10.47 6.76L10.47 6.88L10.45 7.01L10.42 7.13L10.38 7.24L10.33 7.33L11.17 8.16L11.22 8.1L11.34 7.9L11.44 7.68L11.52 7.46L11.58 7.23L11.61 7L11.62 6.76L11.61 6.52L11.58 6.29L11.52 6.06L11.44 5.84L11.34 5.62L11.22 5.42L11.07 5.23L10.92 5.05L10.74 4.89L10.55 4.75L10.35 4.63L10.13 4.53L9.91 4.45L9.68 4.39L9.44 4.36L9.21 4.34L9.2 4.35L9.19 4.17L9.14 3.85L9.06 3.53L8.95 3.22ZM10.09 10.25L10.14 10.28L10.19 10.31L10.24 10.33L10.3 10.34L10.35 10.35L10.41 10.35L10.47 10.35L10.52 10.34L10.58 10.33L10.63 10.31L10.68 10.28L10.73 10.25L10.78 10.22L10.82 10.18L10.86 10.14L10.89 10.09L10.92 10.05L10.94 10L10.96 9.94L10.98 9.89L10.98 9.83L10.99 9.77L10.98 9.72L10.98 9.66L10.96 9.61L10.94 9.55L10.92 9.5L10.89 9.46L10.86 9.41L10.82 9.37L1.62 0.17L1.58 0.13L1.53 0.1L1.48 0.07L1.43 0.04L1.38 0.02L1.32 0.01L1.27 0L1.21 0L1.15 0L1.1 0.01L1.04 0.02L0.99 0.04L0.94 0.07L0.89 0.1L0.85 0.13L0.8 0.17L0.77 0.21L0.73 0.26L0.7 0.3L0.68 0.35L0.66 0.41L0.65 0.46L0.64 0.52L0.64 0.57L0.64 0.63L0.65 0.69L0.66 0.74L0.68 0.8L0.7 0.85L0.73 0.89L0.77 0.94L0.8 0.98L2.89 3.07L2.82 3.22L2.71 3.53L2.63 3.85L2.58 4.17L2.58 4.2L2.49 4.19L2.25 4.21L2 4.24L1.77 4.3L1.54 4.38L1.32 4.49L1.11 4.61L0.91 4.76L0.73 4.92L0.57 5.1L0.42 5.3L0.29 5.51L0.19 5.73L0.11 5.96L0.05 6.2L0.01 6.44L0 6.68L0.01 6.93L0.05 7.17L0.11 7.41L0.19 7.64L0.29 7.86L0.42 8.07L0.57 8.26L0.73 8.45L0.91 8.61L1.11 8.76L1.32 8.88L1.54 8.99L1.77 9.07L2 9.13L2.25 9.16L2.49 9.18L9 9.18L10 10.18L10.05 10.22ZM2.52 8.03L2.36 8.02L2.23 8L2.1 7.97L1.98 7.92L1.86 7.87L1.75 7.8L1.64 7.72L1.54 7.63L1.46 7.53L1.38 7.43L1.31 7.32L1.25 7.2L1.21 7.07L1.18 6.95L1.16 6.82L1.15 6.68L1.16 6.55L1.18 6.42L1.21 6.3L1.25 6.17L1.31 6.05L1.38 5.94L1.46 5.83L1.54 5.74L1.64 5.65L1.75 5.57L1.86 5.5L1.98 5.45L2.1 5.4L2.23 5.37L2.36 5.35L2.49 5.35L2.52 5.35L2.64 5.35L2.75 5.34L2.86 5.31L2.97 5.28L3.07 5.24L3.17 5.18L3.27 5.12L3.35 5.05L3.43 4.97L3.5 4.88L3.57 4.79L3.62 4.69L3.66 4.59L3.7 4.48L3.72 4.37L3.72 4.31L3.76 4.07L3.79 3.96L7.85 8.03Z",
  },
  clock: {
    width: 8,
    height: 8,
    color: "#ffb052",
    path: "M3.52 4.05L3.53 4.09L3.54 4.14L3.55 4.18L3.57 4.22L3.59 4.26L3.62 4.3L3.65 4.33L3.69 4.37L3.72 4.39L5.08 5.35L5.12 5.38L5.16 5.4L5.21 5.42L5.25 5.43L5.3 5.44L5.35 5.44L5.4 5.44L5.44 5.44L5.49 5.43L5.53 5.41L5.58 5.39L5.62 5.37L5.66 5.34L5.69 5.31L5.73 5.28L5.75 5.24L5.78 5.2L5.8 5.16L5.82 5.11L5.83 5.07L5.84 5.02L5.84 4.97L5.84 4.92L5.84 4.88L5.83 4.83L5.81 4.79L5.79 4.74L5.77 4.7L5.74 4.66L5.71 4.63L5.68 4.59L5.64 4.57L4.48 3.75L4.48 2.08L4.48 2.03L4.47 1.99L4.46 1.94L4.45 1.9L4.43 1.85L4.4 1.81L4.37 1.77L4.34 1.74L4.31 1.71L4.27 1.68L4.23 1.65L4.18 1.63L4.14 1.62L4.09 1.61L4.05 1.6L4 1.6L3.95 1.6L3.91 1.61L3.86 1.62L3.82 1.63L3.77 1.65L3.73 1.68L3.69 1.71L3.66 1.74L3.63 1.77L3.6 1.81L3.57 1.85L3.55 1.9L3.54 1.94L3.53 1.99L3.52 2.03L3.52 2.08L3.52 4ZM7.92 3.22L7.83 2.84L7.7 2.47L7.53 2.11L7.33 1.78L7.09 1.46L6.83 1.17L6.54 0.91L6.22 0.67L5.89 0.47L5.53 0.3L5.16 0.17L4.78 0.08L4.39 0.02L4 0L3.61 0.02L3.22 0.08L2.84 0.17L2.47 0.3L2.11 0.47L1.78 0.67L1.46 0.91L1.17 1.17L0.91 1.46L0.67 1.78L0.47 2.11L0.3 2.47L0.17 2.84L0.08 3.22L0.02 3.61L0 4L0.02 4.39L0.08 4.78L0.17 5.16L0.3 5.53L0.47 5.89L0.67 6.22L0.91 6.54L1.17 6.83L1.46 7.09L1.78 7.33L2.11 7.53L2.47 7.7L2.84 7.83L3.22 7.92L3.61 7.98L4 8L4.39 7.98L4.78 7.92L5.16 7.83L5.53 7.7L5.89 7.53L6.22 7.33L6.54 7.09L6.83 6.83L7.09 6.54L7.33 6.22L7.53 5.89L7.7 5.53L7.83 5.16L7.92 4.78L7.98 4.39L8 4L7.98 3.61ZM6.8 4.56L6.73 4.83L6.63 5.09L6.51 5.34L6.37 5.58L6.2 5.81L6.02 6.02L5.81 6.2L5.58 6.37L5.34 6.51L5.09 6.63L4.83 6.73L4.56 6.8L4.28 6.84L4 6.85L3.72 6.84L3.44 6.8L3.17 6.73L2.91 6.63L2.66 6.51L2.42 6.37L2.19 6.2L1.98 6.02L1.8 5.81L1.63 5.58L1.49 5.34L1.37 5.09L1.27 4.83L1.2 4.56L1.16 4.28L1.15 4L1.16 3.72L1.2 3.44L1.27 3.17L1.37 2.91L1.49 2.66L1.63 2.42L1.8 2.19L1.98 1.98L2.19 1.8L2.42 1.63L2.66 1.49L2.91 1.37L3.17 1.27L3.44 1.2L3.72 1.16L4 1.15L4.28 1.16L4.56 1.2L4.83 1.27L5.09 1.37L5.34 1.49L5.58 1.63L5.81 1.8L6.02 1.98L6.2 2.19L6.37 2.42L6.51 2.66L6.63 2.91L6.73 3.17L6.8 3.44L6.84 3.72L6.85 4L6.84 4.28Z",
  },
};
