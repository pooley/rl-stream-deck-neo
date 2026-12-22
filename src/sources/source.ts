/** Receives what a source reads. The source knows nothing about the message content. */
export interface SourceListener {
  onMessage(text: string): void;
  /** Called when the link is lost, not at each failed retry. */
  onDown(): void;
}

/** A way to get messages from a provider. It reconnects on its own until stopped. */
export interface Source {
  start(listener: SourceListener): void;
  stop(): void;
}
