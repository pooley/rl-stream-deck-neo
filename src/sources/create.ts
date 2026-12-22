import { HttpSource } from "./http.ts";
import type { Source } from "./source.ts";
import { WebSocketSource } from "./websocket.ts";

const MIN_POLL_SECONDS = 2;
const DEFAULT_POLL_SECONDS = 5;

export interface SourceSettings {
  /** ws://, wss://, http:// or https:// */
  url?: string;
  token?: string;
  /** HTTP only. */
  pollSeconds?: number;
}

/** Picks the source from the address. Null when the address cannot be used. */
export function createSource({ url = "", token, pollSeconds }: SourceSettings): Source | null {
  if (!URL.canParse(url)) return null;
  const address = new URL(url);
  address.hash = "";
  const options = token ? { token } : {};
  switch (address.protocol) {
    case "ws:":
    case "wss:":
      return new WebSocketSource(address.href, options);
    case "http:":
    case "https:": {
      const seconds = Math.max(pollSeconds || DEFAULT_POLL_SECONDS, MIN_POLL_SECONDS);
      return new HttpSource(address.href, { ...options, interval: seconds * 1000 });
    }
    default:
      return null;
  }
}
