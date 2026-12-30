import type { Alert, AlertType } from "../protocol/snapshot.ts";
import type { Language } from "./feedback.ts";
import { backgroundOpacity, svg } from "./images.ts";
import { canWrite, measure, write } from "./text.ts";

/** Between two drawings of an alert, in milliseconds. */
export const ALERT_FRAME = 100;

const COLORS: Record<AlertType, { main: string; dark: string }> = {
  follow: { main: "#3399ff", dark: "#001224" },
  sub: { main: "#ffd333", dark: "#241c00" },
  gift: { main: "#ffd333", dark: "#241c00" },
  tip: { main: "#81ff33", dark: "#0e2400" },
  cheer: { main: "#ff33ee", dark: "#240021" },
  raid: { main: "#ff3333", dark: "#240000" },
};

const TEXTS = {
  en: { follow: "NEW FOLLOW", sub: "NEW SUB", resub: "RESUB", gift: "GIFTED SUB", gifts: "GIFTED SUBS", tip: "TIP", cheer: "CHEER", raid: "RAID INCOMING", month: "months", subs: "subs", bits: "bits", viewers: "viewers" },
  fr: { follow: "NEW FOLLOW", sub: "NEW SUB", resub: "RESUB", gift: "SUB OFFERT", gifts: "SUBS OFFERTS", tip: "TIP", cheer: "CHEER", raid: "RAID INCOMING", month: "mois", subs: "subs", bits: "bits", viewers: "viewers" },
};

/** A flat drawing of 22 px in one path. Its holes are real ones: the background shows through. */
const pieces = (path: string): string => `<path transform="translate(1 1) scale(0.917)" fill-rule="evenodd" d="${path}"/>`;

