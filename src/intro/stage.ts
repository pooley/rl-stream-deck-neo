import type { Coordinates } from "@elgato/streamdeck";
import { BLACK, fadedImage } from "./fade.ts";
import { defaultImages } from "./manifest.ts";
import { FRAME, rowOpacity, rowsEnd } from "./timeline.ts";

type State = 0 | 1;

/** What the stage needs from a key of the SDK. */
export interface StageAction {
  readonly id: string;
  readonly manifestId: string;
  readonly device: { readonly id: string };
  /** Undefined in a multi-action. */
  readonly coordinates?: Coordinates | undefined;
  setImage(image?: string, options?: { state?: State }): Promise<void>;
  setState(state: State): Promise<void>;
}

interface Cast {
  action: StageAction;
  state: State;
  /** Last image asked for each state. Undefined for the one of the manifest. */
  images: [string | undefined, string | undefined];
}

/**
 * Every image and state of the keys goes through here. Outside the intro they are passed on as they are. During the
 * intro they are kept, and the keys appear from black, one row after the other.
 * A key whose image was chosen in the Stream Deck app cannot be drawn by a plugin: it does not take part.
 */
export class Stage {
  readonly #keys = new Map<string, Cast>();
  #timer: NodeJS.Timeout | undefined;
  /** Keys of the intro in progress, with their row. */
  #playing = new Map<string, number>();

  /** To call when a key appears, before anything is drawn on it. */
  enter(action: StageAction): void {
    if (!this.#keys.has(action.id)) this.#keys.set(action.id, { action, state: 0, images: [undefined, undefined] });
  }

  leave(id: string): void {
    this.#keys.delete(id);
    this.#playing.delete(id);
  }

  async setImage(action: StageAction, image?: string, options: { state?: State } = {}): Promise<void> {
    const cast = this.#keys.get(action.id);
    for (const state of options.state === undefined ? ([0, 1] as const) : [options.state]) {
      if (cast) cast.images[state] = image;
    }
    if (!this.#playing.has(action.id)) await action.setImage(image, options);
  }

  async setState(action: StageAction, state: State): Promise<void> {
    const cast = this.#keys.get(action.id);
    if (cast) cast.state = state;
    await action.setState(state);
  }

  /** @returns when the last key will be fully visible, in milliseconds */
  play(): number {
    this.stop();
    for (const [id, { action }] of this.#keys) {
      if (action.coordinates) this.#playing.set(id, action.coordinates.row);
    }
    const end = rowsEnd([...this.#playing.values()]);
    const startedAt = performance.now();
    for (const id of this.#playing.keys()) void this.#keys.get(id)?.action.setImage(BLACK);
    this.#timer = setInterval(() => {
      const elapsed = performance.now() - startedAt;
      for (const [id, row] of this.#playing) {
        const opacity = rowOpacity(row, elapsed);
        if (opacity >= 1) this.#release(id);
        else if (opacity > 0) this.#draw(id, opacity);
      }
      if (this.#playing.size === 0) clearInterval(this.#timer);
    }, FRAME);
    return end;
  }

  /** Every key gets its own image back at once. */
  stop(): void {
    clearInterval(this.#timer);
    for (const id of [...this.#playing.keys()]) this.#release(id);
  }

  #draw(id: string, opacity: number): void {
    const cast = this.#keys.get(id);
    if (!cast) return;
    const image = cast.images[cast.state] ?? defaultImages(cast.action.manifestId)[cast.state];
    if (image) void cast.action.setImage(fadedImage(image, opacity));
  }

  #release(id: string): void {
    this.#playing.delete(id);
    const cast = this.#keys.get(id);
    if (!cast) return;
    const { action, images } = cast;
    if (images[0] === images[1]) {
      void action.setImage(images[0]);
      return;
    }
    void action.setImage(images[0], { state: 0 });
    void action.setImage(images[1], { state: 1 });
  }
}
