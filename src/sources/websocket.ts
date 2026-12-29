import { WebSocket } from "ws";
import type { Source, SourceListener } from "./source.ts";

const MAX_MESSAGE_BYTES = 64 * 1024;

export interface WebSocketOptions {
  /** Sent in the Authorization header. */
  token?: string;
  pingInterval?: number;
  firstRetryDelay?: number;
  maxRetryDelay?: number;
}

export class WebSocketSource implements Source {
  readonly #url: string;
  readonly #token: string | undefined;
  readonly #pingInterval: number;
  readonly #firstRetryDelay: number;
  readonly #maxRetryDelay: number;

  #listener: SourceListener | null = null;
  #socket: WebSocket | null = null;
  #pingTimer: NodeJS.Timeout | undefined;
  #retryTimer: NodeJS.Timeout | undefined;
  #retryDelay: number;

  constructor(url: string, options: WebSocketOptions = {}) {
    this.#url = url;
    this.#token = options.token;
    this.#pingInterval = options.pingInterval ?? 10_000;
    this.#firstRetryDelay = options.firstRetryDelay ?? 1_000;
    this.#maxRetryDelay = options.maxRetryDelay ?? 30_000;
    this.#retryDelay = this.#firstRetryDelay;
  }

  start(listener: SourceListener): void {
    this.#listener = listener;
    this.#connect();
  }

  stop(): void {
    this.#listener = null;
    clearTimeout(this.#retryTimer);
    clearInterval(this.#pingTimer);
    this.#socket?.terminate();
    this.#socket = null;
  }

  #connect(): void {
    const socket = new WebSocket(this.#url, {
      headers: this.#token ? { Authorization: `Bearer ${this.#token}` } : {},
      handshakeTimeout: this.#pingInterval,
      maxPayload: MAX_MESSAGE_BYTES,
    });
    this.#socket = socket;
    let opened = false;
    let answered = true;

    socket.on("open", () => {
      opened = true;
      this.#pingTimer = setInterval(() => {
        if (!answered) return socket.terminate();
        answered = false;
        socket.ping();
      }, this.#pingInterval);
    });
    socket.on("pong", () => (answered = true));
    socket.on("message", (data) => {
      // Reset here and not on open: a server that accepts then closes must not be hammered.
      this.#retryDelay = this.#firstRetryDelay;
      this.#listener?.onMessage(data.toString());
    });
    // "close" always follows "error", it does the work.
    socket.on("error", ({ message }) => {
      if (opened) return;
      const status = /Unexpected server response: (\d+)/.exec(message)?.[1];
      if (status) this.#listener?.onFailure("refused", `HTTP ${status}`);
      else this.#listener?.onFailure("unreachable");
    });
    socket.on("close", () => {
      clearInterval(this.#pingTimer);
      if (!this.#listener) return;
      if (opened) this.#listener.onDown();
      this.#retryTimer = setTimeout(() => this.#connect(), this.#retryDelay);
      this.#retryDelay = Math.min(this.#retryDelay * 2, this.#maxRetryDelay);
    });
  }
}
