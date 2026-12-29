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

/** 24 x 24, drawn with the color of the alert. */
const ICONS: Record<AlertType, (color: string) => string> = {
  follow: () => `<path d="M12 21C5 15.5 2 12 2 8a5.3 5.3 0 0 1 10-2.5A5.3 5.3 0 0 1 22 8c0 4-3 7.5-10 13z"/>`,
  sub: () => `<path d="M12 1.5l3.2 6.8 7.3.9-5.4 5.1 1.4 7.4L12 18l-6.5 3.7 1.4-7.4L1.5 9.2l7.3-.9z"/>`,
  gift: (color) =>
    `<path d="M2 7h9v5H2zM13 7h9v5h-9zM3.5 14H11v8H3.5zM13 14h7.5v8H13z"/>` +
    `<path d="M12 6.5C9 6.5 6.5 5.5 6.5 3.8S10.5 1 12 6.5zM12 6.5c3 0 5.5-1 5.5-2.7S13.5 1 12 6.5z" fill="none" stroke="${color}" stroke-width="1.8"/>`,
  tip: () =>
    `<circle cx="12" cy="12" r="10.5"/>` +
    `<path d="M16.5 7.8A5.6 5.6 0 1 0 16.5 16.2M5.5 10.6H13M5.5 13.4H13" fill="none" stroke="#000000" stroke-width="2"/>`,
  cheer: () =>
    `<path d="M6 3H18L23 10L12 22L1 10z"/>` +
    `<path d="M1 10H23M8.5 10L12 21L15.5 10L12 3.5z" fill="none" stroke="#000000" stroke-width="1.3" stroke-linejoin="round"/>`,
  raid: () => `<path d="M2 3L11 12L2 21V15L5 12L2 9zM12 3L22 12L12 21V15L15.5 12L12 9z"/>`,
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
