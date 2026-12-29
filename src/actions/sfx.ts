import streamDeck, {
  SingletonAction,
  type DidReceiveSettingsEvent,
  type KeyAction,
  type KeyDownEvent,
  type WillAppearEvent,
  type WillDisappearEvent,
} from "@elgato/streamdeck";
import type { Stage } from "../intro/stage.ts";
import { readPicture } from "../keys/picture.ts";
import { problemPicture } from "../keys/problem.ts";
import { language } from "../language.ts";
import { draw, listSounds } from "../sfx/folder.ts";
import type { SfxProblem } from "../sfx/check.ts";
import { ObsError, type ObsSettings } from "../sfx/obs.ts";
import { Player } from "../sfx/player.ts";
import { SFX_DRAWINGS } from "../sfx/problem.ts";

export type SfxSettings = {
  folder?: string;
  /** Image files shown at rest, and as long as the sound lasts. */
  offImage?: string;
  onImage?: string;
};

/** A key that plays a random sound of a folder through OBS, and lights up as long as it lasts. */
export class SfxAction extends SingletonAction<SfxSettings> {
  override readonly manifestId = "com.pooley.rl-stream-deck-neo.sfx";
  readonly #player = new Player();
  readonly #stage: Stage;
  readonly #obs: () => ObsSettings;
  /** Last sound of each folder. */
  readonly #previous = new Map<string, string>();
  /** Latest call for each key: an earlier one may still be reading its images. */
  readonly #calls = new Map<string, symbol>();

  constructor(stage: Stage, obs: () => ObsSettings) {
    super();
    this.#stage = stage;
    this.#obs = obs;
  }

  override onWillAppear({ action, payload }: WillAppearEvent<SfxSettings>): void {
    if (!action.isKey()) return;
    this.#stage.enter(action);
    // In case the key was left lit the last time.
    void this.#stage.setState(action, 0);
    void this.#dress(action, payload.settings);
  }

  override onDidReceiveSettings({ action, payload }: DidReceiveSettingsEvent<SfxSettings>): void {
    if (action.isKey()) void this.#dress(action, payload.settings);
  }

  override onWillDisappear({ action }: WillDisappearEvent<SfxSettings>): void {
    this.#calls.delete(action.id);
    this.#stage.leave(action.id);
  }

  override async onKeyDown({ action, payload }: KeyDownEvent<SfxSettings>): Promise<void> {
    this.#stage.endProblem(action.id);
    const problem = await this.#play(payload.settings, (on) => void this.#stage.setState(action, on ? 1 : 0));
    if (problem) this.#stage.explain(action.id, problemPicture(SFX_DRAWINGS[problem], language()));
    // The panel may be closed, or open on another key.
    if (streamDeck.ui.action?.id === action.id) {
      void streamDeck.ui.sendToPropertyInspector({ type: "outcome", problem });
    }
  }

  /** Without a file, the key goes back to its own icon. */
  async #dress(action: KeyAction<SfxSettings>, { offImage, onImage }: SfxSettings): Promise<void> {
    const call = Symbol();
    this.#calls.set(action.id, call);
    const [off, on] = await Promise.all([readPicture(offImage), readPicture(onImage)]);
    if (this.#calls.get(action.id) !== call) return;
    void this.#stage.setImage(action, off?.image, { state: 0 });
    void this.#stage.setImage(action, on?.image, { state: 1 });
  }

  /** @returns the reason of the failure, or `null` */
  async #play({ folder }: SfxSettings, light: (on: boolean) => void): Promise<SfxProblem | null> {
    if (!folder) return "no-folder";
    const sounds = await listSounds(folder).catch(() => null);
    if (!sounds) return "bad-folder";
    const sound = draw(sounds, this.#previous.get(folder));
    if (!sound) return "empty-folder";
    this.#previous.set(folder, sound);
    try {
      await this.#player.play(sound, this.#obs(), light);
      return null;
    } catch (error) {
      if (error instanceof ObsError) return error.reason;
      throw error;
    }
  }
}
