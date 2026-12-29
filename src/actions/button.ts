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
import type { Stage } from "../intro/stage.ts";
import { readFrames, readPicture, withProgress } from "../keys/picture.ts";
import { problemPicture, REQUEST_DRAWINGS } from "../keys/problem.ts";
import { language } from "../language.ts";

const STATUS_INTERVAL = 3_000;
/** The app accepts up to 10 images per second: one is enough to count seconds. */
const PROGRESS_INTERVAL = 1_000;
/** Of a folder of images: the most the app accepts. */
const FRAME_INTERVAL = 100;

/** A key that sends a request, and shows an on/off state when it has an address to read it from. */
export class ButtonAction extends SingletonAction<ButtonSettings> {
  override readonly manifestId = "com.pooley.rl-stream-deck-neo.button";
  readonly #stage: Stage;
  readonly #feeds = new StatusFeeds(STATUS_INTERVAL);
  /** One entry per visible key that has a state to follow: the function that stops following it. */
  readonly #watches = new Map<string, () => void>();
  /** Latest call for each key: an earlier one may still be reading its images. */
  readonly #calls = new Map<string, symbol>();

  constructor(stage: Stage) {
    super();
    this.#stage = stage;
  }

  override onWillAppear({ action, payload }: WillAppearEvent<ButtonSettings>): void {
    if (!action.isKey()) return;
    this.#stage.enter(action);
    void this.#watch(action, payload.settings);
  }

  override onDidReceiveSettings({ action, payload }: DidReceiveSettingsEvent<ButtonSettings>): void {
    if (action.isKey()) void this.#watch(action, payload.settings);
  }

  override onWillDisappear({ action }: WillDisappearEvent<ButtonSettings>): void {
    this.#unwatch(action.id);
    this.#stage.leave(action.id);
  }

  override async onKeyDown({ action, payload }: KeyDownEvent<ButtonSettings>): Promise<void> {
    this.#stage.endProblem(action.id);
    const outcome = await sendRequest(payload.settings);
    // The panel may be closed, or open on another key.
    if (streamDeck.ui.action?.id === action.id) {
      const { problem: _, ...result } = { problem: undefined, ...outcome };
      void streamDeck.ui.sendToPropertyInspector({ type: "outcome", ...result });
    }
    if (outcome.ok) await action.showOk();
    else this.#stage.explain(action.id, problemPicture(outcome.problem ?? REQUEST_DRAWINGS[outcome.reason], language()));
    // Without a state to read again, the key is left alone: a new setState could restart an animated icon.
    // All the keys that share the address are updated together.
    if (payload.settings.statusUrl) void this.#feeds.refresh(payload.settings.statusUrl);
  }

  #unwatch(id: string): void {
    this.#calls.delete(id);
    this.#watches.get(id)?.();
    this.#watches.delete(id);
  }

  async #watch(action: KeyAction<ButtonSettings>, settings: ButtonSettings): Promise<void> {
    this.#unwatch(action.id);
    const { statusUrl, progressField } = settings;
    const call = Symbol();
    this.#calls.set(action.id, call);
    const [frames, picture] = await Promise.all([readFrames(settings.offImage), readPicture(settings.onImage)]);
    if (this.#calls.get(action.id) !== call) return;
    // Without a file, back to the icon of the key: a path may have just been removed.
    void this.#stage.setImage(action, frames[0], { state: 0 });
    let shown: boolean | undefined;
    let loop: NodeJS.Timeout | undefined;
    if (frames.length > 1) {
      let frame = 0;
      loop = setInterval(() => {
        // Starts again from the first image each time the key goes off.
        frame = shown ? -1 : (frame + 1) % frames.length;
        if (!shown) void this.#stage.setImage(action, frames[frame], { state: 0 });
      }, FRAME_INTERVAL);
    }
    if (!statusUrl) {
      void this.#stage.setState(action, 0);
      this.#watches.set(action.id, () => clearInterval(loop));
      return;
    }
    let progress: Progress | null = null;
    let timer: NodeJS.Timeout | undefined;

    // Back to the icon of the key. Also done at first, in case an earlier countdown was left on it.
    const clear = (): void => {
      clearInterval(timer);
      progress = null;
      void this.#stage.setImage(action, picture?.image, { state: 1 });
    };
    const draw = (): void => {
      if (!progress) return;
      if (Date.now() < progress.endsAt) {
        const now = Date.now();
        void this.#stage.setImage(action, picture ? withProgress(picture, progress, now) : progressImage(progress, now), { state: 1 });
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

    clear();
    const stop = this.#feeds.listen(statusUrl, (answer) => {
      const on = isOn(answer, settings);
      if (progressField) follow(on ? parseProgress(pick(answer, progressField)) : null);
      if (on !== shown) void this.#stage.setState(action, on ? 1 : 0);
      shown = on;
    });
    this.#watches.set(action.id, () => {
      stop();
      clearInterval(loop);
      if (progress) clear();
    });
  }
}
