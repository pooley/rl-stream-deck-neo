import assert from "node:assert/strict";
import { once } from "node:events";
import type { IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { WebSocketServer, type WebSocket } from "ws";
import { WebSocketSource } from "../src/sources/websocket.ts";

const FAST = { pingInterval: 40, firstRetryDelay: 20, maxRetryDelay: 80 };
const cleanups: (() => void)[] = [];
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()));

async function serve(options: { port?: number; autoPong?: boolean } = {}) {
  const server = new WebSocketServer({ host: "127.0.0.1", port: 0, ...options });
  await once(server, "listening");
  const close = () => {
    for (const client of server.clients) client.terminate();
    server.close();
  };
  cleanups.push(close);
  const { port } = server.address() as AddressInfo;
  return { server, port, url: `ws://127.0.0.1:${port}`, close };
}

function follow(url: string, options = {}) {
  const events: string[] = [];
  const source = new WebSocketSource(url, { ...FAST, ...options });
  cleanups.push(() => source.stop());
  source.start({ onMessage: (text) => events.push(text), onDown: () => events.push("down"), onFailure: () => {} });
  const until = async (count: number) => {
    for (let i = 0; events.length < count && i < 200; i++) await delay(10);
    assert.ok(events.length >= count, `only got ${JSON.stringify(events)}`);
  };
  return { source, events, until };
}

test("delivers messages and sends the token without an Origin", async () => {
  const { server, url } = await serve();
  const connected = once(server, "connection") as Promise<[WebSocket, IncomingMessage]>;
  const { events, until } = follow(url, { token: "secret" });
  const [client, request] = await connected;
  assert.equal(request.headers.authorization, "Bearer secret");
  assert.equal(request.headers.origin, undefined);
  client.send("one");
  client.send("two");
  await until(2);
  assert.deepEqual(events, ["one", "two"]);
});

test("reconnects after the provider restarts, and reports the cut once", async () => {
  const first = await serve();
  first.server.on("connection", (client) => client.send("before"));
  const { events, until } = follow(first.url);
  await until(1);
  first.close();
  await until(2);
  await delay(100);
  const second = await serve({ port: first.port });
  second.server.on("connection", (client) => client.send("after"));
  await until(3);
  assert.deepEqual(events, ["before", "down", "after"]);
});

test("detects a silent provider and keeps an answering one", async () => {
  const silent = await serve({ autoPong: false });
  await follow(silent.url).until(1);

  const answering = await serve();
  const { events } = follow(answering.url);
  await delay(300);
  assert.deepEqual(events, []);
});

test("waits longer and longer when a provider accepts then closes", async () => {
  const { server, url } = await serve();
  let connections = 0;
  server.on("connection", (client) => {
    connections++;
    client.close();
  });
  follow(url);
  await delay(400);
  // 20 + 40 + 80 + 80... : about 6 attempts, against 20 without the increasing delay.
  assert.ok(connections >= 3 && connections <= 8, `${connections} connections`);
});

test("stops for good", async () => {
  const { server, url } = await serve();
  server.on("connection", (client) => client.send("hello"));
  const { source, events, until } = follow(url);
  await until(1);
  source.stop();
  await delay(100);
  assert.deepEqual(events, ["hello"]);
  assert.equal(server.clients.size, 0);
});
