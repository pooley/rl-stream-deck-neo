import type { Emblem } from "../emblems/folder.ts";
import type { RankId } from "../protocol/ranks.ts";
import {
  hasConsistentHistory, parseExtras, parseSnapshot,
  type Alert, type Activity, type Extras, type ExtrasResult, type ParseResult, type Snapshot,
} from "../protocol/snapshot.ts";
import type { Display } from "../render/feedback.ts";
import type { Source, SourceProblem } from "../sources/source.ts";

/** Between two drawings of an activity, in milliseconds. */
export const ACTIVITY_FRAME = 250;

/** The new MMR shows first, then the session. */
const SESSION_DELAY = 4_000;
export const SESSION_SECONDS = 10;
/** Time for the shape of an alert to hide what was there. */
const ALERT_CROSSING = 1_000;

type UsualDisplay = Extract<Display, { kind: "activity" | "snapshot" | "message" }>;

/** A shorter cut is a hiccup, not a provider that starts. */
const MIN_OFFLINE = 5_000;

/** Time without the provider before the display says it: a restart or a hiccup must not blink. */
export const CUT_DELAY = 3_000;

export type Link = "none" | "connecting" | "connected" | "lost";

/** Names chosen in the settings, for the activities. */
export interface Names {
  streamer?: string;
  points?: string;
}

/** "Points / Voice effect" and "STREAMER → Robot voice": what comes first is replaced, other texts stay as they are. */
export function withNames(activity: Activity, { streamer, points }: Names): Activity {
  const rename = (text: string | null, separator: string, name = ""): string | null => {
    const end = text?.indexOf(separator) ?? -1;
    return name.trim() && end > 0 ? name.trim() + text!.slice(end) : text;
  };
  return { ...activity, title: rename(activity.title, " / ", points), detail: rename(activity.detail, " → ", streamer) };
}

/** One more value in the history of the session. */
function isNewMatch(before: Snapshot, after: Snapshot): boolean {
  return (
    after.session.history.length > 1 &&
    hasConsistentHistory(after) &&
    before.session.history.join() !== after.session.history.join()
  );
}

/** State of the program that only sends alerts and activities, for the settings panel. */
export interface ProgramStatus {
  link: Link;
  problem: SourceProblem | null;
  /** Why its last message was refused. */
  refusal: string | null;
}

/**
 * Follows one source and says what the Infobar must display. A second source, the program, can send the alerts and the
 * activities when the first one only knows the MMR.
 */
export class Monitor {
  readonly #onChange: () => void;
  readonly #onProviderStart: () => void;
  /** Start of the current cut, or of the wait for the first message. */
  #offlineSince: number | null = null;
  #source: Source | null = null;
  #emblems: Record<RankId, Emblem> | null = null;
  #snapshot: Snapshot | null = null;
  #lastResult: ParseResult | null = null;
  #program: Source | null = null;
  #programStatus: ProgramStatus = { link: "none", problem: null, refusal: null };
  #activity: Activity | null = null;
  /** The provider has been away for long enough to say it. */
  #lost = false;
  #cut: NodeJS.Timeout | null = null;
  #link: Link = "none";
  /** Why nothing came yet from this source. */
  #problem: SourceProblem | null = null;
  /** Ids of the alerts in the last message: already shown or waiting. */
  #knownAlerts = new Set<string>();
  #waiting: Alert[] = [];
  #alert: { alert: Alert; startedAt: number } | null = null;
  #sessionTime = SESSION_SECONDS * 1000;
  #names: Names = {};
  /** When the session shows, after the last match. */
  #sessionAt: number | null = null;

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

  /** Why nothing came yet, for the settings panel. */
  get problem(): SourceProblem | null {
    return this.#problem;
  }

  setEmblems(emblems: Record<RankId, Emblem> | null): void {
    this.#emblems = emblems;
    this.#onChange();
  }

  /** @param sessionSeconds how long the session shows after each match, 0 when the MMR and its graph share one page */
  setView(sessionSeconds: number): void {
    this.#sessionTime = sessionSeconds * 1000;
    if (sessionSeconds === 0) this.#sessionAt = null;
    this.#onChange();
  }

  setNames(names: Names): void {
    this.#names = names;
    this.#onChange();
  }

  get programStatus(): ProgramStatus {
    return this.#programStatus;
  }

