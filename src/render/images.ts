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

export function linkLostDot(): string {
  return svg(4, 4, `<circle cx="2" cy="2" r="2" fill="#ff9a2e"/>`);
}