/** 24 x 24, drawn with the color of the alert. */
const ICONS: Record<AlertType, (color: string) => string> = {
  follow: () => `<path d="M12 21C5 15.5 2 12 2 8a5.3 5.3 0 0 1 10-2.5A5.3 5.3 0 0 1 22 8c0 4-3 7.5-10 13z"/>`,
  sub: () => `<path d="M12 1.5l3.2 6.8 7.3.9-5.4 5.1 1.4 7.4L12 18l-6.5 3.7 1.4-7.4L1.5 9.2l7.3-.9z"/>`,
  gift: (color) =>
    `<path d="M2 7h9v5H2zM13 7h9v5h-9zM3.5 14H11v8H3.5zM13 14h7.5v8H13z"/>` +
    `<path d="M12 6.5C9 6.5 6.5 5.5 6.5 3.8S10.5 1 12 6.5zM12 6.5c3 0 5.5-1 5.5-2.7S13.5 1 12 6.5z" fill="none" stroke="${color}" stroke-width="1.8"/>`,
  tip: () => pieces("M23.18 11.27L23.1 10.54L22.98 9.81L22.82 9.1L22.61 8.4L22.35 7.71L22.04 7.05L21.7 6.4L21.31 5.78L20.89 5.18L20.42 4.62L19.92 4.08L19.38 3.58L18.82 3.11L18.22 2.69L17.6 2.3L16.95 1.96L16.29 1.65L15.6 1.39L14.9 1.18L14.19 1.02L13.46 0.9L12.73 0.82L12 0.8L11.27 0.82L10.54 0.9L9.81 1.02L9.1 1.18L8.4 1.39L7.71 1.65L7.05 1.96L6.4 2.3L5.78 2.69L5.18 3.11L4.62 3.58L4.08 4.08L3.58 4.62L3.11 5.18L2.69 5.78L2.3 6.4L1.96 7.05L1.65 7.71L1.39 8.4L1.18 9.1L1.02 9.81L0.9 10.54L0.82 11.27L0.8 12L0.82 12.73L0.9 13.46L1.02 14.19L1.18 14.9L1.39 15.6L1.65 16.29L1.96 16.95L2.3 17.6L2.69 18.22L3.11 18.82L3.58 19.38L4.08 19.92L4.62 20.42L5.18 20.89L5.78 21.31L6.4 21.7L7.05 22.04L7.71 22.35L8.4 22.61L9.1 22.82L9.81 22.98L10.54 23.1L11.27 23.18L12 23.2L12.73 23.18L13.46 23.1L14.19 22.98L14.9 22.82L15.6 22.61L16.29 22.35L16.95 22.04L17.6 21.7L18.22 21.31L18.82 20.89L19.38 20.42L19.92 19.92L20.42 19.38L20.89 18.82L21.31 18.22L21.7 17.6L22.04 16.95L22.35 16.29L22.61 15.6L22.82 14.9L22.98 14.19L23.1 13.46L23.18 12.73L23.2 12ZM13.05 5.51L13.08 5.51L13.41 5.6L13.51 5.63L13.83 5.74L13.92 5.78L14.23 5.92L14.32 5.96L14.61 6.13L14.7 6.19L14.97 6.38L15.05 6.45L15.29 6.66L15.38 6.74L15.59 6.97L15.66 7.06L15.85 7.31L14.07 8.61L13.93 8.41L13.8 8.27L13.64 8.13L13.47 8.01L13.27 7.9L13.06 7.8L12.83 7.72L12.59 7.66L12.34 7.62L12.09 7.6L11.83 7.61L11.58 7.63L11.33 7.68L11.09 7.75L10.87 7.83L10.66 7.93L10.47 8.05L10.3 8.18L10.16 8.32L10.04 8.46L9.94 8.61L9.86 8.76L9.8 8.9L9.77 9.05L9.75 9.2L9.76 9.35L9.78 9.5L9.82 9.64L9.88 9.79L9.97 9.94L10.07 10.09L10.2 10.23L10.36 10.37L10.53 10.49L10.73 10.6L10.94 10.7L11.17 10.78L11.41 10.84L11.66 10.88L11.93 10.9L12.02 10.9L12.05 10.9L12.4 10.92L12.49 10.92L12.84 10.97L12.93 10.99L13.27 11.06L13.37 11.09L13.69 11.19L13.79 11.22L14.1 11.35L14.19 11.4L14.49 11.55L14.58 11.61L14.85 11.79L14.94 11.86L15.19 12.06L15.27 12.14L15.49 12.36L15.57 12.45L15.76 12.69L15.84 12.79L15.99 13.05L16.06 13.17L16.18 13.43L16.23 13.56L16.32 13.84L16.36 13.97L16.41 14.25L16.43 14.39L16.45 14.68L16.45 14.82L16.43 15.11L16.41 15.25L16.36 15.53L16.32 15.66L16.23 15.94L16.18 16.07L16.06 16.33L15.99 16.45L15.84 16.71L15.76 16.81L15.57 17.05L15.49 17.14L15.27 17.36L15.19 17.44L14.94 17.64L14.85 17.71L14.58 17.89L14.49 17.95L14.19 18.1L14.1 18.15L13.79 18.28L13.69 18.31L13.37 18.41L13.27 18.44L13.05 18.49L13.05 20.3L10.95 20.3L10.95 18.49L10.73 18.44L10.63 18.41L10.31 18.31L10.21 18.28L9.9 18.15L9.81 18.1L9.51 17.95L9.42 17.89L9.15 17.71L9.06 17.64L8.81 17.44L8.73 17.36L8.51 17.14L8.43 17.05L8.24 16.81L9.96 15.44L10.12 15.64L10.25 15.78L10.41 15.91L10.6 16.03L10.8 16.14L11.02 16.23L11.25 16.3L11.49 16.36L11.74 16.39L12 16.4L12.26 16.39L12.51 16.36L12.75 16.3L12.98 16.23L13.2 16.14L13.4 16.03L13.59 15.91L13.75 15.78L13.88 15.64L14 15.49L14.09 15.34L14.16 15.19L14.21 15.05L14.24 14.9L14.25 14.75L14.24 14.6L14.21 14.45L14.16 14.31L14.09 14.16L14 14.01L13.88 13.86L13.75 13.72L13.59 13.59L13.4 13.47L13.2 13.36L12.98 13.27L12.75 13.2L12.51 13.14L12.26 13.11L11.97 13.1L11.87 13.1L11.8 13.1L11.45 13.07L11.36 13.06L11.02 13L10.92 12.99L10.59 12.9L10.49 12.87L10.17 12.76L10.08 12.72L9.77 12.58L9.68 12.54L9.39 12.37L9.3 12.31L9.03 12.12L8.95 12.05L8.71 11.84L8.62 11.76L8.41 11.53L8.34 11.44L8.15 11.19L8.09 11.08L7.94 10.82L7.88 10.71L7.77 10.43L7.72 10.31L7.64 10.03L7.61 9.89L7.57 9.6L7.56 9.47L7.55 9.18L7.56 9.04L7.59 8.75L7.61 8.61L7.68 8.33L7.72 8.2L7.82 7.93L7.87 7.8L8.01 7.54L8.08 7.43L8.25 7.18L8.32 7.08L8.52 6.84L8.6 6.76L8.83 6.54L8.92 6.47L9.18 6.27L9.27 6.21L9.55 6.03L9.64 5.98L9.94 5.84L10.03 5.79L10.35 5.67L10.45 5.64L10.78 5.55L10.87 5.53L10.95 5.51L10.95 3.7L13.05 3.7Z"),
  cheer: () => pieces("M6 2.5L1.55 8.75L7.36 8.75L10.56 2.5ZM18 2.5L13.44 2.5L16.64 8.75L22.45 8.75ZM22.27 10.85L16.8 10.85L14.22 19.98ZM9.78 19.98L7.2 10.85L1.73 10.85ZM9.72 8.75L14.28 8.75L12 4.3ZM14.61 10.85L9.39 10.85L12 20.13Z"),
  raid: () => pieces("M9.79 9.79L9.98 9.72L10.18 9.65L10.39 9.6L10.61 9.54L10.83 9.5L11.06 9.46L11.29 9.44L11.53 9.42L11.76 9.4L12 9.4L12.24 9.4L12.47 9.42L12.71 9.44L12.94 9.46L13.17 9.5L13.39 9.54L13.61 9.6L13.82 9.65L14.02 9.72L14.21 9.79L14.4 9.87L14.57 9.96L14.73 10.05L14.87 10.13L14.84 9.49L14.78 8.74L14.71 8.01L14.61 7.3L14.49 6.62L14.35 5.96L14.2 5.35L14.03 4.76L13.84 4.23L13.65 3.74L13.44 3.3L13.22 2.92L13.01 2.59L12.8 2.33L12.6 2.13L12.41 1.99L12.25 1.91L12.12 1.87L12 1.85L11.88 1.87L11.75 1.91L11.59 1.99L11.4 2.13L11.2 2.33L10.99 2.59L10.78 2.92L10.56 3.3L10.35 3.74L10.16 4.23L9.97 4.76L9.8 5.35L9.65 5.96L9.51 6.62L9.39 7.3L9.29 8.01L9.22 8.74L9.16 9.49L9.13 10.13L9.27 10.05L9.43 9.96L9.6 9.87ZM22.35 7.17L22.04 6.58L21.7 6L21.31 5.44L20.89 4.91L20.42 4.41L19.92 3.93L19.38 3.48L18.82 3.07L18.22 2.69L17.6 2.34L16.95 2.03L16.29 1.76L15.6 1.53L14.9 1.34L14.19 1.19L14.04 1.17L14.09 1.23L14.36 1.55L14.4 1.62L14.66 2L14.69 2.06L14.94 2.5L14.96 2.55L15.19 3.03L15.21 3.08L15.43 3.61L15.44 3.65L15.64 4.23L15.65 4.27L15.84 4.88L15.85 4.92L16.01 5.57L16.02 5.6L16.16 6.29L16.16 6.32L16.29 7.03L16.29 7.06L16.39 7.79L16.4 7.82L16.48 8.58L16.48 8.6L16.54 9.37L16.54 9.4L16.57 10.15L16.58 10.14L16.73 10.05L16.9 9.96L17.07 9.87L17.25 9.79L17.45 9.72L17.65 9.65L17.86 9.6L18.08 9.54L18.3 9.5L18.53 9.46L18.76 9.44L18.99 9.42L19.23 9.4L19.47 9.4L19.7 9.4L19.94 9.42L20.18 9.44L20.41 9.46L20.63 9.5L20.86 9.54L21.07 9.6L21.28 9.65L21.49 9.72L21.68 9.79L21.86 9.87L22.04 9.96L22.2 10.05L22.35 10.14L22.49 10.24L22.61 10.35L22.73 10.46L22.82 10.57L22.91 10.69L22.98 10.81L23.03 10.93L23.05 11L23.2 11L23.18 10.35L23.1 9.69L22.98 9.05L22.82 8.41L22.61 7.79ZM7.71 1.76L7.05 2.03L6.4 2.34L5.78 2.69L5.18 3.07L4.62 3.48L4.08 3.93L3.58 4.41L3.11 4.91L2.69 5.44L2.3 6L1.96 6.58L1.65 7.17L1.39 7.79L1.18 8.41L1.02 9.05L0.9 9.69L0.82 10.35L0.8 11L0.95 11L0.97 10.93L1.02 10.81L1.09 10.69L1.18 10.57L1.27 10.46L1.39 10.35L1.51 10.24L1.65 10.14L1.8 10.05L1.96 9.96L2.14 9.87L2.32 9.79L2.51 9.72L2.72 9.65L2.93 9.6L3.14 9.54L3.37 9.5L3.59 9.46L3.82 9.44L4.06 9.42L4.3 9.4L4.53 9.4L4.77 9.4L5.01 9.42L5.24 9.44L5.47 9.46L5.7 9.5L5.92 9.54L6.14 9.6L6.35 9.65L6.55 9.72L6.75 9.79L6.93 9.87L7.1 9.96L7.27 10.05L7.42 10.14L7.43 10.15L7.46 9.4L7.46 9.37L7.52 8.6L7.52 8.58L7.6 7.82L7.61 7.79L7.71 7.06L7.71 7.03L7.84 6.32L7.84 6.29L7.98 5.6L7.99 5.57L8.15 4.92L8.16 4.88L8.35 4.27L8.36 4.23L8.56 3.65L8.57 3.61L8.79 3.08L8.81 3.03L9.04 2.55L9.06 2.5L9.31 2.06L9.34 2L9.6 1.62L9.64 1.55L9.91 1.23L9.96 1.17L9.81 1.19L9.1 1.34L8.4 1.53ZM8.82 10.25L7.72 10.55L9.9 18.6L9.21 18.6L1.92 10.81L1.08 11.59L8.3 19.31L8.3 23.6L15.7 23.6L15.7 19.31L22.92 11.59L22.08 10.81L14.79 18.6L14.1 18.6L16.28 10.55L15.18 10.25L12.91 18.6L11.09 18.6Z"),
};

