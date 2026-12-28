import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type RequestListener } from "node:http";
import type { AddressInfo } from "node:net";
import { test, type TestContext } from "node:test";
import { parseProgress, progressImage } from "../src/button/progress.ts";
import { isOn, readAnswer, sendRequest } from "../src/button/request.ts";

async function serve(t: TestContext, listener: RequestListener): Promise<string> {
  const server = createServer(listener).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

test("sends the method and the JSON body", async (t) => {
  const seen: unknown[] = [];
  const url = await serve(t, async (request, response) => {
    let body = "";
    for await (const chunk of request) body += chunk;
    seen.push([request.method, request.headers["content-type"], body]);
    response.end();
  });
  assert.deepEqual(await sendRequest({ url, body: '{"mood":"calm"}' }), { ok: true });
  assert.deepEqual(await sendRequest({ url, method: "GET", body: '{"ignored":true}' }), { ok: true });
  assert.deepEqual(seen, [
    ["POST", "application/json", '{"mood":"calm"}'],
    ["GET", undefined, ""],
  ]);
});

test("reports what went wrong", async (t) => {
  let hits = 0;
  const url = await serve(t, (request, response) => {
    hits++;
    if (request.url === "/slow") return;
    if (request.url === "/no") response.end('{"ok":false}');
    else response.writeHead(404).end();
  });
  assert.deepEqual(await sendRequest({}), { ok: false, reason: "bad-address" });
  assert.deepEqual(await sendRequest({ url: "file:///etc/hosts" }), { ok: false, reason: "bad-address" });
  assert.deepEqual(await sendRequest({ url, body: "{oops" }), { ok: false, reason: "bad-body" });
  assert.equal(hits, 0);
  assert.deepEqual(await sendRequest({ url }), { ok: false, reason: "refused", detail: "HTTP 404" });
  assert.deepEqual(await sendRequest({ url: `${url}/no` }), { ok: false, reason: "refused", detail: "ok: false" });
  assert.deepEqual(await sendRequest({ url: `${url}/slow` }, 50), { ok: false, reason: "unreachable" });
});

test("reads the on/off state", async (t) => {
  const answers: Record<string, string> = {
    "/nested": '{"bot":{"enabled":true,"muted":false,"mode":"on","count":2}}',
    "/bare": "true",
    "/text": "hello",
    "/null": "null",
  };
  const url = await serve(t, (request, response) => {
    const answer = answers[request.url!];
    answer ? response.end(answer) : response.writeHead(500).end("true");
  });
  const read = async (path: string, statusField?: string) =>
    isOn(await readAnswer(url + path), statusField ? { statusField } : {});
  assert.equal(await read("/nested", "bot.enabled"), true);
  assert.equal(await read("/nested", "bot.mode"), true);
  assert.equal(await read("/bare"), true);
  assert.equal(await read("/nested", "bot.muted"), false);
  assert.equal(await read("/nested", "bot.count"), false);
  assert.equal(await read("/nested", "missing.field"), false);
  assert.equal(await read("/null", "enabled"), false);
  assert.equal(await read("/text"), false);
  assert.equal(await read("/broken"), false);
  assert.equal(await readAnswer("http://127.0.0.1:1"), undefined);
});

test("accepts only a progress with a start before its end", () => {
  assert.deepEqual(parseProgress({ startedAt: 1, endsAt: 2, label: "x" }), { startedAt: 1, endsAt: 2 });
  for (const value of [undefined, null, "soon", {}, { startedAt: 1 }, { startedAt: 2, endsAt: 2 }, { startedAt: "1", endsAt: "2" }, { startedAt: 0, endsAt: Infinity }]) {
    assert.equal(parseProgress(value), null);
  }
});

test("draws the seconds left and keeps the bar inside its track", () => {
  const at = (now: number) => decodeURIComponent(progressImage({ startedAt: 10_000, endsAt: 70_000 }, now));
  assert.match(at(40_000), />30<\/text>.*width="58\.0"/);
  assert.match(at(5_000), />60<\/text>/);
  assert.doesNotMatch(at(5_000), /#4be08a/);
  assert.match(at(99_000), />0<\/text>.*width="116\.0"/);
});
