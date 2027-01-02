import { rankName, tierOf } from "../protocol/ranks.ts";
import type { Snapshot } from "../protocol/snapshot.ts";
import { GAIN, LOSS, NEUTRAL, OLD_SIGNS, svg, TIER_COLORS, type OldSign } from "./images.ts";
import { canWrite, measure, write } from "./text.ts";

const RIGHT = 225;
const LEFT = 9;
const EMBLEM = { size: 134, left: 7, top: -43, opacity: 0.6 };
/**
 * The graph has the starting MMR on its left and the numbers on its right. It fades in from its left edge,
 * and takes the whole height but for its line and its last point.
 */
const GRAPH = { left: 32, right: 146, top: 5, bottom: 45, fade: 24 };

/** The notch of old values. The graph stays between it and the frame. */
const NOTCH = { height: 16, graph: { top: 21, bottom: 43 } };

type Heights = { top: number; bottom: number };

/** One page takes the place of the other in this time, both ways. */
export const SESSION_TURN = 1000;
/** The first frame already moves, and the last one is in place. */
const FRAME = 100;

type Part = "rank" | "mmr" | "start" | "graph" | "numbers";
/** Attributes of the group that holds a part of a page, or null when it does not show. */
type Motion = (part: Part) => string | null;
/** Where both pages are. */
export type Turn = {
  mmr: Motion;
  session: Motion;
  /** Shown part of the graph, from its left edge. */
  drawn: number;
  /** Way of the outline between its two places, or null when it follows its page. */
  outline: number | null;
  /** Size and opacity of the emblem, compared to the usual ones. */
  emblem: { scale: number; opacity: number };
};

const still: Motion = () => "";
const away: Motion = () => null;
const MMR: Turn = { mmr: still, session: away, drawn: 0, outline: null, emblem: { scale: 1, opacity: 1 } };
const SESSION: Turn = { mmr: away, session: still, drawn: 1, outline: null, emblem: { scale: 1, opacity: 0 } };

const place = (move: Motion, part: Part, content: string): string => {
  const attributes = move(part);
  return attributes === null || !content ? "" : attributes ? `<g ${attributes}>${content}</g>` : content;
};
const between = (value: number): number => Math.min(1, Math.max(0, value));
const smooth = (value: number): number => (1 - Math.cos(Math.PI * between(value))) / 2;

/**
 * One screen that changes rather than two pages: the emblem grows and vanishes, the outline goes round to the other side,
 * the graph is drawn from the left. The way back is the same film backwards.
 */
function morph(shown: number): Turn {
  /** Progress of a movement that takes a part of the transition only. They overlap: something always moves. */
  const during = (start: number, end: number): number => between((shown - start) / (end - start));
  const moved = (x: number, y: number, opacity: number): string | null =>
    opacity <= 0 ? null : opacity >= 1 ? "" : `transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" opacity="${opacity.toFixed(2)}"`;
  const out = during(0, 0.45);
  const start = 1 - (1 - during(0.2, 0.65)) ** 2;
  const numbers = 1 - (1 - during(0.4, 1)) ** 2;
  const emblem = during(0, 0.7);
  return {
    mmr: (part) => moved((part === "rank" ? -60 : 70) * out ** 2, 0, 1 - out),
    session: (part) => (part === "graph" ? "" : part === "start" ? moved(0, 22 * (1 - start), start) : moved(80 * (1 - numbers), 0, numbers)),
    drawn: smooth(during(0.3, 1)),
    outline: smooth(shown),
    emblem: { scale: 1 + 0.6 * emblem ** 2, opacity: 1 - emblem },
  };
}

/** Follows the time rather than a number of frames: a late frame does not slow the movement down. */
export function turnOf(elapsed: number, timeLeft: number): Turn {
  const shown = between((timeLeft <= SESSION_TURN ? timeLeft - FRAME : elapsed + FRAME) / SESSION_TURN);
  return shown === 0 ? MMR : shown === 1 ? SESSION : morph(shown);
}