/** Capitals 6 px high, drawn because the fonts of the app have no letter spacing. Only those of TEXTS. */
const LETTERS: Record<string, [width: number, path: string]> = {
  A: [4, "M0 6V1.5L1.5 0H2.5L4 1.5V6M0 3.8H4"],
  B: [4, "M0 0H3L4 .8V2.2L3.2 3H0M3.2 3L4 3.8V5.2L3 6H0V0"],
  C: [4, "M4 0H1L0 1V5L1 6H4"],
  D: [4, "M0 0H3L4 1V5L3 6H0Z"],
  E: [4, "M4 0H0V6H4M0 3H3.5"],
  F: [4, "M4 0H0V6M0 3H3.5"],
  G: [4, "M4 0H1L0 1V5L1 6H4V3H2.2"],
  H: [4, "M0 0V6M4 0V6M0 3H4"],
  I: [0, "M0 0V6"],
  L: [3.5, "M0 0V6H3.5"],
  M: [5, "M0 6V0L2.5 3L5 0V6"],
  N: [4, "M0 6V0L4 6V0"],
  O: [4, "M1 0H3L4 1V5L3 6H1L0 5V1Z"],
  P: [4, "M0 6V0H3L4 1V2.6L3 3.6H0"],
  R: [4, "M0 6V0H3L4 1V2.6L3 3.6H0M2 3.6L4 6"],
  S: [4, "M4 0H1L0 1V2L1 3H3L4 4V5L3 6H0"],
  T: [4, "M0 0H4M2 0V6"],
  U: [4, "M0 0V5L1 6H3L4 5V0"],
  W: [5.5, "M0 0L1.3 6L2.75 1.5L4.2 6L5.5 0"],
};
const LETTER_GAP = 3.2;
const WORD_GAP = 4;

