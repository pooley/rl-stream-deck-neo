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

function svg(width: number, height: number, content: string): string {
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

export function linkLostDot(): string {
  return svg(4, 4, `<circle cx="2" cy="2" r="2" fill="#ff9a2e"/>`);
}
