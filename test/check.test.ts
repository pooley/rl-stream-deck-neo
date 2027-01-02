import assert from "node:assert/strict";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { createServer, type RequestListener } from "node:http";
import type { AddressInfo } from "node:net";
import { test, type TestContext } from "node:test";
import { WebSocketServer, type WebSocket } from "ws";
import { parseSnapshot } from "../src/protocol/snapshot.ts";
import { checkProvider } from "../src/sources/check.ts";
import { DemoSource } from "../src/sources/demo.ts";

const full = readFileSync(new URL("../protocol/v1/examples/valid/full.json", import.meta.url), "utf8");

async function serve(t: TestContext, onRequest: RequestListener, onSocket?: (client: WebSocket) => void): Promise<string> {
  const http = createServer(onRequest);
  const sockets = onSocket && new WebSocketServer({ server: http });
  sockets?.on("connection", onSocket!);
  http.listen(0, "127.0.0.1");
  await once(http, "listening");
  t.after(() => {
    for (const client of sockets?.clients ?? []) client.terminate();
    http.closeAllConnections();
    http.close();
  });
  return `127.0.0.1:${(http.address() as AddressInfo).port}`;
}

test("a working provider is recognized over HTTP and WebSocket", async (t) => {
  const host = await serve(t, (_, response) => response.end(full), (client) => client.send(full));
  const expected = { ok: true, account: "MAIN", playlist: "2s", mmr: 1131 };
  assert.deepEqual(await checkProvider({ url: `http://${host}` }), expected);
  assert.deepEqual(await checkProvider({ url: `ws://${host}` }), expected);
});

test("each failure of the provider has its reason", async (t) => {
  const reason = async (url: string) => {
    const result = await checkProvider({ url }, 500);
    return result.ok ? null : [result.reason, result.detail];
  };
  assert.deepEqual(await reason("127.0.0.1:8765"), ["bad-address", null]);
  assert.deepEqual(await reason("ws://127.0.0.1:1"), ["unreachable", null]);
  assert.deepEqual(await reason("http://127.0.0.1:1"), ["unreachable", null]);
  const locked = await serve(t, (_, response) => response.writeHead(401).end());
  assert.deepEqual(await reason(`http://${locked}`), ["refused", "HTTP 401"]);
  assert.deepEqual(await reason(`ws://${locked}`), ["refused", "HTTP 401"]);
  const other = await serve(t, (_, response) => response.end("<html>"), () => {});
  assert.equal((await reason(`http://${other}`))?.[0], "invalid");
  assert.deepEqual(await reason(`ws://${other}`), ["silent", null]);
});

test("the demo sends valid messages, with alerts and an activity", async (t) => {
  for (const language of ["en", "fr"] as const) {
    const texts: string[] = [];
    const demo = new DemoSource(language, 5);
    t.after(() => demo.stop());
    await new Promise<void>((resolve) => {
      demo.start({ onMessage: (text) => texts.push(text) >= 28 && resolve(), onDown: assert.fail, onFailure: assert.fail });
    });
    demo.stop();
    const snapshots = texts.map((text) => {
      const result = parseSnapshot(text);
      assert.ok(result.ok, result.ok ? "" : result.message);
      assert.deepEqual(result.warnings, []);
      return result.snapshot;
    });
    assert.ok(snapshots[0]!.session.history.length > 5, "a graph right from the start");
    assert.deepEqual(new Set(snapshots.at(-1)!.alerts.map(({ type }) => type)), new Set(["follow", "tip", "raid"]));
    assert.ok(snapshots.at(-1)!.activity);
  }
});

test("a program that only sends alerts is enough when the MMR comes from elsewhere", async (t) => {
  const alerts = JSON.stringify({ protocol: "rl-mmr", version: "1.3", alerts: [] });
  const host = await serve(t, (_, response) => response.end(alerts));
  assert.deepEqual(await checkProvider({ url: `http://${host}` }, 500, true), { ok: true, alertsOnly: true });
  const result = await checkProvider({ url: `http://${host}` }, 500);
  assert.ok(!result.ok && result.reason === "invalid");
});
