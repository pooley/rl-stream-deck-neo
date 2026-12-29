import { LABELS } from "./labels.ts";

/** Drawing of the key, in a 96 × 96 box. Icon adapted from Tabler Icons (MIT, Copyright (c) Paweł Kuna). */
const OPEN = [61, 220, 132] as const;
const MUTED = [255, 97, 102] as const;
const INK = "#0b0b0f";
const UNKNOWN = { background: "#000000", ink: "#e4e4ea" };

function mix(from: readonly number[], to: readonly number[], amount: number): string {
  return `rgb(${from.map((channel, i) => Math.round(channel + (to[i]! - channel) * amount)).join(",")})`;
}

function key(background: string, content: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 96 96"><rect width="96" height="96" fill="${background}"/>${content}</svg>`;
}

/** The icon and what surrounds it, in a 24 × 24 box. */
function icon(ink: string, content: string): string {
  return `<g transform="translate(27.7 22.1) scale(1.69)" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${content}</g>`;
}

const MICROPHONE = '<rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M8 21h8M12 17v4"/>';

/** The bar grows from the top left. Its outline separates it from the microphone. */
function bar(background: string, length: number): string {
  if (length <= 0) return "";
  const end = (3 + 18 * length).toFixed(2);
  return `<path d="M3 3L${end} ${end}" stroke="${background}" stroke-width="5.5"/><path d="M3 3L${end} ${end}"/>`;
}

function label(name: keyof typeof LABELS, ink: string, opacity: number): string {
  return opacity > 0 ? `<path fill="${ink}" fill-opacity="${opacity.toFixed(2)}" d="${LABELS[name]}"/>` : "";
}

/** @param amount 0 for an open microphone, 1 for a muted one, in between during the transition */
export function drawKey(amount: number): string {
  const background = mix(OPEN, MUTED, amount);
  // Light frame at the middle of the transition: the answer to the press.
  const flash = 4 * amount * (1 - amount);
  const frame =
    flash > 0
      ? `<rect x="2.7" y="2.7" width="90.6" height="90.6" rx="10.7" fill="none" stroke="#ffffff" stroke-opacity="${(flash * 0.8).toFixed(2)}" stroke-width="4"/>`
      : "";
  return key(
    background,
    icon(INK, MICROPHONE + bar(background, amount)) +
      label("open", INK, 0.88 * (1 - 2 * amount)) +
      label("muted", INK, 0.88 * (2 * amount - 1)) +
      frame,
  );
}

/** Neither open nor muted: the real state is not known. */
export function drawUnknown(): string {
  const { background, ink } = UNKNOWN;
  return key(background, icon(ink, MICROPHONE + bar(background, 1)) + label("unknown", ink, 0.72));
}

export function toDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf8,${encodeURIComponent(svg)}`;
}
