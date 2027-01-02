import { open } from "node:fs/promises";

const CHUNK = 1024 * 1024;
const NEWLINE = 0x0a;
/** Enough for the first line, which holds the date of the file. */
const HEADER = 128;

/** Reads what was added to a log file since the last time. */
export class Tail {
  readonly #path: string;
  #position = 0;
  #header = "";
  /** The start of a line that is still being written. */
  #rest = Buffer.alloc(0);

  constructor(path: string) {
    this.#path = path;
  }

  /** Gives each new line, from the first one when the game has started a new file. Throws when the file cannot be read. */
  async read(onLine: (line: string) => void): Promise<void> {
    const file = await open(this.#path, "r");
    try {
      const { size } = await file.stat();
      const first = await file.read(Buffer.alloc(HEADER), 0, HEADER, 0);
      const [header, ...more] = first.buffer.toString("latin1", 0, first.bytesRead).split("\n");
      // The date of the file is no help: Windows can give the one of the previous file to a new file with the same name.
      const changed = more.length > 0 && header !== this.#header;
      if (changed || size < this.#position) {
        this.#position = 0;
        this.#rest = Buffer.alloc(0);
      }
      if (more.length > 0) this.#header = header!;
      while (this.#position < size) {
        const { buffer, bytesRead } = await file.read(Buffer.alloc(Math.min(CHUNK, size - this.#position)), 0, null, this.#position);
        if (bytesRead === 0) break;
        this.#position += bytesRead;
        const text = Buffer.concat([this.#rest, buffer.subarray(0, bytesRead)]);
        const end = text.lastIndexOf(NEWLINE) + 1;
        this.#rest = text.subarray(end);
        for (const line of text.toString("utf8", 0, end).split(/\r?\n/)) if (line) onLine(line);
      }
    } finally {
      await file.close();
    }
  }
}
