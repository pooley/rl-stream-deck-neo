import { setTimeout as delay } from "node:timers/promises";
import { drawKey, drawUnknown, toDataUrl } from "./draw.ts";
import type { Muted } from "./request.ts";

/** What the display needs from a key of the SDK. */
export interface Key {
  setImage(image?: string): Promise<void>;
  setState(state: 0 | 1): Promise<void>;
}

/** Images chosen by the user, as data URIs. */
export type Images = { open?: string | undefined; muted?: string | undefined; unknown?: string | undefined };

const STEPS = 5;
/** Elgato asks for 10 images per second at most. */
const STEP_TIME = 100;

/**
 * Shows the state on one key. At rest the key uses its own images, which the user can replace; the plugin only draws
 * the transitions and the unknown state. The transitions are made for the images of the plugin: with others, the change
 * is immediate.
 */
export class MicrophoneDisplay {
  readonly #key: Key;
  readonly #images: Images;
  #shown: Muted | undefined;
  /** 0 for open, 1 for muted: where a new transition starts from, even in the middle of another one. */
  #amount: number | null = null;
  /** Replaced by each change, which stops the transition in progress. */
  #current = {};

  constructor(key: Key, images: Images = {}) {
    this.#key = key;
    this.#images = images;
  }

  async show(muted: Muted): Promise<void> {
    if (muted === this.#shown) return;
    this.#shown = muted;
    const current = (this.#current = {});
    if (muted === null) {
      this.#amount = null;
      return this.#key.setImage(this.#images.unknown ?? toDataUrl(drawUnknown()));
    }
    const to = muted ? 1 : 0;
    // From the unknown state, nothing to animate: the right image at once.
    const from = this.#images.open || this.#images.muted ? to : (this.#amount ?? to);
    for (let step = 1; from !== to && step < STEPS; step++) {
      const time = step / STEPS;
      this.#amount = from + (to - from) * time * time * (3 - 2 * time);
      void this.#key.setImage(toDataUrl(drawKey(this.#amount)));
      await delay(STEP_TIME);
      if (this.#current !== current) return;
    }
    this.#amount = to;
    await this.#key.setState(to);
    if (this.#current === current) await this.#key.setImage(muted ? this.#images.muted : this.#images.open);
  }

  stop(): void {
    this.#current = {};
  }
}
