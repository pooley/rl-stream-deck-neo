import { readAnswer } from "./request.ts";

type Listener = (answer: unknown) => void;
type Feed = { listeners: Set<Listener>; timer?: NodeJS.Timeout; last?: { answer: unknown }; reading?: symbol };

/** Reads each state address regularly, once for all the keys that share it. */
export class StatusFeeds {
  readonly #feeds = new Map<string, Feed>();
  readonly #interval: number;

  constructor(interval: number) {
    this.#interval = interval;
  }

  /** Returns the function that stops listening. */
  listen(url: string, listener: Listener): () => void {
    let feed = this.#feeds.get(url);
    if (feed) {
      feed.listeners.add(listener);
      if (feed.last) listener(feed.last.answer);
    } else {
      feed = { listeners: new Set([listener]) };
      this.#feeds.set(url, feed);
      void this.refresh(url);
    }
    const { listeners } = feed;
    return () => {
      listeners.delete(listener);
      if (listeners.size > 0 || this.#feeds.get(url) !== feed) return;
      clearTimeout(feed.timer);
      this.#feeds.delete(url);
    };
  }

  /** Reads now. A read already in progress becomes obsolete. */
  async refresh(url: string): Promise<void> {
    const feed = this.#feeds.get(url);
    if (!feed) return;
    clearTimeout(feed.timer);
    const reading = Symbol();
    feed.reading = reading;
    const answer = await readAnswer(url);
    if (this.#feeds.get(url) !== feed || feed.reading !== reading) return;
    feed.last = { answer };
    feed.timer = setTimeout(() => void this.refresh(url), this.#interval);
    for (const listener of [...feed.listeners]) listener(answer);
  }
}
