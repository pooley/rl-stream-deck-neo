import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { WebSocketServer, type WebSocket } from "ws";
import { draw, listSounds } from "../src/sfx/folder.ts";
import { checkSfx } from "../src/sfx/check.ts";
import { ObsError } from "../src/sfx/obs.ts";
import { Player } from "../src/sfx/player.ts";
import { problemDrawing, startPlugin } from "./deck.ts";

const sha256 = (text: string): string => createHash("sha256").update(text).digest("base64");

async function soundFolder(t: TestContext, ...names: string[]): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), "sfx-"));
  t.after(() => rm(folder, { recursive: true }));
  for (const name of names) await writeFile(join(folder, name), "");
  return folder;
}

/** Stand-in for OBS: a media source that ignores an unchanged file, as the real one does. */
async function startObs(t: TestContext) {
  const server = new WebSocketServer({ host: "127.0.0.1", port: 0 });
  await once(server, "listening");
  const close = () => {
    for (const client of server.clients) client.terminate();
    server.close();
  };
  t.after(close);
  const obs = { file: "", kind: "ffmpeg_source", state: "OBS_MEDIA_STATE_NONE", active: true, played: [] as string[], end: () => {}, endEvent: () => {}, close, clients: server.clients };
  const event = () => {
    const eventData = { inputName: "SFX" };
    for (const client of server.clients) client.send(JSON.stringify({ op: 5, d: { eventType: "MediaInputPlaybackEnded", eventData } }));
  };
  obs.endEvent = event;
  obs.end = () => {
    obs.state = "OBS_MEDIA_STATE_ENDED";
    event();
  };
  const start = () => {
    obs.state = "OBS_MEDIA_STATE_PLAYING";
    obs.played.push(obs.file);
  };
  const answer = (type: string, data: Record<string, any>): object | null => {
    if ((data.inputName ?? data.sourceName) !== "SFX") return null;
    if (type === "GetSourceActive") return { videoActive: obs.active, videoShowing: obs.active };
    if (type === "GetInputSettings") return { inputKind: obs.kind, inputSettings: { local_file: obs.file } };
    if (type === "GetMediaInputStatus") return { mediaState: obs.state };
    if (type === "TriggerMediaInputAction") start();
    if (type === "SetInputSettings" && data.inputSettings.local_file !== obs.file) {
      obs.file = data.inputSettings.local_file;
      if (obs.file) start();
    }
    return {};
  };
  server.on("connection", (client: WebSocket) => {
    client.send(JSON.stringify({ op: 0, d: { rpcVersion: 1, authentication: { salt: "salt", challenge: "challenge" } } }));
    client.on("message", (raw) => {
      const { op, d } = JSON.parse(raw.toString());
      if (op === 1) {
        if (d.authentication !== sha256(sha256("secret" + "salt") + "challenge")) return client.close(4009);
        return client.send(JSON.stringify({ op: 2, d: { negotiatedRpcVersion: 1 } }));
      }
      const responseData = answer(d.requestType, d.requestData);
      const requestStatus = responseData ? { result: true, code: 100 } : { result: false, code: 600 };
      client.send(JSON.stringify({ op: 7, d: { requestType: d.requestType, requestId: d.requestId, requestStatus, responseData } }));
    });
  });
  return { obs, settings: { address: `ws://127.0.0.1:${(server.address() as AddressInfo).port}`, password: "secret" } };
}

async function until(condition: () => boolean): Promise<void> {
  for (let i = 0; i < 200; i++) {
    if (condition()) return;
    await delay(10);
  }
  assert.fail("condition never met");
}

test("only the sounds of the folder are listed", async (t) => {
  const folder = await soundFolder(t, "b.MP3", "a.wav", "notes.txt");
  assert.deepEqual(await listSounds(folder), [join(folder, "a.wav"), join(folder, "b.MP3")]);
  await assert.rejects(listSounds(join(folder, "nowhere")));
});

test("a sound never comes twice in a row, unless it is alone", () => {
  const sounds = ["a", "b", "c"];
  for (const random of [0, 0.5, 0.99]) assert.notEqual(draw(sounds, "b", () => random), "b");
  assert.equal(draw(["a"], "a"), "a");
  assert.equal(draw([]), undefined);
});

test("a sound lights the key until its end, then leaves nothing in OBS", async (t) => {
  const { obs, settings } = await startObs(t);
  const lights: boolean[] = [];
  await new Player().play("a.wav", settings, (on) => lights.push(on));
  assert.deepEqual([obs.played, lights], [["a.wav"], [true]]);
  obs.endEvent();
  await delay(50);
  assert.deepEqual(lights, [true], "the end of a replaced sound is not the end of this one");
  obs.end();
  await until(() => obs.clients.size === 0);
  assert.deepEqual([obs.file, lights], ["", [true, false]]);
});

test("the same sound can start again while it plays", async (t) => {
  const { obs, settings } = await startObs(t);
  const player = new Player();
  await player.play("a.wav", settings, () => {});
  await player.play("a.wav", settings, () => {});
  assert.deepEqual(obs.played, ["a.wav", "a.wav"]);
  obs.end();
  await until(() => obs.clients.size === 0);
});