export const changeColor = (value: number): string => (value === 0 ? NEUTRAL : value > 0 ? GAIN : LOSS);
export const signed = (value: number): string => (value === 0 ? "0" : `${value > 0 ? "+" : "−"}${Math.abs(value)}`);

function gradient(id: string, x1: number, x2: number, stops: [offset: number, color: string, opacity: number][]): string {
  const list = stops.map(([offset, color, opacity]) => `<stop offset="${offset}" stop-color="${color}" stop-opacity="${opacity}"/>`);
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="0" x2="${x2}" y2="0">${list.join("")}</linearGradient>`;
}

/**
 * The emblem, huge and cropped by the edges of the Infobar. It is darker under the name of the rank, and vanishes before
 * the MMR: black gradients laid over it, simpler to support than an SVG mask.
 * @param emblem data URI, or null for a simple shape
 */
export function rankPicture(emblem: string | null, color: string, { scale, opacity }: Turn["emblem"] = MMR.emblem): string {
  const { size, left, top } = EMBLEM;
  const [x, y] = [left + size / 2, top + size / 2];
  // The room on the right is free once the MMR has left: the end moves away with the size.
  const end = (at: number): number => Number((x + (at - x) * scale ** 2).toFixed(1));
  const grown = scale === 1 ? "" : ` transform="translate(${(x * (1 - scale)).toFixed(2)} ${(y * (1 - scale)).toFixed(2)}) scale(${scale.toFixed(3)})"`;
  const picture = emblem
    ? `<image x="${left}" y="${top}" width="${size}" height="${size}" xlink:href="${emblem}"/>`
    : `<g transform="translate(61 -6) scale(2.2)">` +
      `<path d="M14 2l11 6v12l-11 6-11-6V8z" fill="${color}" fill-opacity="0.2" stroke="${color}" stroke-width="2"/>` +
      `<path d="M14 8l5 6-5 6-5-6z" fill="${color}"/></g>`;
  return svg(
    232,
    50,
    `<defs>${gradient("name", 0, 90, [[0, "#000000", 0.75], [0.5, "#000000", 0.75], [1, "#000000", 0]])}` +
      `${gradient("end", end(98), end(128), [[0, "#000000", 0], [1, "#000000", 1]])}</defs>` +
      `<g opacity="${Number((EMBLEM.opacity * opacity).toFixed(3))}"${grown}>${picture}</g>` +
      `<rect width="90" height="50" fill="url(#name)"/><rect x="${end(98)}" width="${Math.max(0, 232 - end(98))}" height="50" fill="url(#end)"/>`,
  ).replace("<svg ", '<svg xmlns:xlink="http://www.w3.org/1999/xlink" ');
}

/** Open on the side of the other page: it vanishes at two thirds of the width at the top, at one third at the bottom. */
function outline(color: string, side: "left" | "right" = "left"): string {
  const edge = (id: string, end: number, path: string): string =>
    `<defs>${gradient(id, 0, end, [[0, color, 1], [0.35, color, 1], [1, color, 0]])}</defs>` +
    `<path d="${path}" fill="none" stroke="url(#${id})" stroke-width="1"/>`;
  const path = edge("top", 155, "M155 .5H7A6.5 6.5 0 0 0 .5 7V25") + edge("bottom", 77, "M.5 25V43A6.5 6.5 0 0 0 7 49.5H77");
  return side === "left" ? path : `<g transform="matrix(-1 0 0 1 232 0)">${path}</g>`;
}

/** The edge of the Infobar, clockwise from the bottom left end of the outline: [path, length, corner or not]. */
const EDGE: readonly { path: (from: number, to: number) => string; length: number; whole?: true }[] = [
  { path: (from, to) => `M${77 - from} 49.5H${77 - to}`, length: 70 },
  { path: () => "M7 49.5A6.5 6.5 0 0 1 .5 43", length: 10.2, whole: true },
  { path: (from, to) => `M.5 ${43 - from}V${43 - to}`, length: 36 },
  { path: () => "M.5 7A6.5 6.5 0 0 1 7 .5", length: 10.2, whole: true },
  { path: (from, to) => `M${7 + from} .5H${7 + to}`, length: 218 },
  { path: () => "M225 .5A6.5 6.5 0 0 1 231.5 7", length: 10.2, whole: true },
  { path: (from, to) => `M231.5 ${7 + from}V${7 + to}`, length: 36 },
  { path: () => "M231.5 43A6.5 6.5 0 0 1 225 49.5", length: 10.2, whole: true },
  { path: (from, to) => `M${225 - from} 49.5H${225 - to}`, length: 70 },
];
/** From the left outline to the right one. Both have the same length, with their fades swapped. */
const OUTLINE = { length: 274.4, way: 196.4, short: 50, long: 101 };

/** The outline on its way along the edge. A gradient cannot follow a path: small pieces do, each with its own opacity. */
function movingOutline(color: string, way: number): string {
  const { length, short, long } = OUTLINE;
  const tail = OUTLINE.way * way;
  const [behind, ahead] = [short + (long - short) * way, long + (short - long) * way];
  const pieces: string[] = [];
  let at = 0;
  for (const { path, length: total, whole } of EDGE) {
    const step = whole ? total : 4;
    for (let from = 0; from < total; from += step) {
      const to = Math.min(total, from + step);
      const middle = at + (from + to) / 2 - tail;
      const opacity = between(Math.min(middle / behind, (length - middle) / ahead));
      if (opacity > 0) pieces.push(`<path d="${path(from, to)}" stroke-opacity="${opacity.toFixed(2)}"/>`);
    }
    at += total;
  }
  return `<g fill="none" stroke="${color}" stroke-width="1">${pieces.join("")}</g>`;
}

/**
 * The MMR over the session, or nothing with less than two values. Rounded, but never beyond the real values.
 * @param drawn shown part, from the left
 * @param heights its highest and lowest values
 */
export function graph(history: readonly number[], color: string, drawn = 1, { top, bottom }: Heights = GRAPH): string {
  if (history.length < 2 || drawn <= 0) return "";
  const { left, right, fade } = GRAPH;
  const end = left + Math.max(2, 2 * Math.round(((right - left) * drawn) / 2));
  const low = Math.min(...history);
  const range = Math.max(...history) - low;
  const step = (right - left) / (history.length - 1);
  const ys = history.map((mmr) => (range === 0 ? (top + bottom) / 2 : bottom - ((mmr - low) * (bottom - top)) / range));
  const slopes = ys.slice(1).map((y, i) => (y - ys[i]!) / step);
  // Monotone cubic curve: flat at each peak, so that nothing is drawn above or below it.
  const tangents = ys.map((_, i) => {
    const [before, after] = [slopes[i - 1], slopes[i]];
    if (before === undefined || after === undefined) return before ?? after!;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  const height = (x: number): number => {
    const i = Math.min(slopes.length - 1, Math.floor((x - left) / step));
    const t = (x - left) / step - i;
    const [t2, t3] = [t * t, t * t * t];
    return (
      (2 * t3 - 3 * t2 + 1) * ys[i]! + (t3 - 2 * t2 + t) * step * tangents[i]! +
      (3 * t2 - 2 * t3) * ys[i + 1]! + (t3 - t2) * step * tangents[i + 1]!
    );
  };
  const point = (x: number): string => `${x} ${height(x).toFixed(1)}`;
  const points = Array.from({ length: end - left + 1 }, (_, i) => point(left + i));
  // Two fades at once, down and to the left, would need a mask: the area is cut into slices that are more and more visible.
  const slices: string[] = [];
  for (let x = left; x < end; x += 2) {
    const edge = [x, x + 1, x + 2].map(point).join("L");
    slices.push(`<path d="M${edge}V50H${x}Z" fill="url(#area)" fill-opacity="${Math.min(1, (x + 1 - left) / fade).toFixed(2)}"/>`);
  }
  return (
    `<defs><linearGradient id="area" gradientUnits="userSpaceOnUse" x1="0" y1="${top}" x2="0" y2="50">` +
    `<stop offset="0" stop-color="${color}" stop-opacity="0.55"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient>` +
    `${gradient("line", left, left + fade, [[0, color, 0], [1, color, 1]])}</defs>${slices.join("")}` +
    `<path d="M${points.join("L")}" fill="none" stroke="url(#line)" stroke-width="2" stroke-linejoin="round"/>` +
    `<circle cx="${end}" cy="${height(end).toFixed(1)}" r="3" fill="#ffffff"/>`
  );
}

/** Account and playlist: "2s" reads as "25" in this font. */
export function contextOf({ account, playlist }: Snapshot): string {
  return `${account} ${playlist.replace(/^([1-4])s$/i, "$1v$1")}`;
}

/**
 * The outline and all the texts.
 * @param veil hides the emblem, from 0 to 1, when it is too heavy to be sent again at each frame
 * @param notched leaves its place to the notch, and the edge to its frame
 */
export function mmrPicture(snapshot: Snapshot, { mmr: move, outline: way }: Turn = MMR, veil = 0, notched = false): string {
  const { rank, mmr, session } = snapshot;
  const color = TIER_COLORS[rank ? tierOf(rank.id) : "unranked"];
  const left = way === null && !notched ? [outline(color)] : [];
  const right: string[] = [];
  const bottom: string[] = [];

  const context = contextOf(snapshot);
  const name = rank ? (rank.estimated ? "~" : "") + rankName(rank.id) : null;
  // The rank takes the place of a missing division. Without a rank, the context is centred.
  const wide = rank?.division === null;
  if (canWrite(context, 600)) {
    left.push(write(context, LEFT, !name ? 28 : wide ? 16 : 14, { size: 9, weight: 600, color: "#c9c9d2", spacing: 0.5 }));
  }
  if (name && rank) {
    left.push(write(name, LEFT, wide ? 36 : 29, { size: wide && rankName(rank.id).length <= 5 ? 18 : 14.5, weight: 800, color: "#ffffff" }));
    if (rank.division !== null) left.push(write(`DIV ${rank.division}`, LEFT, 41.5, { size: 10, weight: 600, color: "#ffffff" }));
  }

  const value = mmr === null ? "–" : String(mmr);
  const large = { size: 27, weight: 700 } as const;
  const waits = snapshot.pending && !notched;
  // The number moves aside for its badge.
  const end = waits ? RIGHT - 6 : RIGHT;
  right.push(write(value, end, 26, { ...large, color: "#ffffff", anchor: "end" }));
  if (waits) right.push(clockBadge(224, 7.5, 13));

  if (session.lastDelta !== null) {
    // The triangle is above the number for a gain, below it for a loss: the direction reads without the color.
    const { lastDelta } = session;
    const style = { size: 15, weight: 700, color: changeColor(lastDelta), anchor: "middle" } as const;
    const number = String(Math.abs(lastDelta));
    const width = measure(number, style);
    // Under the notch, there is only room for one line: the triangle is beside the number.
    const x = end - measure(value, large) - 4 - (notched ? width : Math.max(9, width)) / 2;
    right.push(write(number, x, notched ? 28.5 : lastDelta === 0 ? 22 : lastDelta > 0 ? 26 : 18, style));
    if (lastDelta !== 0) {
      const triangle = lastDelta > 0 ? "M0 6H9L4.5 0Z" : "M0 0H9L4.5 6Z";
      const [left, top] = notched ? [x - width / 2 - 11, 20.5] : [x - 4.5, lastDelta > 0 ? 6.5 : 20.5];
      right.push(`<path transform="translate(${left.toFixed(2)} ${top})" d="${triangle}" fill="${style.color}"/>`);
    }
  }

  const total = session.wins === null || session.losses === null ? "" : `(${session.wins}W ${session.losses}L)`;
  const small = { size: 10.5, weight: 600 } as const;
  if (total) bottom.push(write(total, RIGHT, 43.5, { ...small, color: "#d5d5dd", anchor: "end" }));
  if (session.delta !== null) {
    const x = total ? RIGHT - measure(total, small) - 4 : RIGHT;
    bottom.push(write(signed(session.delta), x, 43.5, { size: 13.5, weight: 700, color: changeColor(session.delta), anchor: "end" }));
  }
  return svg(
    232,
    50,
    (veil > 0 ? `<rect width="232" height="50" fill="#000000" fill-opacity="${veil.toFixed(2)}"/>` : "") +
      place(move, "rank", left.join("")) + place(move, "mmr", right.join("") + bottom.join("")),
  );
}

/** The starting MMR, then a dashed line at its level: the session is above or below at a glance. */
function startLine(history: readonly number[], { session: move }: Turn, { top, bottom }: Heights): string {
  if (history.length < 2) return "";
  const { left, right } = GRAPH;
  const [start] = history as [number];
  const low = Math.min(...history);
  const range = Math.max(...history) - low;
  const y = range === 0 ? (top + bottom) / 2 : bottom - ((start - low) * (bottom - top)) / range;
  const style = { size: 8, weight: 600, color: "#a9a9b4" } as const;
  let dashes = "";
  for (let x = left; x + 3 <= right; x += 6) dashes += `M${x} ${y.toFixed(1)}h3`;
  const text = write(String(start), LEFT, Number((y + 2.8).toFixed(1)), style);
  const line = `<path d="${dashes}" fill="none" stroke="#a9a9b4" stroke-opacity="0.6" stroke-width="1"/>`;
  return place(move, "start", line + text);
}

/**
 * The MMR change of each match, in order. Nothing when the history does not tell each match apart, after an unknown MMR for
 * example: its steps must add up to the wins and losses.
 */
function matchSteps({ history, wins, losses }: Snapshot["session"]): number[] {
  const steps = history.slice(1).map((mmr, i) => mmr - history[i]!);
  const reliable = steps.filter((step) => step > 0).length === wins && steps.filter((step) => step < 0).length === losses;
  return reliable ? steps : [];
}

/** "W 6 (2) / L 3": the streak is next to the side it belongs to, from two matches on. */
function record(session: Snapshot["session"]): string {
  const { wins, losses } = session;
  if (wins === null || losses === null) return "";
  const steps = matchSteps(session);
  const won = (steps.at(-1) ?? 0) > 0;
  const streak = steps.length - 1 - steps.findLastIndex((step) => (won ? step <= 0 : step >= 0));
  const mark = (side: boolean): [string, string][] =>
    steps.length > 0 && side === won && streak >= 2 ? [[` (${streak})`, won ? GAIN : LOSS]] : [];
  const parts: [text: string, color: string][] = [
    [`W ${wins}`, "#ffffff"], ...mark(true), [" / ", NEUTRAL], [`L ${losses}`, "#ffffff"], ...mark(false),
  ];
  const width = (size: number): number => parts.reduce((sum, [text]) => sum + measure(text, { size, weight: 600 }), 0);
  // The longest records shrink rather than reach the graph.
  const size = Math.min(10.5, (10.5 * (RIGHT - GRAPH.right - 6)) / width(10.5));
  let x = RIGHT - width(size);
  return parts.map(([text, color]) => {
    const drawn = write(text, x, 43.5, { size, weight: 600, color });
    x += measure(text, { size, weight: 600 });
    return drawn;
  }).join("");
}

const NOTCH_TEXT = { size: 9, weight: 600, color: "#0b0b0f", spacing: 0.5 } as const;

/** The notch of old values and the frame around the Infobar, in one shape: the hole goes round the notch. */
function notch(sign: OldSign, left: number, width: number, text = ""): string {
  const { width: iconWidth, height: iconHeight, color, path } = OLD_SIGNS[sign];
  const right = left + width;
  const middle = NOTCH.height / 2;
  const content = iconWidth + (text ? 4 + measure(text, NOTCH_TEXT) : 0);
  const x = left + (width - content) / 2;
  return svg(
    232,
    50,
    `<path fill="${color}" fill-rule="evenodd" d="M8 0H224A8 8 0 0 1 232 8V42A8 8 0 0 1 224 50H8A8 8 0 0 1 0 42V8A8 8 0 0 1 8 0Z` +
      `M8 2A6 6 0 0 0 2 8V42A6 6 0 0 0 8 48H224A6 6 0 0 0 230 42V8A6 6 0 0 0 224 2` +
      `H${right + 3}A3 3 0 0 0 ${right} 5V12A4 4 0 0 1 ${right - 4} 16H${left + 4}A4 4 0 0 1 ${left} 12V5A3 3 0 0 0 ${left - 3} 2Z"/>` +
      `<path transform="translate(${x.toFixed(2)} ${(middle - iconHeight / 2).toFixed(2)})" d="${path}" fill="${NOTCH_TEXT.color}" fill-rule="evenodd"/>` +
      (text ? write(text, x + iconWidth + 4, middle + 3.1, NOTCH_TEXT) : ""),
  );
}

