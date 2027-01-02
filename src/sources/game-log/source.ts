import type { Source, SourceListener } from "../source.ts";
import { readLine } from "./lines.ts";
import { defaultLogPath } from "./path.ts";
import { Tail } from "./tail.ts";
import { Tracker } from "./tracker.ts";

const INTERVAL = 1_000;
/** After a match, the MMR is the one before it until the next search: said only when it lasts. */
const PENDING_DELAY = 15_000;

export interface GameLogSettings {
  /** Launch.log. Found in the Documents folder by default. */
  path?: string;
  /** What to show for each account: "GameName = MAIN, OtherName = ALT". */
  accounts?: string;
}

/** Names of the accounts, in lower case, with what to show for them. */
export function parseAccounts(text = ""): Record<string, string> {
  const pairs = text.split(",").map((pair) => pair.split("=").map((part) => part.trim()));
  return Object.fromEntries(pairs.flatMap(([name, shown]) => (name && shown ? [[name.toLowerCase(), shown]] : [])));
}

/** The MMR that the game writes in its own log at each search, on this computer. Only reads the file. */
export class GameLogSource implements Source {
  readonly #settings: GameLogSettings;
  readonly #interval: number;
  readonly #pendingDelay: number;
  readonly #tracker: Tracker;
  #listener: SourceListener | null = null;
  #timer: NodeJS.Timeout | undefined;
  #tail: Tail | null = null;
  #sent = "";
  #missing = false;
  #pendingSince: number | null = null;

  constructor(settings: GameLogSettings = {}, { interval = INTERVAL, pendingDelay = PENDING_DELAY } = {}) {
    this.#settings = settings;
    this.#interval = interval;
    this.#pendingDelay = pendingDelay;
    this.#tracker = new Tracker(parseAccounts(settings.accounts));
  }

  start(listener: SourceListener): void {
    this.#listener = listener;
    void this.#run();
  }

  stop(): void {
    this.#listener = null;
    clearTimeout(this.#timer);
  }

  async #run(): Promise<void> {
    this.#tail ??= new Tail(this.#settings.path || (await defaultLogPath()));
    let read = true;
    try {
      await this.#tail.read((line) => {
        const event = readLine(line);
        if (event) this.#tracker.read(event);
      });
    } catch {
      read = false;
    }
    if (!this.#listener) return;
    if (read) this.#report(this.#listener);
    else this.#fail(this.#listener);
    this.#timer = setTimeout(() => void this.#run(), this.#interval);
  }

  #fail(listener: SourceListener): void {
    if (!this.#missing && this.#sent) listener.onDown();
    this.#missing = true;
    listener.onFailure("no-log");
  }

  #report(listener: SourceListener): void {
    const { message, unknownFormat } = this.#tracker;
    // The file is back: the last values are good again.
    if (this.#missing) this.#sent = "";
    this.#missing = false;
    if (!message || (unknownFormat && message.mmr === null)) {
      listener.onFailure(unknownFormat ? "unknown-log" : "no-search");
      return;
    }
    const now = performance.now();
    if (message.pending) this.#pendingSince ??= now;
    else this.#pendingSince = null;
    const pending = this.#pendingSince !== null && now - this.#pendingSince >= this.#pendingDelay;
    const text = JSON.stringify({ ...message, stale: unknownFormat, pending });
    if (text === this.#sent) return;
    this.#sent = text;
    listener.onMessage(text);
  }
}
