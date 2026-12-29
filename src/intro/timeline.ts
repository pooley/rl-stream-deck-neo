/** Timing of the intro, in milliseconds. Knows nothing about the Stream Deck SDK. */

/** Elgato asks for 10 updates per second at most. */
export const FRAME = 100;

const FIRST_ROW = 200;
/** A row starts when the previous one is there. */
const ROW_FADE = 500;

const PICTURE_IN = 600;
/** How long a single image stays before it fades out. */
const PICTURE_HOLD = 1_200;
const PICTURE_OUT = 400;
const DISPLAY_IN = 500;

function smooth(value: number): number {
  const x = Math.min(1, Math.max(0, value));
  return x * x * (3 - 2 * x);
}

/** The keys of a row appear together. */
export function rowOpacity(row: number, elapsed: number): number {
  return smooth((elapsed - FIRST_ROW) / ROW_FADE - row);
}

/** When the last of these rows is fully visible. */
export function rowsEnd(rows: readonly number[]): number {
  return Math.max(0, ...rows.map((row) => FIRST_ROW + (row + 1) * ROW_FADE));
}

/** What the Infobar shows: nothing until the keys are there, the picture of the intro, then the usual display that fades in. */
export type Scene =
  | { kind: "picture"; frame: number; opacity: number }
  | { kind: "display"; opacity: number };

function pictureEnd(frames: number, keys: number): number {
  if (frames === 0) return keys;
  // Several images are an animation, with its own fades: it is played as it is.
  return keys + (frames > 1 ? frames * FRAME : PICTURE_IN + PICTURE_HOLD + PICTURE_OUT);
}

/** @param keys when the last key is fully visible, see rowsEnd */
export function infobarScene(frames: number, keys: number, elapsed: number): Scene {
  const end = pictureEnd(frames, keys);
  if (elapsed >= end) return { kind: "display", opacity: smooth((elapsed - end + FRAME) / DISPLAY_IN) };
  if (elapsed < keys) return { kind: "picture", frame: 0, opacity: 0 };
  if (frames > 1) return { kind: "picture", frame: Math.floor((elapsed - keys) / FRAME), opacity: 1 };
  return { kind: "picture", frame: 0, opacity: smooth((elapsed - keys) / PICTURE_IN) * smooth((end - elapsed) / PICTURE_OUT) };
}

export function introEnd(frames: number, keys: number): number {
  return pictureEnd(frames, keys) + DISPLAY_IN;
}