/** Left edge of the slanted shape, one value per frame. Its bottom is 10 px further left. */
export const OPENING = [-70, -10, 65, 140, 205, 246];
const SETTLING = [222, 196, 182, 178];
const CLOSING = [150, 90, 25, -40, -85];
export const SHAPE_WIDTH = 96;
export const SLANT = 10;
const BLOCK = SETTLING.at(-1)!;
const TEXT_LEFT = 44;
const ART_WIDTH = 60;

/** Middle of the texts in the block, from its left edge, and their greatest width. */
const VALUE = { center: 25, width: 48 };
/** Pure black, thin and spaced out: small dark letters look smudged on such vivid colors. */
const value = (text: string, x: number, y: number, size: number, spacing: number): string => {
  const style = { size, weight: 500, spacing } as const;
  const ratio = Math.min(1, VALUE.width / measure(text, style));
  // A smaller text stays at the same middle height.
  return write(text, x, y - (size * 0.7 * (1 - ratio)) / 2, { size: size * ratio, weight: 500, spacing: spacing * ratio, color: "#000000", anchor: "middle" });
};

export type AlertItem =
  | "alert-back" | "alert-front"
  | "alert-user-1" | "alert-user-2" | "alert-user-3" | "alert-user-up-1" | "alert-user-up-2" | "alert-recipient"
  | "alert-amount-1" | "alert-amount-2" | "alert-amount-3" | "alert-unit"
  | "alert-tip-1" | "alert-tip-2" | "alert-tip-3";

