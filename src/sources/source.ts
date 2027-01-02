/**
 * Why nothing comes. From a provider, `refused`: something answered, with an error. From the log of the game: the file does not
 * exist, holds no ranked search yet, or does not hold the MMR any more.
 */
export type SourceProblem = "unreachable" | "refused" | "no-log" | "no-search" | "unknown-log";

/** Receives what a source reads. The source knows nothing about the message content. */
export interface SourceListener {
  onMessage(text: string): void;
  /** Called when the link is lost, not at each failed retry. */
  onDown(): void;
  /** Called at each failed attempt. */
  onFailure(problem: SourceProblem, detail?: string): void;
}

/** A way to get messages from a provider. It reconnects on its own until stopped. */
export interface Source {
  start(listener: SourceListener): void;
  stop(): void;
}