test("the last of several quick presses wins, without a false failure", async (t) => {
  const { obs, settings } = await startObs(t);
  const player = new Player();
  const lit = new Set<string>();
  const press = (file: string) => player.play(file, settings, (on) => void (on ? lit.add(file) : lit.delete(file)));
  await Promise.all([press("a.wav"), press("b.wav"), press("c.wav")]);
  assert.equal(obs.file, "c.wav");
  assert.deepEqual([...lit], ["c.wav"]);
  obs.close();
  await until(() => lit.size === 0);
});

test("each failure has its reason", async (t) => {
  const { obs, settings } = await startObs(t);
  const fails = (changes: object, reason: string) =>
    assert.rejects(new Player().play("a.wav", { ...settings, ...changes }, () => assert.fail("lit")), (error) => error instanceof ObsError && error.reason === reason);
  await fails({ password: "wrong" }, "password");
  await fails({ source: "Other" }, "no-source");
  await fails({ address: "127.0.0.1" }, "bad-address");
  await fails({ address: "ws://127.0.0.1:1" }, "unreachable");
  obs.active = false;
  await fails({}, "not-in-scene");
  obs.active = true;
  obs.kind = "browser_source";
  await fails({}, "not-media");
  assert.deepEqual(obs.played, []);
});

test("the test of the connection checks OBS, then the folder, and plays nothing", async (t) => {
  const { obs, settings } = await startObs(t);
  const folder = await soundFolder(t, "a.wav", "b.wav");
  assert.deepEqual(await checkSfx(settings, folder), { ok: true, sounds: 2 });
  assert.deepEqual(await checkSfx({ ...settings, password: "wrong" }, folder), { ok: false, reason: "password" });
  assert.deepEqual(await checkSfx(settings, undefined), { ok: false, reason: "no-folder" });
  assert.deepEqual(await checkSfx(settings, join(folder, "nowhere")), { ok: false, reason: "bad-folder" });
  assert.deepEqual(await checkSfx(settings, await soundFolder(t)), { ok: false, reason: "empty-folder" });
  assert.deepEqual([obs.played, obs.file], [[], ""]);
  await until(() => obs.clients.size === 0);
});

test("the SFX key plays through OBS with the shared settings", { timeout: 20_000 }, async (t) => {
  const { obs, settings } = await startObs(t);
  const folder = await soundFolder(t, "a.wav", "b.wav");
  const { commands, waitFor, send } = await startPlugin(t);
  const key = (event: string, settings: object) =>
    send({
      event,
      action: "com.pooley.rl-stream-deck-neo.sfx",
      context: "sfx",
      device: "neo",
      payload: { controller: "Keypad", coordinates: { column: 0, row: 0 }, isInMultiAction: false, resources: {}, settings, state: 0 },
    });
  const state = (value: number) => waitFor((c) => c.event === "setState" && c.context === "sfx" && c.payload?.state === value);

  const press = (settings: object) => key("keyDown", settings);

  send({ event: "didReceiveGlobalSettings", payload: { settings: { obs: settings } } });
  key("willAppear", { folder });
  await state(0);

  // The images chosen in the panel, one for each state; without a path, the icon of the key comes back.
  const offImage = join(folder, "off.png");
  await writeFile(offImage, "off");
  const image = (value: string | undefined, state?: number) =>
    waitFor((c) => c.event === "setImage" && c.context === "sfx" && c.payload?.image === value && c.payload?.state === state);
  key("didReceiveSettings", { folder, offImage });
  await image("data:image/png;base64,b2Zm", 0);
  await image(undefined, 1);
  commands.length = 0;
  key("didReceiveSettings", { folder });
  await image(undefined, 0);
  commands.length = 0;
  press({ folder });
  await state(1);
  const [first] = obs.played;
  obs.end();
  await state(0);
  commands.length = 0;
  press({ folder });
  await state(1);
  assert.equal(obs.played.length, 2);
  assert.notEqual(obs.played[1], first);

  press({ folder: join(folder, "nowhere") });
  // The key says why for a moment, then finds its look again.
  await waitFor((c) => c.event === "setImage" && c.context === "sfx" && decodeURIComponent(c.payload?.image ?? "").includes(problemDrawing("bad-folder")));
  commands.length = 0;
  await image(undefined);

  // The panel of the MMR action does not know about OBS, and must not erase its settings.
  const panel = { action: "com.pooley.rl-stream-deck-neo.mmr", context: "infobar", device: "neo" };
  send({ event: "willAppear", ...panel, payload: { controller: "Neo", coordinates: { column: 0, row: 0 }, isInMultiAction: false, resources: {}, settings: {} } });
  send({ event: "propertyInspectorDidAppear", ...panel });
  send({ event: "sendToPlugin", ...panel, payload: { type: "save", settings: { url: "ws://127.0.0.1:1" } } });
  const saved = await waitFor((c) => c.event === "setGlobalSettings");
  assert.deepEqual(saved.payload, { url: "ws://127.0.0.1:1", obs: settings });
});
