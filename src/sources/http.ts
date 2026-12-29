import type { Source, SourceListener } from "./source.ts";

const FAILURES_BEFORE_DOWN = 3;

class HttpError extends Error {}

export interface HttpOptions {
  /** Sent in the Authorization header. */
  token?: string;
  /** Time between two reads, in milliseconds. */
  interval?: number;
  maxRetryDelay?: number;
  timeout?: number;
}

export class HttpSource implements Source {
  readonly #url: string;
  readonly #token: string | undefined;
  readonly #interval: number;
  readonly #maxRetryDelay: number;
  readonly #timeout: number;

  #listener: SourceListener | null = null;
  #timer: NodeJS.Timeout | undefined;
  #etag: string | null = null;
  #failures = 0;
  #received = false;

  constructor(url: string, options: HttpOptions = {}) {
    this.#url = url;
    this.#token = options.token;
    this.#interval = options.interval ?? 5_000;
    this.#maxRetryDelay = Math.max(options.maxRetryDelay ?? 30_000, this.#interval);
    this.#timeout = options.timeout ?? 10_000;
  }

  start(listener: SourceListener): void {
    this.#listener = listener;
    void this.#poll();
  }

  stop(): void {
    this.#listener = null;
    clearTimeout(this.#timer);
  }

  async #poll(): Promise<void> {
    try {
      const text = await this.#read();
      this.#failures = 0;
      if (text !== null) {
        this.#received = true;
        this.#listener?.onMessage(text);
      }
    } catch (error) {
      if (error instanceof HttpError) this.#listener?.onFailure("refused", error.message);
      else this.#listener?.onFailure("unreachable");
      this.#failures++;
      if (this.#failures === FAILURES_BEFORE_DOWN) {
        // Without the tag, the next answer is a full message, which restores the display.
        this.#etag = null;
        if (this.#received) this.#listener?.onDown();
      }
    }
    if (!this.#listener) return;
    const extra = Math.min(Math.max(this.#failures - FAILURES_BEFORE_DOWN, 0), 10);
    const delay = Math.min(this.#interval * 2 ** extra, this.#maxRetryDelay);
    this.#timer = setTimeout(() => void this.#poll(), delay);
  }

  /** The new message, or null when nothing changed. */
  async #read(): Promise<string | null> {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (this.#token) headers.Authorization = `Bearer ${this.#token}`;
    if (this.#etag) {
      headers["If-None-Match"] = this.#etag;
      // fetch would add "no-cache" here, and some servers (Express) then never answer 304.
      headers["Cache-Control"] = "max-age=0";
    }
    const response = await fetch(this.#url, { headers, signal: AbortSignal.timeout(this.#timeout) });
    if (response.status === 304) return null;
    if (!response.ok) throw new HttpError(`HTTP ${response.status}`);
    const text = await response.text();
    this.#etag = response.headers.get("etag");
    return text;
  }
}
