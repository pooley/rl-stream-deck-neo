import streamDeck, { SingletonAction, type WillAppearEvent } from "@elgato/streamdeck";
import { buildFeedback, type Display, type Feedback } from "../render/feedback.ts";

const LAYOUT = "layouts/infobar.json";
/** Elgato recommends 10 updates per second at most. */
const MIN_INTERVAL = 100;

/** The only code that talks to the Infobar. Every visible copy shows the same thing. */
export class InfobarAction extends SingletonAction {
  override readonly manifestId = "com.pooley.rl-stream-deck-neo.mmr";
  readonly #getDisplay: () => Display;
  #timer: NodeJS.Timeout | undefined;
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
  }

  /** Redraws soon. Calls that come close together are merged. */
  refresh(): void {
    this.#timer ??= setTimeout(() => {
      this.#timer = undefined;
      const feedback = this.#feedback();
      const content = JSON.stringify(feedback);
      if (content === this.#sent) return;
      this.#sent = content;
      for (const visible of this.actions) {
        if (visible.isNeoInfobar()) void visible.setFeedback(feedback);
      }
    }, MIN_INTERVAL);
  }

  #feedback(): Feedback {
    const language = streamDeck.info.application.language === "fr" ? "fr" : "en";
    return buildFeedback(this.#getDisplay(), language);
  }
}
