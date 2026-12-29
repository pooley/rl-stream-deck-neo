import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type RequestListener } from "node:http";
import type { AddressInfo } from "node:net";
import { test, type TestContext } from "node:test";
import { readPicture, withProgress, type Picture } from "../src/keys/picture.ts";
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

test("reads the images chosen for a key, and draws the bar over them", async (t) => {
  const folder = await mkdtemp(join(tmpdir(), "picture-"));
  t.after(() => rm(folder, { recursive: true }));
  const file = async (name: string, content: string): Promise<Picture | null> => {
    await writeFile(join(folder, name), content);
    return readPicture(join(folder, name));
  };
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96"/></svg>';
  const picture = await file("on.svg", svg + "\n");
  assert.ok(picture);
  assert.equal(decodeURIComponent(picture.image), `data:image/svg+xml,${svg}`);
  assert.equal(await file("no-box.svg", "<svg></svg>"), null);
  assert.equal(await file("photo.svg", "PNG"), null);
  assert.equal(await file("huge.png", "x".repeat(1_000_001)), null);
  assert.equal(await readPicture(join(folder, "missing.svg")), null);
  assert.equal(await readPicture(undefined), null);

  const draw = (chosen: Picture) => decodeURIComponent(withProgress(chosen, { startedAt: 0, endsAt: 60_000 }, 15_000));
  const photo = await file("on.PNG", "photo");
  assert.ok(photo);
  assert.equal(photo.image, "data:image/png;base64,cGhvdG8=");
  assert.match(draw(photo), /<image [^>]*base64,cGhvdG8="\/><rect x="18"/);
  assert.match(draw(picture), /<rect x="12" y="86\.9\d*" width="72\.00".*width="18\.00" height="4" rx="2".*<\/svg>$/);
});
