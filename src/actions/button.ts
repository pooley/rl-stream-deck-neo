import streamDeck, {
  SingletonAction,
  type DidReceiveSettingsEvent,
  type KeyAction,
  type KeyDownEvent,
  type WillAppearEvent,
  type WillDisappearEvent,
} from "@elgato/streamdeck";
import { StatusFeeds } from "../button/feed.ts";
import { parseProgress, progressImage, type Progress } from "../button/progress.ts";
import { isOn, pick, sendRequest, type ButtonSettings } from "../button/request.ts";

const STATUS_INTERVAL = 3_000;
/** The app accepts up to 10 images per second: one is enough to count seconds. */
const PROGRESS_INTERVAL = 1_000;

/** A key that sends a request, and shows an on/off state when it has an address to read it from. */
export class ButtonAction extends SingletonAction<ButtonSettings> {
  override readonly manifestId = "com.pooley.rl-stream-deck-neo.button";
  readonly #feeds = new StatusFeeds(STATUS_INTERVAL);
  /** One entry per visible key that has a state to follow: the function that stops following it. */
  readonly #watches = new Map<string, () => void>();

  override onWillAppear({ action, payload }: WillAppearEvent<ButtonSettings>): void {
    if (action.isKey()) this.#watch(action, payload.settings);
  }

  override onDidReceiveSettings({ action, payload }: DidReceiveSettingsEvent<ButtonSettings>): void {
    if (action.isKey()) this.#watch(action, payload.settings);
  }

  override onWillDisappear({ action }: WillDisappearEvent<ButtonSettings>): void {
    this.#unwatch(action.id);
  }

  override async onKeyDown({ action, payload }: KeyDownEvent<ButtonSettings>): Promise<void> {
    const outcome = await sendRequest(payload.settings);
    // The panel may be closed, or open on another key.
    if (streamDeck.ui.action?.id === action.id) {
      void streamDeck.ui.sendToPropertyInspector({ type: "outcome", ...outcome });
    }
    await (outcome.ok ? action.showOk() : action.showAlert());
    // Without a state to read again, the key is left alone: a new setState could restart an animated icon.
    // All the keys that share the address are updated together.
    if (payload.settings.statusUrl) void this.#feeds.refresh(payload.settings.statusUrl);
  }

  #unwatch(id: string): void {
    this.#watches.get(id)?.();
    this.#watches.delete(id);
  }

  #watch(action: KeyAction<ButtonSettings>, settings: ButtonSettings): void {
    this.#unwatch(action.id);
    const { statusUrl, progressField } = settings;
    if (!statusUrl) {
      void action.setState(0);
      return;
    }
    let shown: boolean | undefined;
    let progress: Progress | null = null;
    let timer: NodeJS.Timeout | undefined;

    // Back to the icon of the key. Also done at first, in case an earlier countdown was left on it.
    const clear = (): void => {
      clearInterval(timer);
      progress = null;
      void action.setImage(undefined, { state: 1 });
    };
    const draw = (): void => {
      if (!progress) return;
      if (Date.now() < progress.endsAt) {
        void action.setImage(progressImage(progress, Date.now()), { state: 1 });
        return;
      }
      clear();
      // The end of the countdown does not mean the key is off: only the server knows.
      void this.#feeds.refresh(statusUrl);
    };
    const follow = (next: Progress | null): void => {
      // A server a little late to announce the end must not start the countdown again.
      if (next && Date.now() >= next.endsAt) next = null;
      if (next?.startedAt === progress?.startedAt && next?.endsAt === progress?.endsAt) return;
      if (progress) clear();
      if (!next) return;
      progress = next;
      draw();
      timer = setInterval(draw, PROGRESS_INTERVAL);
    };

    if (progressField) clear();
    const stop = this.#feeds.listen(statusUrl, (answer) => {
      const on = isOn(answer, settings);
      if (progressField) follow(on ? parseProgress(pick(answer, progressField)) : null);
      if (on !== shown) void action.setState(on ? 1 : 0);
      shown = on;
    });
    this.#watches.set(action.id, () => {
      stop();
      if (progress) clear();
    });
  }
}
