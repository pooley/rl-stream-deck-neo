import type { Emblem } from "../emblems/folder.ts";
import type { RankId } from "../protocol/ranks.ts";
import { parseSnapshot, type Alert, type ParseResult, type Snapshot } from "../protocol/snapshot.ts";
import type { Display } from "../render/feedback.ts";
import type { Source } from "../sources/source.ts";

/** Between two drawings of an activity, in milliseconds. */
export const ACTIVITY_FRAME = 250;

/** A shorter cut is a hiccup, not a provider that starts. */
const MIN_OFFLINE = 5_000;

export type Link = "none" | "connecting" | "connected" | "lost";

/** Follows one source and says what the Infobar must display. */
export class Monitor {
  readonly #onChange: () => void;
  readonly #onProviderStart: () => void;
  /** Start of the current cut, or of the wait for the first message. */
  #offlineSince: number | null = null;
  #source: Source | null = null;
  #emblems: Record<RankId, Emblem> | null = null;
  #snapshot: Snapshot | null = null;
  #lastResult: ParseResult | null = null;
  /** The last valid message came through the current connection. */
  #live = false;
  #link: Link = "none";
  /** Ids of the alerts in the last message: already shown or waiting. */
  #knownAlerts = new Set<string>();
  #waiting: Alert[] = [];
  #alert: { alert: Alert; startedAt: number } | null = null;

  /** @param onProviderStart called at the first valid message after a real absence, not when the provider was already there */
  constructor(onChange: () => void, onProviderStart: () => void = () => {}) {
    this.#onChange = onChange;
    this.#onProviderStart = onProviderStart;
  }

  /** Result of the last message, for the settings panel. */
  get lastResult(): ParseResult | null {
    return this.#lastResult;
  }

  /** State of the connection, for the settings panel. */
  get link(): Link {
    return this.#link;
  }

  setEmblems(emblems: Record<RankId, Emblem> | null): void {
    this.#emblems = emblems;
    this.#onChange();
  }

  /** Changes source and forgets everything about the previous one. */
  setSource(source: Source | null): void {
    this.#source?.stop();
    this.#source = source;
    this.#snapshot = null;
    this.#lastResult = null;
    this.#knownAlerts.clear();
    this.#waiting = [];
    this.#alert = null;
    this.#live = false;
    this.#link = source ? "connecting" : "none";
    this.#offlineSince = source ? performance.now() : null;
    source?.start({
      onMessage: (text) => this.#receive(text),
      onDown: () => {
        this.#live = false;
        this.#link = "lost";
        this.#offlineSince ??= performance.now();
        this.#onChange();
      },
    });
    this.#onChange();
  }

  get display(): Display {
    if (!this.#source) return { kind: "message", id: "no-source" };
    const result = this.#lastResult;
    if (result && !result.ok && result.code === "incompatible-version") {
      return { kind: "message", id: "incompatible" };
    }
    if (!this.#snapshot) {
      return { kind: "message", id: result ? "invalid-data" : "connecting" };
    }
    const now = Date.now();
    const under = this.#withoutAlert(this.#snapshot, now);
    const current = this.#currentAlert(now);
    return current ? { kind: "alert", alert: current.alert, elapsed: now - current.startedAt, under } : under;
  }

  /** Alert on screen. When it ends, the next one starts: raids first, then in order of arrival. */
  #currentAlert(now: number): { alert: Alert; startedAt: number } | null {
    if (this.#alert && now < this.#alert.startedAt + this.#alert.alert.seconds * 1000) return this.#alert;
    const raid = this.#waiting.findIndex(({ type }) => type === "raid");
    const [next] = this.#waiting.splice(Math.max(raid, 0), 1);
    this.#alert = next ? { alert: next, startedAt: now } : null;
    return this.#alert;
  }

  /** The activity while it lasts, otherwise the MMR. */
  #withoutAlert(snapshot: Snapshot, now: number): Exclude<Display, { kind: "alert" | "intro" }> {
    const { activity } = snapshot;
    if (activity && activity.endsAt > now) {
      return {
        kind: "activity",
        activity,
        // Limited to the full duration, for a provider whose clock is a little ahead.
        timeLeft: Math.min(activity.endsAt - now, activity.endsAt - activity.startedAt),
        frame: Math.floor(now / ACTIVITY_FRAME),
        rank: snapshot.rank?.id ?? "unranked",
      };
    }
    const emblem = snapshot.rank && this.#emblems?.[snapshot.rank.id];
    return {
      kind: "snapshot",
      snapshot,
      emblem: emblem?.status === "found" ? emblem.dataUri : null,
      linkLost: !this.#live,
    };
  }

  #receive(text: string): void {
    this.#link = "connected";
    this.#lastResult = parseSnapshot(text);
    if (this.#lastResult.ok) {
      this.#snapshot = this.#lastResult.snapshot;
      this.#live = true;
      const absent = this.#offlineSince !== null && performance.now() - this.#offlineSince >= MIN_OFFLINE;
      this.#offlineSince = null;
      if (absent) this.#onProviderStart();
      const { alerts } = this.#snapshot;
      this.#waiting.push(...alerts.filter(({ id }) => !this.#knownAlerts.has(id)));
      this.#knownAlerts = new Set(alerts.map(({ id }) => id));
    }
    this.#onChange();
  }
}
