/** Requests sent by the button. Knows nothing about the Stream Deck SDK. */
import { parseProblem, type Problem } from "../keys/problem.ts";

const TIMEOUT = 10_000;
/** For the action itself: some take a while, such as the creation of a clip by Twitch. */
const ACTION_TIMEOUT = 30_000;

export const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

/** Settings of one key. They are part of exported profiles, so they must not hold any secret. */
export type ButtonSettings = {
  url?: string;
  /** POST by default. */
  method?: (typeof METHODS)[number];
  /** JSON text. Ignored with GET. */
  body?: string;
  /** Read regularly to know whether the key is on. */
  statusUrl?: string;
  /** Path of the value in the answer, such as "bot.enabled". The whole answer when empty. */
  statusField?: string;
  /** Path of { startedAt, endsAt } in the same answer. Draws a progress bar on the key while it is on. */
  progressField?: string;
  /** Image file shown while the key is off, or folder of images played in a loop. */
  offImage?: string;
  /** Image file shown while the key is on. The app hides the bar behind an icon chosen there, but not behind this one. */
  onImage?: string;
  /** Second request, sent when the key is held: only with one of the first two. The address of the key when empty. */
  longUrl?: string;
  /** JSON text of the second request. */
  longBody?: string;
  /** Path of the second state in the answer of the state address. */
  longField?: string;
  /** Image file shown while the second state is on. */
  longImage?: string;
};

/** What the key sends when it is held, or null when holding it changes nothing. */
export function longRequest({ url, method, longUrl, longBody }: ButtonSettings): ButtonSettings | null {
  const address = longUrl || url;
  if (!longUrl && !longBody) return null;
  return { ...(address && { url: address }), ...(method && { method }), ...(longBody && { body: longBody }) };
}

export type Outcome =
  | { ok: true }
  | { ok: false; reason: "bad-address" | "bad-body" | "unreachable" | "refused"; detail?: string; problem?: Problem };

function isHttp(url: string): boolean {
  return URL.canParse(url) && /^https?:$/.test(new URL(url).protocol);
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function refused(detail: string, answer: unknown): Outcome {
  const problem = parseProblem(answer);
  return { ok: false, reason: "refused", detail: problem?.text ?? detail, ...(problem && { problem }) };
}

export async function sendRequest({ url = "", method = "POST", body }: ButtonSettings, timeout = ACTION_TIMEOUT): Promise<Outcome> {
  if (!isHttp(url)) return { ok: false, reason: "bad-address" };
  const init: RequestInit = { method, signal: AbortSignal.timeout(timeout) };
  if (body && method !== "GET") {
    if (parse(body) === undefined) return { ok: false, reason: "bad-body" };
    init.headers = { "Content-Type": "application/json" };
    init.body = body;
  }
  try {
    const response = await fetch(url, init);
    // Many local servers answer 200 with { "ok": false } when the command did nothing.
    const answer = parse(await response.text()) as { ok?: unknown } | null | undefined;
    if (!response.ok) return refused(`HTTP ${response.status}`, answer);
    return answer?.ok === false ? refused("ok: false", answer) : { ok: true };
  } catch {
    return { ok: false, reason: "unreachable" };
  }
}

/** The JSON answer of a state address, or undefined when there is none. */
export async function readAnswer(url: string, timeout = TIMEOUT): Promise<unknown> {
  if (!isHttp(url)) return undefined;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(timeout) });
    return response.ok ? parse(await response.text()) : undefined;
  } catch {
    return undefined;
  }
}

/** Value at a path such as "bot.enabled". The whole answer when the path is empty. */
export function pick(answer: unknown, path = ""): unknown {
  let value = answer;
  for (const key of path ? path.split(".") : []) {
    value = (value as Record<string, unknown> | null | undefined)?.[key];
  }
  return value;
}

/** Whether the key is on. A server that does not answer counts as off. */
export function isOn(answer: unknown, { statusField }: ButtonSettings): boolean {
  const value = pick(answer, statusField);
  return value === true || value === 1 || value === "on";
}