/** The icon alone. */
export function smallNotch(sign: OldSign, left: number): string {
  return notch(sign, left, 23);
}

/**
 * The notch over the two pages: it stays in the middle from one to the other. Only the icon remains, and moves aside, when
 * the name of the account is too long.
 */
export function pageNotch(sign: OldSign, text: string, snapshot: Snapshot): string {
  const context = contextOf(snapshot);
  // A name that is left to the app has a frame of its own width.
  const end = canWrite(context, 600) ? LEFT + measure(context, NOTCH_TEXT) : 119;
  const width = 2 * Math.round((18 + OLD_SIGNS[sign].width + measure(text, NOTCH_TEXT)) / 2);
  const left = 116 - width / 2;
  if (left < end + 6) return smallNotch(sign, Math.round(Math.max(104, end + 6)));
  return notch(sign, left, width, text);
}

/**
 * A badge on the corner of the MMR: the result of the last match is not in it yet. Nothing is wrong. It is full, an outline is
 * hard to see on a Neo, and a black edge parts it from the number.
 */
function clockBadge(x: number, y: number, size: number): string {
  return (
    `<g transform="translate(${x} ${y}) scale(${(size / 15).toFixed(3)})"><circle r="9.2" fill="#000000"/><circle r="7.5" fill="#ffb52e"/>` +
    `<path d="M0 -4.1V0.4L3.1 2.5" fill="none" stroke="#000000" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g>`
  );
}

