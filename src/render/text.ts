import { OXANIUM } from "./oxanium.ts";

interface Style {
  size: number;
  weight: keyof typeof OXANIUM;
  color: string;
  anchor?: "start" | "middle" | "end";
  /** Space added between the letters, in pixels. */
  spacing?: number;
}

/** False when a character has no outline: the text must then be left to the app. */
export function canWrite(text: string, weight: Style["weight"]): boolean {
  return [...text].every((character) => OXANIUM[weight][character]);
}

export function measure(text: string, { size, weight, spacing = 0 }: Pick<Style, "size" | "weight" | "spacing">): number {
  const letters = [...text];
  const width = letters.reduce((sum, character) => sum + (OXANIUM[weight][character]?.[0] ?? 0), 0);
  return (width * size) / 1000 + spacing * Math.max(0, letters.length - 1);
}

/** A line of text drawn as one path. `y` is the baseline. */
export function write(text: string, x: number, y: number, style: Style): string {
  const { size, weight, color, anchor = "start", spacing = 0 } = style;
  const scale = size / 1000;
  let cursor = 0;
  let [penX, penY] = [0, 0];
  let path = "";
  for (const character of text) {
    const glyph = OXANIUM[weight][character];
    if (!glyph) continue;
    const [advance, outline, endX, endY] = glyph;
    if (outline) {
      path += `m${Math.round(cursor) - penX} ${-penY}${outline}`;
      [penX, penY] = [Math.round(cursor) + endX, endY];
    }
    cursor += advance + spacing / scale;
  }
  const left = x - (anchor === "start" ? 0 : measure(text, style) / (anchor === "end" ? 1 : 2));
  return (
    `<g transform="translate(${left.toFixed(2)} ${y}) scale(${scale})">` +
    `<path d="${path}" fill="${color}"/></g>`
  );
}
