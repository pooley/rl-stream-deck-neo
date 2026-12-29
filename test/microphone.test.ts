import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type RequestListener } from "node:http";
import type { AddressInfo } from "node:net";
import { readFileSync } from "node:fs";
import { test, type TestContext } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { MicrophoneDisplay, type Images } from "../src/microphone/display.ts";
import { drawKey, drawUnknown, toDataUrl } from "../src/microphone/draw.ts";
import { readMuted, switchMicrophone } from "../src/microphone/request.ts";
import { problemDrawing, startPlugin } from "./deck.ts";

async function serve(t: TestContext, listener: RequestListener): Promise<string> {
  const server = createServer(listener).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

test("the state is unknown unless the server gives it", async (t) => {
  let body = "";
  let code = 200;
  const url = await serve(t, (_, response) => response.writeHead(code).end(body));
  for (const [answer, muted] of [['{"muted":true}', true], ['{"muted":false}', false], ['{"muted":null}', null], ["{}", null], ["null", null], ["oops", null]] as const) {
    body = answer;
    assert.equal(await readMuted({ url }), muted, answer);
  }
  body = '{"muted":false}';
  code = 500;
  assert.equal(await readMuted({ url }), null);
  assert.equal(await readMuted({}), null);
  assert.equal(await readMuted({ url: "http://127.0.0.1:1" }), null);
});

test("a press gives the state after the change, or the reason of the failure", async (t) => {
  let body = '{"muted":true}';
  let code = 200;
  const url = await serve(t, (request, response) => response.writeHead(request.method === "POST" ? code : 405).end(body));
  assert.deepEqual(await switchMicrophone({ url }), { ok: true, muted: true });
  code = 503;
  body = '{"muted":false}';
  assert.deepEqual(await switchMicrophone({ url }), { ok: false, reason: "refused", detail: "HTTP 503", muted: false });
  code = 200;
  body = "{}";
  assert.deepEqual(await switchMicrophone({ url }), { ok: false, reason: "bad-answer", muted: null });
  assert.deepEqual(await switchMicrophone({ url: "http://127.0.0.1:1" }), { ok: false, reason: "unreachable", muted: null });
  assert.deepEqual(await switchMicrophone({ url: "nowhere" }), { ok: false, reason: "bad-address", muted: null });
});

function fakeKey(images?: Images) {
  const calls: (string | number | undefined)[] = [];
  const key = {
    setImage: async (image?: string) => void calls.push(image),
    setState: async (state: 0 | 1) => void calls.push(state),
  };
  return { calls, display: new MicrophoneDisplay(key, images) };
}

test("a change is animated, then the key goes back to its own image", async () => {
  const { calls, display } = fakeKey();
  await display.show(null);
  assert.deepEqual(calls, [toDataUrl(drawUnknown())]);
  calls.length = 0;
  await display.show(false);
  assert.deepEqual(calls, [0, undefined], "no transition from the unknown state");
  calls.length = 0;
  await display.show(true);
  assert.equal(calls.length, 6);
  assert.deepEqual(calls.slice(-2), [1, undefined]);
  calls.length = 0;
  await display.show(true);
  assert.deepEqual(calls, [], "nothing is sent when nothing changes");
});

test("the images of the user replace the drawings and the transition", async () => {
  const { calls, display } = fakeKey({ open: "open", muted: "muted", unknown: "unknown" });
  await display.show(null);
  await display.show(false);
  await display.show(true);
  assert.deepEqual(calls, ["unknown", 0, "open", 1, "muted"]);
});

test("a change during a transition starts from the drawing in progress and wins", async () => {
  const { calls, display } = fakeKey();
  await display.show(false);
  calls.length = 0;
  const first = display.show(true);
  await delay(150);
  await Promise.all([first, display.show(false)]);
  assert.deepEqual(calls.slice(-2), [0, undefined]);
  assert.ok(!calls.includes(1), "the abandoned state is never shown");
});

test("the images at rest are both ends of the transition", () => {
  const image = (name: string) => readFileSync(new URL(`../com.pooley.rl-stream-deck-neo.sdPlugin/imgs/microphone-${name}.svg`, import.meta.url), "utf8");
  assert.equal(image("open"), drawKey(0), "run node tools/microphone-images.ts");
  assert.equal(image("muted"), drawKey(1), "run node tools/microphone-images.ts");
});

test("the microphone key follows the server, also after a change made elsewhere", { timeout: 20_000 }, async (t) => {
  let muted: boolean | null = false;
  let refuse = false;
  const url = await serve(t, (request, response) => {
    if (request.method === "POST" && !refuse) muted = !muted;
    response.writeHead(request.method === "POST" && refuse ? 503 : 200).end(JSON.stringify({ muted }));
  });
  const { commands, waitFor, send } = await startPlugin(t);
  send({ event: "deviceDidConnect", device: "phone", deviceInfo: { name: "Phone", size: { columns: 3, rows: 2 }, type: 3 } });
  const event = (name: string) =>
    send({
      event: name,
      action: "com.pooley.rl-stream-deck-neo.microphone",
      context: "mic",
      device: "phone",
      payload: { controller: "Keypad", coordinates: { column: 0, row: 0 }, isInMultiAction: false, resources: {}, settings: { url }, state: 0 },
    });
  const state = (value: number) => waitFor((c) => c.event === "setState" && c.context === "mic" && c.payload?.state === value);
  const unknown = toDataUrl(drawUnknown());

  event("willAppear");
  await waitFor((c) => c.event === "setImage" && c.payload?.image === unknown);
  await state(0);
  event("keyDown");
  await state(1);
  assert.equal(muted, true);

  commands.length = 0;
  muted = false;
  await state(0);

  commands.length = 0;
  refuse = true;
  event("keyDown");
  await waitFor((c) => c.event === "setImage" && c.context === "mic" && decodeURIComponent(c.payload?.image ?? "").includes(problemDrawing("refused")));
  await delay(700);
  assert.ok(!commands.some((c) => c.event === "setState"), "a refused press does not change the key");

  muted = null;
  commands.length = 0;
  // Once the reason is gone, the key shows the state read in the meantime.
  await waitFor((c) => c.event === "setImage" && c.payload?.image === unknown);
});
