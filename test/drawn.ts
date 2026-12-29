import { write } from "../src/render/text.ts";

/** A text as it is drawn, wherever it is and whatever its color. */
export const drawn = (text: string, size: number, weight: 500 | 600 | 700 | 800): string =>
  / d="([^"]+)"/.exec(write(text, 0, 0, { size, weight, color: "#ffffff" }))![1]!;
