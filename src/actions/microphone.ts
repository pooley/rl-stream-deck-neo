import streamDeck, {
  SingletonAction,
  type DidReceiveSettingsEvent,
  type KeyAction,
  type KeyDownEvent,
  type WillAppearEvent,
  type WillDisappearEvent,
} from "@elgato/streamdeck";
import { readPicture } from "../keys/picture.ts";
import { problemPicture, REQUEST_DRAWINGS } from "../keys/problem.ts";
import { language } from "../language.ts";
import type { Stage } from "../intro/stage.ts";
import { MicrophoneDisplay, type Key } from "../microphone/display.ts";
import { readMuted, switchMicrophone, type MicrophoneSettings } from "../microphone/request.ts";

const READ_INTERVAL = 1_000;

interface Watch {
  display: MicrophoneDisplay;
  settings: MicrophoneSettings;
  timer?: NodeJS.Timeout;
  /** Replaced by each read and each press: an older answer is then ignored. */
  turn: object;
  switching: boolean;
}

/** A key that mutes the microphone through a server, and always shows the state this server gives. */
export class MicrophoneAction extends SingletonAction<MicrophoneSettings> {
  override readonly manifestId = "com.pooley.rl-stream-deck-neo.microphone";
  readonly #stage: Stage;
  readonly #watches = new Map<string, Watch>();
  /** Latest call for each key: an earlier one may still be reading its images. */
  readonly #calls = new Map<string, symbol>();

  constructor(stage: Stage) {
    super();
    this.#stage = stage;
  }

  override onWillAppear({ action, payload }: WillAppearEvent<MicrophoneSettings>): void {
    if (!action.isKey()) return;
    this.#stage.enter(action);
    void this.#watch(action, payload.settings);
  }

  override onDidReceiveSettings({ action, payload }: DidReceiveSettingsEvent<MicrophoneSettings>): void {
    if (action.isKey()) void this.#watch(action, payload.settings);
  }

  override onWillDisappear({ action }: WillDisappearEvent<MicrophoneSettings>): void {
    this.#unwatch(action.id);
    this.#stage.leave(action.id);
  }

  override async onKeyDown({ action }: KeyDownEvent<MicrophoneSettings>): Promise<void> {
    const watch = this.#watches.get(action.id);
    if (!watch || watch.switching) return;
    this.#stage.endProblem(action.id);
    clearTimeout(watch.timer);
    const turn = (watch.turn = {});
    watch.switching = true;
    const outcome = await switchMicrophone(watch.settings);
    watch.switching = false;
    // The panel may be closed, or open on another key.
    if (streamDeck.ui.action?.id === action.id) {
      const { problem: _, ...result } = { problem: undefined, ...outcome };
      void streamDeck.ui.sendToPropertyInspector({ type: "outcome", ...result });
    }
    if (!outcome.ok) this.#stage.explain(action.id, problemPicture(outcome.problem ?? REQUEST_DRAWINGS[outcome.reason], language()));
    if (watch.turn !== turn) return;
    void watch.display.show(outcome.muted);
    this.#schedule(watch);
  }

  #unwatch(id: string): void {
    this.#calls.delete(id);
    const watch = this.#watches.get(id);
    if (!watch) return;
    clearTimeout(watch.timer);
    watch.turn = {};
    watch.display.stop();
    this.#watches.delete(id);
  }

  async #watch(action: KeyAction<MicrophoneSettings>, settings: MicrophoneSettings): Promise<void> {
    this.#unwatch(action.id);
    const call = Symbol();
    this.#calls.set(action.id, call);
    const [open, muted, unknown] = await Promise.all(
      [settings.openImage, settings.mutedImage, settings.unknownImage].map(async (path) => (await readPicture(path))?.image),
    );
    if (this.#calls.get(action.id) !== call) return;
    const key: Key = {
      setImage: (image) => this.#stage.setImage(action, image),
      setState: (state) => this.#stage.setState(action, state),
    };
    const display = new MicrophoneDisplay(key, { open, muted, unknown });
    const watch: Watch = { display, settings, turn: {}, switching: false };
    this.#watches.set(action.id, watch);
    // Until the first answer, the key must not show a state left from the last time.
    void watch.display.show(null);
    void this.#read(watch);
  }

  #schedule(watch: Watch): void {
    watch.timer = setTimeout(() => void this.#read(watch), READ_INTERVAL);
  }

  async #read(watch: Watch): Promise<void> {
    const turn = (watch.turn = {});
    const muted = await readMuted(watch.settings);
    if (watch.turn !== turn) return;
    void watch.display.show(muted);
    this.#schedule(watch);
  }
}
