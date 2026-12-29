/** The few messages of obs-websocket 5 that are needed to play a sound. Knows nothing about the Stream Deck SDK. */
import { createHash } from "node:crypto";
import { WebSocket } from "ws";

export type ObsSettings = {
  address?: string;
  password?: string;
  /** Name of the media source that plays the sounds. */
  source?: string;
};

export type ObsProblem = "bad-address" | "unreachable" | "password" | "no-source" | "not-in-scene" | "not-media" | "refused";

export class ObsError extends Error {
  readonly reason: ObsProblem;
  constructor(reason: ObsProblem, detail = "") {
    super(detail);
    this.reason = reason;
  }
}

const OP = { hello: 0, identify: 1, identified: 2, event: 5, request: 6, response: 7 };
const MEDIA_EVENTS = 1 << 8;
const WRONG_PASSWORD = 4009;
const NOT_FOUND = 600;

const MEDIA_SOURCE = "ffmpeg_source";

const sha256 = (text: string): string => createHash("sha256").update(text).digest("base64");

type Data = Record<string, any>;

export class ObsConnection {
  readonly #socket: WebSocket;
  readonly #pending = new Map<string, { resolve: (data: Data) => void; reject: (error: ObsError) => void }>();
  readonly #onEvent: (type: string, data: Data) => void;
  #nextId = 0;

  private constructor(socket: WebSocket, onEvent: (type: string, data: Data) => void) {
    this.#socket = socket;
    this.#onEvent = onEvent;
  }

  static open(
    { address = "ws://127.0.0.1:4455", password = "" }: ObsSettings,
    onEvent: (type: string, data: Data) => void,
    onClose: () => void,
    timeout = 3_000,
  ): Promise<ObsConnection> {
    if (!URL.canParse(address) || !/^wss?:$/.test(new URL(address).protocol)) {
      return Promise.reject(new ObsError("bad-address"));
    }
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(address, { handshakeTimeout: timeout });
      const connection = new ObsConnection(socket, onEvent);
      const timer = setTimeout(() => socket.terminate(), timeout);
      socket.on("error", () => {}); // "close" always follows.
      socket.on("close", (code) => {
        clearTimeout(timer);
        const error = new ObsError(code === WRONG_PASSWORD ? "password" : "unreachable");
        reject(error);
        for (const { reject } of connection.#pending.values()) reject(error);
        connection.#pending.clear();
        onClose();
      });
      socket.on("message", (raw) => {
        const { op, d } = JSON.parse(raw.toString()) as { op: number; d: Data };
        if (op === OP.hello) {
          const { salt, challenge } = d.authentication ?? {};
          const authentication = d.authentication && sha256(sha256(password + salt) + challenge);
          socket.send(JSON.stringify({ op: OP.identify, d: { rpcVersion: 1, eventSubscriptions: MEDIA_EVENTS, authentication } }));
        } else if (op === OP.identified) {
          clearTimeout(timer);
          resolve(connection);
        } else {
          connection.#receive(op, d);
        }
      });
    });
  }

  #receive(op: number, d: Data): void {
    if (op === OP.event) this.#onEvent(d.eventType, d.eventData ?? {});
    if (op !== OP.response) return;
    const waiting = this.#pending.get(d.requestId);
    this.#pending.delete(d.requestId);
    const { result, code, comment } = d.requestStatus;
    if (result) waiting?.resolve(d.responseData ?? {});
    else waiting?.reject(new ObsError(code === NOT_FOUND ? "no-source" : "refused", comment ?? `code ${code}`));
  }

  request(requestType: string, requestData: Data): Promise<Data> {
    const requestId = String(++this.#nextId);
    return new Promise((resolve, reject) => {
      if (this.#socket.readyState !== WebSocket.OPEN) return reject(new ObsError("unreachable"));
      this.#pending.set(requestId, { resolve, reject });
      this.#socket.send(JSON.stringify({ op: OP.request, d: { requestType, requestId, requestData } }));
    });
  }

  close(): void {
    this.#socket.close();
  }
}

export const sourceName = ({ source }: ObsSettings): string => source || "SFX";

/** Fails when the source cannot play in the current scene. @returns the file it holds */
export async function prepareSource(connection: ObsConnection, inputName: string): Promise<string | undefined> {
  const { videoActive } = await connection.request("GetSourceActive", { sourceName: inputName });
  if (!videoActive) throw new ObsError("not-in-scene");
  const { inputKind, inputSettings } = await connection.request("GetInputSettings", { inputName });
  if (inputKind !== MEDIA_SOURCE) throw new ObsError("not-media");
  return inputSettings.local_file;
}
