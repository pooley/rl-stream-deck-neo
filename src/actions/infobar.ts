import { isDeepStrictEqual } from "node:util";
import { SingletonAction, type WillAppearEvent } from "@elgato/streamdeck";
import { language } from "../language.ts";
import { ALERT_FRAME } from "../render/alert.ts";
import { buildFeedback, type Display, type Feedback, type ItemKey } from "../render/feedback.ts";
import { SESSION_TURN } from "../render/mmr.ts";
import { ACTIVITY_FRAME } from "../state/monitor.ts";

const LAYOUT = "layouts/infobar.json";
/** Elgato recommends 10 updates per second at most. */
const MIN_INTERVAL = 100;

/**
 * The app refuses the drawings as plain SVG text, and drops all the items that follow the first refused one: they are
 * sent as data URIs, like the images of the keys.
 */
export function withDataUris(feedback: Feedback): Feedback {
  return Object.fromEntries(
    Object.entries(feedback).map(([key, item]) => [
      key,
      item.enabled && item.value.startsWith("<svg")
        ? { ...item, value: `data:image/svg+xml;base64,${Buffer.from(item.value).toString("base64")}` }
        : item,
    ]),
  ) as Feedback;
}

/** The only code that talks to the Infobar. Every visible copy shows the same thing. */
export class InfobarAction extends SingletonAction {
  override readonly manifestId = "com.pooley.rl-stream-deck-neo.mmr";
  readonly #getDisplay: () => Display;
  #timer: NodeJS.Timeout | undefined;
  #countdown: NodeJS.Timeout | undefined;
  /** What every copy shows, null when they may differ. */
  #sent: Feedback | null = null;

  constructor(getDisplay: () => Display) {
    super();
    this.#getDisplay = getDisplay;
  }

  override async onWillAppear({ action }: WillAppearEvent): Promise<void> {
    if (!action.isNeoInfobar()) return;
    // The new copy may show something newer than the others: the next refresh must reach them all.
    this.#sent = null;
    await action.setFeedbackLayout(LAYOUT);
    await action.setFeedback(this.#feedback());
    this.#followCountdown();
  }

  /** Redraws soon. Calls that come close together are merged. */
  refresh(): void {
    this.#timer ??= setTimeout(() => {
      this.#timer = undefined;
      this.#followCountdown();
      const feedback = this.#feedback();
      // Only what has changed: the emblem alone can weigh a megabyte, and an alert is redrawn ten times per second.
      const sent = this.#sent;
      const changes = Object.entries(feedback).filter(([key, item]) => !sent || !isDeepStrictEqual(item, sent[key as ItemKey]));
      if (changes.length === 0) return;
      this.#sent = feedback;
      for (const visible of this.actions) {
        if (visible.isNeoInfobar()) void visible.setFeedback(Object.fromEntries(changes) as Partial<Feedback>);
      }
    }, MIN_INTERVAL);
  }

  /** Nothing new comes from the provider during an activity, an alert, the session or the intro: the animation, then the return to the MMR, are up to us. */
  #followCountdown(): void {
    clearTimeout(this.#countdown);
    const display = this.#getDisplay();
    const { kind } = display;
    if (kind === "message" || [...this.actions].length === 0) return;
    let frame = kind === "alert" ? ALERT_FRAME : kind === "activity" ? ACTIVITY_FRAME : MIN_INTERVAL;
    if (kind === "snapshot") {
      if (typeof display.sessionIn !== "number") return;
      frame = display.sessionIn;
    }
    // Between its two transitions, the session does not move.
    if (kind === "session" && display.elapsed >= SESSION_TURN && display.timeLeft > SESSION_TURN) frame = display.timeLeft - SESSION_TURN;
    this.#countdown = setTimeout(() => this.refresh(), Math.max(0, frame - MIN_INTERVAL));
  }

  #feedback(): Feedback {
    return withDataUris(buildFeedback(this.#getDisplay(), language()));
  }
}
