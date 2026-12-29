import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { createSource } from "../src/sources/create.ts";
import { HttpSource } from "../src/sources/http.ts";
import { WebSocketSource } from "../src/sources/websocket.ts";

const cleanups: (() => void)[] = [];
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()));

async function follow(answer: (request: IncomingMessage, response: ServerResponse) => void, options = {}) {
  const server = createServer(answer).listen(0, "127.0.0.1");
  await once(server, "listening");
  const events: string[] = [];
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const source = new HttpSource(url, { interval: 20, maxRetryDelay: 40, ...options });
  source.start({ onMessage: (text) => events.push(text), onDown: () => events.push("down"), onFailure: () => {} });
  cleanups.push(() => {
    source.stop();
    server.closeAllConnections();
    server.close();
  });
  return events;
}

test("reads at once, then only reports changes when the provider uses an ETag", async () => {
  let requests = 0;
  let authorization: string | undefined;
  const events = await follow((request, response) => {
    requests++;
    authorization = request.headers.authorization;
    if (request.headers["if-none-match"] === '"1"') return response.writeHead(304).end();
    response.writeHead(200, { ETag: '"1"' }).end("one");
  }, { token: "secret" });
  await delay(200);
  assert.ok(requests >= 3);
  assert.equal(authorization, "Bearer secret");
  assert.deepEqual(events, ["one"]);
});

test("reports a cut after three failures, then recovers with a full message", async () => {
  let requests = 0;
  const events = await follow((request, response) => {
    requests++;
    if (requests >= 2 && requests <= 5) return response.writeHead(500).end();
    if (request.headers["if-none-match"]) return response.writeHead(304).end();
    response.writeHead(200, { ETag: '"1"' }).end("same");
  });
  await delay(500);
  assert.deepEqual(events, ["same", "down", "same"]);
});

test("does not mind two failures in a row, nor an answer that never comes", async () => {
  let requests = 0;
  const events = await follow((_request, response) => {
    requests++;
    if (requests === 2) return response.writeHead(500).end();
    if (requests === 3) return;
    response.end(String(requests));
  }, { timeout: 50 });
  await delay(300);
  assert.deepEqual(events.slice(0, 2), ["1", "4"]);
  assert.ok(!events.includes("down"));
});

test("picks the source from the address", () => {
  assert.ok(createSource({ url: "ws://127.0.0.1:1" }) instanceof WebSocketSource);
  assert.ok(createSource({ url: "https://example.com/mmr" }) instanceof HttpSource);
  for (const url of [undefined, "", "127.0.0.1:8765", "ftp://example.com", "file:///c:/mmr.json"]) {
    assert.equal(createSource({ url }), null);
  }
});
