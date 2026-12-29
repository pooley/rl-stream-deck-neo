import streamDeck, { SingletonAction, type WillAppearEvent } from "@elgato/streamdeck";
import { ALERT_FRAME } from "../render/alert.ts";
import { buildFeedback, type Display, type Feedback } from "../render/feedback.ts";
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
  #sent = "";

  constructor(getDisplay: () => Display) {
    super();
    this.#getDisplay = getDisplay;
  }

  override async onWillAppear({ action }: WillAppearEvent): Promise<void> {
    if (!action.isNeoInfobar()) return;
    // The new copy may show something newer than the others: the next refresh must reach them all.
    this.#sent = "";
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
      const content = JSON.stringify(feedback);
      if (content === this.#sent) return;
      this.#sent = content;
      for (const visible of this.actions) {
        if (visible.isNeoInfobar()) void visible.setFeedback(feedback);
      }
    }, MIN_INTERVAL);
  }

  /** Nothing new comes from the provider during an activity, an alert or the intro: the animation, then the return to the MMR, are up to us. */
  #followCountdown(): void {
    clearTimeout(this.#countdown);
    const { kind } = this.#getDisplay();
    if ((kind !== "activity" && kind !== "alert" && kind !== "intro") || [...this.actions].length === 0) return;
    const frame = kind === "activity" ? ACTIVITY_FRAME : kind === "alert" ? ALERT_FRAME : MIN_INTERVAL;
    this.#countdown = setTimeout(() => this.refresh(), frame - MIN_INTERVAL);
  }

  #feedback(): Feedback {
    const language = streamDeck.info.application.language === "fr" ? "fr" : "en";
    return withDataUris(buildFeedback(this.#getDisplay(), language));
  }
}