export interface AlertDrawing {
  items: Partial<Record<AlertItem, { value: string; color?: string }>>;
  /** False while the shape crosses the Infobar: what was there before still shows on its right. */
  covers: boolean;
}

/** Title, number and unit of an alert. */
function describe({ type, amount, currency }: Alert, language: Language): { title: string; amount: string | null; unit: string | null } {
  const text = TEXTS[language];
  const number = (digits: number): string =>
    // The narrow space of French numbers is missing in some fonts.
    amount!.toLocaleString(language, { minimumFractionDigits: digits, maximumFractionDigits: digits }).replace(/\s/g, "\u00a0");
  const count = (title: string, unit: string) =>
    ({ title, amount: amount === null ? null : number(0), unit: amount === null ? null : unit });
  switch (type) {
    case "follow": return { title: text.follow, amount: null, unit: null };
    case "sub": return count(amount === null ? text.sub : text.resub, text.month);
    case "gift": return count(amount !== null && amount > 1 ? text.gifts : text.gift, text.subs);
    case "cheer": return count(text.cheer, text.bits);
    case "raid": return count(text.raid, text.viewers);
    case "tip": {
      if (amount === null) return { title: text.tip, amount: null, unit: null };
      const value = number(Number.isInteger(amount) ? 0 : 2);
      const symbol = currency ?? "";
      return { title: text.tip, amount: (language === "fr" ? `${value}\u00a0${symbol}` : `${symbol}${value}`).trim(), unit: null };
    }
  }
}

