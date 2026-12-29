import streamDeck, {
  SingletonAction,
  type DidReceiveSettingsEvent,
  type KeyAction,
  type KeyDownEvent,
  type KeyUpEvent,
  type WillAppearEvent,
  type WillDisappearEvent,
} from "@elgato/streamdeck";
import { StatusFeeds } from "../button/feed.ts";
import { parseProgress, progressImage, type Progress } from "../button/progress.ts";
import { isOn, longRequest, pick, sendRequest, type ButtonSettings } from "../button/request.ts";
import type { Stage } from "../intro/stage.ts";
import { readFrames, readPicture, withProgress } from "../keys/picture.ts";
import { problemPicture, REQUEST_DRAWINGS } from "../keys/problem.ts";
import { language } from "../language.ts";

const STATUS_INTERVAL = 3_000;
/** The app accepts up to 10 images per second: one is enough to count seconds. */
const PROGRESS_INTERVAL = 1_000;
/** Of a folder of images: the most the app accepts. */
const FRAME_INTERVAL = 100;
/** How long a key without a state stays lit after a request that succeeded. */
const CONFIRM_TIME = 1_000;
/** From here on, the key is held: its second request leaves without waiting for the finger. */
const HOLD_TIME = 500;

/** What the key shows: off, on, or its second state. */
type Shown = "off" | "on" | "long";

/** A key that sends a request, and shows an on/off state when it has an address to read it from. */
export class ButtonAction extends SingletonAction<ButtonSettings> {
  override readonly manifestId = "com.pooley.rl-stream-deck-neo.button";
  readonly #stage: Stage;
  readonly #feeds = new StatusFeeds(STATUS_INTERVAL);
  /** One entry per visible key that has a state to follow: the function that stops following it. */
  readonly #watches = new Map<string, () => void>();
  /** Latest call for each key: an earlier one may still be reading its images. */
  readonly #calls = new Map<string, symbol>();
  /** Keys lit for a moment by their last press. */
  readonly #confirmed = new Map<string, NodeJS.Timeout>();
  /** Keys pressed right now that have a second request. */
  readonly #held = new Map<string, NodeJS.Timeout>();
  /** Dresses the lit side of each visible key for one of its states. */
  readonly #dress = new Map<string, (shown: Shown) => void>();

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
    this.#release(action.id);
    this.#unwatch(action.id);
    this.#stage.leave(action.id);
  }

  override async onKeyDown({ action, payload }: KeyDownEvent<ButtonSettings>): Promise<void> {
    const { settings } = payload;
    const long = longRequest(settings);
    if (!long) return this.#send(action, settings, settings, "on");
    // Two requests on one key: the short one has to wait for the finger to leave.
    this.#release(action.id);
    const hold = setTimeout(() => {
      this.#held.delete(action.id);
      void this.#send(action, settings, long, "long");
    }, HOLD_TIME);
    this.#held.set(action.id, hold);
  }

  override async onKeyUp({ action, payload }: KeyUpEvent<ButtonSettings>): Promise<void> {
    if (this.#release(action.id)) await this.#send(action, payload.settings, payload.settings, "on");
  }

  /** @returns whether the key was pressed, and not long enough to be held */
  #release(id: string): boolean {
    clearTimeout(this.#held.get(id));
    return this.#held.delete(id);
  }

  async #send(action: KeyAction<ButtonSettings>, settings: ButtonSettings, request: ButtonSettings, asked: "on" | "long"): Promise<void> {
    this.#stage.endProblem(action.id);
    const outcome = await sendRequest(request);
    // The panel may be closed, or open on another key.
    if (streamDeck.ui.action?.id === action.id) {
      const { problem: _, ...result } = { problem: undefined, ...outcome };
      void streamDeck.ui.sendToPropertyInspector({ type: "outcome", ...result });
    }
    if (!outcome.ok) this.#stage.explain(action.id, problemPicture(outcome.problem ?? REQUEST_DRAWINGS[outcome.reason], language()));
    // The color of the key says that it worked, never the check mark of the app. All the keys that share the address are
    // updated together.
    if (settings.statusUrl) void this.#feeds.refresh(settings.statusUrl);
    else if (outcome.ok) this.#confirm(action, asked);
  }

  /** Without a state to read, the key lights up for a moment. */
  #confirm(action: KeyAction<ButtonSettings>, asked: "on" | "long"): void {
    // The key may have left the screen during the request.
    if (!this.#watches.has(action.id)) return;
    clearTimeout(this.#confirmed.get(action.id));
    this.#dress.get(action.id)?.(asked);
    void this.#stage.setState(action, 1);
    this.#confirmed.set(action.id, setTimeout(() => void this.#stage.setState(action, 0), CONFIRM_TIME));
  }

  #unwatch(id: string): void {
    clearTimeout(this.#confirmed.get(id));
    this.#confirmed.delete(id);
    this.#dress.delete(id);
    this.#calls.delete(id);
    this.#watches.get(id)?.();
    this.#watches.delete(id);
  }

  async #watch(action: KeyAction<ButtonSettings>, settings: ButtonSettings): Promise<void> {
    this.#unwatch(action.id);
    const { statusUrl, progressField, longField } = settings;
    const call = Symbol();
    this.#calls.set(action.id, call);
    const [frames, picture, longPicture] = await Promise.all([
      readFrames(settings.offImage),
      readPicture(settings.onImage),
      readPicture(settings.longImage),
    ]);
    if (this.#calls.get(action.id) !== call) return;
    // Without a file, back to the icon of the key: a path may have just been removed.
    void this.#stage.setImage(action, frames[0], { state: 0 });
    // The app knows two states only: the second state of the key is its lit side with another image.
    const dress = (next: Shown): void => void this.#stage.setImage(action, (next === "long" ? longPicture : picture)?.image, { state: 1 });
    dress("on");
    this.#dress.set(action.id, dress);
    let shown: Shown | undefined;
    let loop: NodeJS.Timeout | undefined;
    if (frames.length > 1) {
      let frame = 0;
      loop = setInterval(() => {
        // Starts again from the first image each time the key goes off.
        const lit = shown === "on" || shown === "long";
        frame = lit ? -1 : (frame + 1) % frames.length;
        if (!lit) void this.#stage.setImage(action, frames[frame], { state: 0 });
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
      dress(shown ?? "on");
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
      const next = isOn(answer, settings) ? "on" : longField && isOn(answer, { statusField: longField }) ? "long" : "off";
      const before = shown;
      shown = next;
      if (next !== before && (next === "long" || before === "long")) dress(next);
      if (progressField) follow(next === "on" ? parseProgress(pick(answer, progressField)) : null);
      if (next !== before) void this.#stage.setState(action, next === "off" ? 0 : 1);
    });
    this.#watches.set(action.id, () => {
      stop();
      clearInterval(loop);
      if (progress) clear();
    });
  }
}
