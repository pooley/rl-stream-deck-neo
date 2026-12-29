import type { Display } from "../render/feedback.ts";
import { openPicture, type Picture } from "./picture.ts";
import type { Stage } from "./stage.ts";
import { infobarScene, introEnd } from "./timeline.ts";

export type IntroSettings = {
  enabled?: boolean;
  /** Image of the Infobar, or folder of images. */
  picture?: string;
};

/** The intro: the keys appear row by row, then the Infobar shows a picture, then the usual display. */
export class Intro {
  readonly #stage: Stage;
  readonly #onChange: () => void;
  #settings: IntroSettings = {};
  #picture: Picture | null = null;
  #current: { startedAt: number; frames: string[]; keys: number } | null = null;

  /** @param onChange called when the Infobar must be drawn again */
  constructor(stage: Stage, onChange: () => void) {
    this.#stage = stage;
    this.#onChange = onChange;
  }

  /** @returns the picture once read, null without one, undefined when another one was chosen in the meantime */
  async setSettings(settings: IntroSettings): Promise<Picture | null | undefined> {
    const { picture } = settings;
    const changed = picture !== this.#settings.picture;
    this.#settings = settings;
    if (!changed) return this.#picture;
    const opened = picture ? await openPicture(picture) : null;
    if (this.#settings.picture !== picture) return undefined;
    this.#picture = opened;
    return opened;
  }

  get picture(): Picture | null {
    return this.#picture;
  }

  /** When the provider starts. */
  playIfEnabled(): void {
    if (this.#settings.enabled) this.play();
  }

  play(): void {
    const frames = this.#picture?.ok ? this.#picture.frames : [];
    this.#current = { startedAt: performance.now(), frames, keys: this.#stage.play() };
    this.#onChange();
  }

  /** The intro while it lasts, over the usual display. */
  display(usual: () => Display): Display {
    if (!this.#current) return usual();
    const { startedAt, frames, keys } = this.#current;
    const elapsed = performance.now() - startedAt;
    if (elapsed >= introEnd(frames.length, keys)) {
      this.#current = null;
      return usual();
    }
    const scene = infobarScene(frames.length, keys, elapsed);
    return scene.kind === "picture"
      ? { kind: "intro", picture: frames[scene.frame] ?? null, opacity: scene.opacity, under: null }
      : { kind: "intro", picture: null, opacity: scene.opacity, under: usual() };
  }
}