export function shape(left: number, color: string): string {
  const right = left + SHAPE_WIDTH;
  return `<path d="M${left} 0H${right}L${right - SLANT} 50H${left - SLANT}Z" fill="${color}"/>`;
}

/** Stripes that move to the right and fade before the texts. */
function stripes(shift: number, color: string): string {
  const width = 36;
  let path = "";
  for (let x = shift % 7; x < width + 50; x += 7) {
    // A stripe goes from (x, 0) down to (x - 50, 50): only the part inside the width is drawn.
    const top = Math.max(0, x - width);
    const bottom = Math.min(50, x);
    if (bottom > top) path += `M${x - top} ${top}L${x - bottom} ${bottom}`;
  }
  return (
    `<defs><linearGradient id="fade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${width}" y2="0">` +
    `<stop offset="0" stop-color="#000000" stop-opacity="0.25"/><stop offset="1" stop-color="#000000" stop-opacity="1"/></linearGradient></defs>` +
    `<path d="${path}" fill="none" stroke="${color}" stroke-opacity="0.45" stroke-width="1.2"/><rect width="${width + 1}" height="50" fill="url(#fade)"/>`
  );
}

/** Letters of the title, without those that end after the limit. */
function title(text: string, y: number, limit: number, color: string): string {
  let x = TEXT_LEFT + 0.5;
  let letters = "";
  for (const character of text) {
    const letter = LETTERS[character];
    if (!letter) {
      x += WORD_GAP;
      continue;
    }
    const [width, path] = letter;
    if (x + width <= limit) letters += `<path transform="translate(${x.toFixed(1)} ${y})" d="${path}"/>`;
    x += width + LETTER_GAP;
  }
  return `<g fill="none" stroke="${color}" stroke-width="0.9" stroke-linejoin="round">${letters}</g>`;
}

/**
 * An alert at a given time. A slanted shape crosses from left to right and leaves the alert behind it,
 * then comes back to hold the number, if there is one. It leaves to the left at the end.
 */
