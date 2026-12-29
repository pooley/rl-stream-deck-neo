/** Why an attempt failed. `refused`: something answered, with an error. */
export type SourceProblem = "unreachable" | "refused";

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