/** The badge of the condensed page, between the playlist and the change of the last match. */
export const condensedBadge = (): string => svg(232, 50, clockBadge(100, 18.8, 11));

/** The page shown for a moment after a match: the session, with room for its graph. */
export function sessionPicture({ rank, mmr, session }: Snapshot, turn: Turn = SESSION, notched = false): string {
  const { session: move, outline: way } = turn;
  const color = TIER_COLORS[rank ? tierOf(rank.id) : "unranked"];
  const { history } = session;
  const heights = notched ? NOTCH.graph : GRAPH;
  // A history cut to its latest values does not start with the session.
  const start = mmr !== null && session.delta !== null && history[0] === mmr - session.delta ? startLine(history, turn, heights) : "";
  const title = write("SESSION", RIGHT, 13, { size: 8, weight: 600, color: "#c9c9d2", anchor: "end", spacing: 0.5 });
  const line = record(session);
  const gain = session.delta === null
    ? ""
    : write(signed(session.delta), RIGHT, line ? 31 : 36, { size: 22, weight: 700, color: changeColor(session.delta), anchor: "end" });
  return svg(
    232,
    50,
    start +
      place(move, "graph", graph(history, color, turn.drawn, heights)) +
      place(move, "numbers", (way === null && !notched ? outline(color, "right") : "") + title + gain + line) +
      (way === null || notched ? "" : movingOutline(color, way)),
  );
}