export function drawAlert(alert: Alert, elapsed: number, language: Language): AlertDrawing {
  const { main, dark } = COLORS[alert.type];
  const { title: heading, amount, unit } = describe(alert, language);
  const duration = alert.seconds * 1000;
  const frame = Math.floor(elapsed / ALERT_FRAME);
  const closing = Math.floor((elapsed - duration) / ALERT_FRAME) + CLOSING.length;

  const crossing = closing >= 0 ? CLOSING[Math.min(closing, CLOSING.length - 1)]! : OPENING[frame];
  const covers = crossing === undefined;
  /** SVG clipping may not be supported: what would stick out on the right of the shape is left out instead. */
  const limit = covers ? Infinity : crossing + SHAPE_WIDTH - SLANT;
  const block = covers && amount !== null ? SETTLING[Math.min(frame - OPENING.length, SETTLING.length - 1)]! : null;

  const items: AlertDrawing["items"] = {};
  const up = alert.recipient !== null;

  // Under the texts: background with the time left, stripes, halo, icon and title.
  const middle = covers ? 242 : crossing + SHAPE_WIDTH / 2;
  const slanted = (right: number): string => `M0 0H${right.toFixed(1)}L${Math.max(0, right - SLANT).toFixed(1)} 50H0Z`;
  let back = "";
  if (middle > SLANT) {
    const width = (amount === null ? 232 : BLOCK - 8) * Math.max(0, 1 - elapsed / duration);
    const cut = !covers && width > middle - SLANT;
    back += `<path d="${slanted(middle)}" fill="#000000"/>`;
    if (limit >= ART_WIDTH) back += stripes(frame, main);
    const opacity = backgroundOpacity(main).toFixed(3);
    back += cut
      ? `<path d="${slanted(middle)}" fill="${main}" fill-opacity="${opacity}"/>`
      : `<rect width="${width.toFixed(1)}" height="50" fill="${main}" fill-opacity="${opacity}"/>` +
        `<rect x="${Math.max(0, width - 1).toFixed(1)}" width="1" height="50" fill="${main}" fill-opacity="0.6"/>`;
    if (limit >= ART_WIDTH) {
      back +=
        `<defs><radialGradient id="glow" gradientUnits="userSpaceOnUse" cx="22" cy="25" r="22">` +
        `<stop offset="0" stop-color="${main}" stop-opacity="0.55"/><stop offset="1" stop-color="${main}" stop-opacity="0"/></radialGradient></defs>` +
        `<circle cx="22" cy="25" r="22" fill="url(#glow)"/><g transform="translate(10 13)" fill="${main}">${ICONS[alert.type](main)}</g>`;
    }
    back += title(heading, up ? 5 : 9, limit, main);
  }
  items["alert-back"] = { value: svg(232, 50, back) };

  // The items cannot change size at runtime: the name has one item per size.
  const length = [...alert.user].length;
  const [size, pixels] = up
    ? length <= 16 ? [1, 18] : [2, 13]
    : length <= (amount === null ? 16 : 10) ? [1, 18] : length <= (amount === null ? 20 : 13) ? [2, 15] : [3, 13];
  const right = amount === null ? 226 : BLOCK - SLANT;
  /** The real width depends on the font of the app: 0.62 is a wide estimate for a bold one. */
  const visible = (text: string, height: number): boolean => Math.min(right, TEXT_LEFT + [...text].length * height * 0.62) <= limit;
  if (visible(alert.user, pixels)) items[`alert-user-${up ? "up-" : ""}${size}` as AlertItem] = { value: alert.user };
  if (up && visible(`→ ${alert.recipient}`, 10)) items["alert-recipient"] = { value: `→ ${alert.recipient}` };

  // Over the texts: the shape, or the block it becomes.
  let front = "";
  if (!covers) front = shape(crossing, main);
  else if (block !== null) {
    if (length > 13) {
      front +=
        `<defs><linearGradient id="end" gradientUnits="userSpaceOnUse" x1="${block - 30}" y1="0" x2="${block - 14}" y2="0">` +
        `<stop offset="0" stop-color="#000000" stop-opacity="0"/><stop offset="1" stop-color="#000000" stop-opacity="1"/></linearGradient></defs>` +
        `<path d="M${block - 30} 0H${block}L${block - SLANT} 50H${block - 30}Z" fill="url(#end)"/>`;
    }
    front += shape(block, main);
  }
  // The texts of the block come with it, unless a letter must be left to the app.
  const written = amount?.replace(/\s/g, " ") ?? "";
  const native = !canWrite(written, 500);
  if (block !== null && !native) {
    const x = block + VALUE.center;
    front += unit ? value(written, x, 27, 23, 1) + value(unit, x - 2, 41, 11, 0.7) : value(written, x, 33, 23, 1);
  }
  if (front) items["alert-front"] = { value: svg(232, 50, front) };

  // An item cannot slide with the block: it appears when the block is almost in place.
  if (native && block !== null && block <= BLOCK + 4 && amount !== null) {
    const step = amount.length <= 3 ? 1 : amount.length <= 7 ? 2 : 3;
    items[`alert-${unit ? "amount" : "tip"}-${step}`] = { value: amount, color: dark };
    if (unit) items["alert-unit"] = { value: unit, color: dark };
  }
  return { items, covers };
}
