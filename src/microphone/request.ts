/** Dialogue with the server that controls the microphone. Knows nothing about the Stream Deck SDK. */

import { parseProblem, type Problem } from "../keys/problem.ts";

/** `null` when the real state is not known: no microphone, or no answer. Never a guess. */
export type Muted = boolean | null;

export type MicrophoneSettings = {
  /** `GET` reads the state, `POST` switches it. Both answer { "muted": true | false | null }. */
  url?: string;
  /** Image files that replace the drawings of the plugin, one for each state. */
  openImage?: string;
  mutedImage?: string;
  unknownImage?: string;
};

export type SwitchOutcome = { muted: Muted } & (
  | { ok: true }
  | { ok: false; reason: "bad-address" | "unreachable" | "refused" | "bad-answer"; detail?: string; problem?: Problem }
);

function isHttp(url: string): boolean {
  return URL.canParse(url) && /^https?:$/.test(new URL(url).protocol);
}

const mutedIn = (answer: unknown): Muted => {
  const muted = (answer as { muted?: unknown } | null)?.muted;
  return typeof muted === "boolean" ? muted : null;
};

export async function readMuted({ url = "" }: MicrophoneSettings, timeout = 2_000): Promise<Muted> {
  if (!isHttp(url)) return null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(timeout) });
    return response.ok ? mutedIn(await response.json()) : null;
  } catch {
    return null;
  }
}

/** A refusal can still carry the real state, which is then displayed. */
export async function switchMicrophone({ url = "" }: MicrophoneSettings, timeout = 5_000): Promise<SwitchOutcome> {
  if (!isHttp(url)) return { ok: false, reason: "bad-address", muted: null };
  try {
    const response = await fetch(url, { method: "POST", signal: AbortSignal.timeout(timeout) });
    const answer: unknown = await response.json().catch(() => null);
    const muted = mutedIn(answer);
    if (!response.ok) {
      const problem = parseProblem(answer);
      return { ok: false, reason: "refused", detail: problem?.text ?? `HTTP ${response.status}`, muted, ...(problem && { problem }) };
    }
    return muted === null ? { ok: false, reason: "bad-answer", muted } : { ok: true, muted };
  } catch {
    return { ok: false, reason: "unreachable", muted: null };
  }
}