  /**
   * Changes source and forgets everything about the previous one.
   * @param program sends the alerts and the activities in place of the source
   */
  setSource(source: Source | null, program: Source | null = null): void {
    this.#source?.stop();
    this.#program?.stop();
    this.#source = source;
    this.#program = program;
    this.#programStatus = { link: program ? "connecting" : "none", problem: null, refusal: null };
    this.#activity = null;
    this.#snapshot = null;
    this.#lastResult = null;
    this.#knownAlerts.clear();
    this.#waiting = [];
    this.#alert = null;
    this.#sessionAt = null;
    this.#endCut();
    this.#problem = null;
    this.#link = source ? "connecting" : "none";
    this.#offlineSince = source ? performance.now() : null;
    source?.start({
      onMessage: (text) => this.#receive(text),
      onDown: () => {
        this.#cut ??= setTimeout(() => {
          this.#lost = true;
          this.#onChange();
        }, CUT_DELAY).unref();
        this.#link = "lost";
        if (!this.#program) this.#offlineSince ??= performance.now();
        if (!this.#lastResult) this.#problem ??= "unreachable";
        this.#onChange();
      },
      onFailure: (problem) => {
        if (this.#lastResult || problem === this.#problem) return;
        this.#problem = problem;
        this.#onChange();
      },
    });
    program?.start({
      onMessage: (text) => {
        const result: ExtrasResult = parseExtras(text);
        this.#programStatus = { link: "connected", problem: null, refusal: result.ok ? null : result.message };
        if (result.ok) this.#receiveExtras(result.extras);
        this.#onChange();
      },
      onDown: () => {
        this.#offlineSince ??= performance.now();
        this.#programStatus = { ...this.#programStatus, link: "lost" };
        this.#onChange();
      },
      onFailure: (problem) => {
        const { link } = this.#programStatus;
        if (link === "connected" || problem === this.#programStatus.problem) return;
        this.#programStatus = { ...this.#programStatus, problem };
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
    // Without any MMR yet, only the program can have something to show.
    if (!this.#snapshot && !this.#program) return this.#reason();
    const now = Date.now();
    const current = this.#currentAlert(now);
    const under = this.#withSession(this.#withoutAlert(this.#snapshot, now), now, current?.startedAt ?? null);
    return current ? { kind: "alert", alert: current.alert, elapsed: now - current.startedAt, under } : under;
  }

  /** Why there is no MMR. */
  #reason(): Extract<Display, { kind: "message" }> {
    return { kind: "message", id: this.#lastResult ? "invalid-data" : (this.#problem ?? "connecting") };
  }

  /** Alert on screen. When it ends, the next one starts: raids first, then in order of arrival. */
  #currentAlert(now: number): { alert: Alert; startedAt: number } | null {
    if (this.#alert && now < this.#alert.startedAt + this.#alert.alert.seconds * 1000) return this.#alert;
    const raid = this.#waiting.findIndex(({ type }) => type === "raid");
    const [next] = this.#waiting.splice(Math.max(raid, 0), 1);
    this.#alert = next ? { alert: next, startedAt: now } : null;
    return this.#alert;
  }

  /** Lays the session over the MMR when its time has come. An alert or an activity comes first: the session starts over after it. */
  #withSession(usual: UsualDisplay, now: number, alertAt: number | null): UsualDisplay | Extract<Display, { kind: "session" }> {
    if (this.#sessionAt === null || this.#lost || usual.kind === "message") return usual;
    // An alert crosses the session as it was, then hides it.
    const crossed = alertAt !== null && now - alertAt < ALERT_CROSSING;
    if (usual.kind === "activity" || (alertAt !== null && !crossed)) {
      this.#sessionAt = Math.max(this.#sessionAt, now);
      return usual;
    }
    const elapsed = (crossed ? alertAt : now) - this.#sessionAt;
    if (elapsed < 0) return { ...usual, sessionIn: -elapsed };
    if (elapsed < this.#sessionTime) return { kind: "session", elapsed, timeLeft: this.#sessionTime - elapsed, under: usual };
    this.#sessionAt = null;
    return usual;
  }

  /** The activity while it lasts, otherwise the MMR. */
  #withoutAlert(snapshot: Snapshot | null, now: number): UsualDisplay {
    const activity = this.#activity;
    if (activity && activity.endsAt > now) {
      return {
        kind: "activity",
        activity: withNames(activity, this.#names),
        // Limited to the full duration, for a provider whose clock is a little ahead.
        timeLeft: Math.min(activity.endsAt - now, activity.endsAt - activity.startedAt),
        frame: Math.floor(now / ACTIVITY_FRAME),
        rank: snapshot?.rank?.id ?? "unranked",
      };
    }
    if (!snapshot) return this.#reason();
    const emblem = snapshot.rank && this.#emblems?.[snapshot.rank.id];
    return {
      kind: "snapshot",
      snapshot,
      emblem: emblem?.status === "found" ? emblem.dataUri : null,
      linkLost: this.#lost,
      condensed: this.#sessionTime === 0,
    };
  }

  #endCut(): void {
    if (this.#cut) clearTimeout(this.#cut);
    this.#cut = null;
    this.#lost = false;
  }

  #receive(text: string): void {
    this.#link = "connected";
    this.#problem = null;
    this.#lastResult = parseSnapshot(text);
    if (this.#lastResult.ok) {
      const next = this.#lastResult.snapshot;
      if (this.#snapshot?.account !== next.account || this.#snapshot.playlist !== next.playlist) this.#sessionAt = null;
      else if (this.#sessionTime > 0 && isNewMatch(this.#snapshot, next)) this.#sessionAt = Date.now() + SESSION_DELAY;
      this.#snapshot = this.#lastResult.snapshot;
      this.#endCut();
      if (!this.#program) this.#receiveExtras(next);
    }
    this.#onChange();
  }

  #receiveExtras({ activity, alerts }: Extras): void {
    const absent = this.#offlineSince !== null && performance.now() - this.#offlineSince >= MIN_OFFLINE;
    this.#offlineSince = null;
    if (absent) this.#onProviderStart();
    this.#activity = activity;
    this.#waiting.push(...alerts.filter(({ id }) => !this.#knownAlerts.has(id)));
    this.#knownAlerts = new Set(alerts.map(({ id }) => id));
  }
}
