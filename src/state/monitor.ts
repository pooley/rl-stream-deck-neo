import type { Emblem } from "../emblems/folder.ts";
import type { RankId } from "../protocol/ranks.ts";
import { parseSnapshot, type ParseResult, type Snapshot } from "../protocol/snapshot.ts";
import type { Display } from "../render/feedback.ts";
import type { Source } from "../sources/source.ts";

/** Follows one source and says what the Infobar must display. */
export class Monitor {
  readonly #onChange: () => void;
  #source: Source | null = null;
  #emblems: Record<RankId, Emblem> | null = null;
  #snapshot: Snapshot | null = null;
  #lastResult: ParseResult | null = null;
  #live = false;

  constructor(onChange: () => void) {
    this.#onChange = onChange;
  }

  /** Result of the last message, for the settings panel. */
  get lastResult(): ParseResult | null {
    return this.#lastResult;
  }

  setEmblems(emblems: Record<RankId, Emblem> | null): void {
    this.#emblems = emblems;
    this.#onChange();
  }

  /** Changes source and forgets everything about the previous one. */
  setSource(source: Source | null): void {
    this.#source?.stop();
    this.#source = source;
    this.#snapshot = null;
    this.#lastResult = null;
    this.#live = false;
    source?.start({
      onMessage: (text) => this.#receive(text),
      onDown: () => {
        this.#live = false;
        this.#onChange();
      },
    });
    this.#onChange();
  }

  get display(): Display {
    if (!this.#source) return { kind: "message", text: "Set up the source" };
    const result = this.#lastResult;
    if (result && !result.ok && result.code === "incompatible-version") {
      return { kind: "message", text: "Incompatible protocol" };
    }
    if (!this.#snapshot) {
      return { kind: "message", text: result ? "Invalid data" : "Connecting…" };
    }
    const emblem = this.#snapshot.rank && this.#emblems?.[this.#snapshot.rank.id];
    return {
      kind: "snapshot",
      snapshot: this.#snapshot,
      emblem: emblem?.status === "found" ? emblem.dataUri : null,
      linkLost: !this.#live,
    };
  }

  #receive(text: string): void {
    this.#lastResult = parseSnapshot(text);
    if (this.#lastResult.ok) {
      this.#snapshot = this.#lastResult.snapshot;
      this.#live = true;
    }
    this.#onChange();
  }
}
