/** Dialogue with the server that controls the microphone. Knows nothing about the Stream Deck SDK. */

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
  | { ok: false; reason: "bad-address" | "unreachable" | "refused" | "bad-answer"; detail?: string }
);

function isHttp(url: string): boolean {
  return URL.canParse(url) && /^https?:$/.test(new URL(url).protocol);
}

async function mutedIn(response: Response): Promise<Muted> {
  const answer = (await response.json().catch(() => null)) as { muted?: unknown } | null;
  return typeof answer?.muted === "boolean" ? answer.muted : null;
}

export async function readMuted({ url = "" }: MicrophoneSettings, timeout = 2_000): Promise<Muted> {
  if (!isHttp(url)) return null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(timeout) });
    return response.ok ? await mutedIn(response) : null;
  } catch {
    return null;
  }
}

/** A refusal can still carry the real state, which is then displayed. */
export async function switchMicrophone({ url = "" }: MicrophoneSettings, timeout = 5_000): Promise<SwitchOutcome> {
  if (!isHttp(url)) return { ok: false, reason: "bad-address", muted: null };
  try {
    const response = await fetch(url, { method: "POST", signal: AbortSignal.timeout(timeout) });
    const muted = await mutedIn(response);
    if (!response.ok) return { ok: false, reason: "refused", detail: `HTTP ${response.status}`, muted };
    return muted === null ? { ok: false, reason: "bad-answer", muted } : { ok: true, muted };
  } catch {
    return { ok: false, reason: "unreachable", muted: null };
  }
}
