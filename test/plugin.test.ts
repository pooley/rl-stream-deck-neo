/** Runs the built plugin against a stand-in for the Stream Deck app and a real provider. */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import { problemDrawing, startPlugin } from "./deck.ts";
import { drawn } from "./drawn.ts";

const full = readFileSync(new URL("../protocol/v1/examples/valid/full.json", import.meta.url), "utf8");
const portOf = (server: WebSocketServer | Server): number => (server.address() as AddressInfo).port;

const shows = (item: { value?: string } | undefined, text: string): boolean =>
  Buffer.from(item?.value?.split(",")[1] ?? "", "base64").toString("utf8").includes(text);

test("the built plugin displays what the provider sends", { timeout: 20_000 }, async (t) => {
  const provider = new WebSocketServer({ host: "127.0.0.1", port: 0 });
  provider.on("connection", (client) => client.send(full));
  await once(provider, "listening");
  t.after(() => {
    for (const client of provider.clients) client.terminate();
    provider.close();
  });
  const url = `ws://127.0.0.1:${portOf(provider)}`;
  const { deck, waitFor } = await startPlugin(t, { mode: "provider" });

  deck.send(JSON.stringify({
    event: "willAppear",
    action: "com.pooley.rl-stream-deck-neo.mmr",
    context: "infobar",
    device: "neo",
    payload: { controller: "Neo", coordinates: { column: 0, row: 0 }, isInMultiAction: false, resources: {}, settings: {} },
  }));

  const layout = await waitFor(({ event }) => event === "setFeedbackLayout");
  assert.equal(layout.context, "infobar");
  assert.equal(layout.payload?.layout, "layouts/infobar.json");
  await waitFor((c) => c.event === "setFeedback" && c.payload?.message?.value === "Set up the source");

  // The settings panel opens, then saves an address.
  const panel = { action: "com.pooley.rl-stream-deck-neo.mmr", context: "infobar", device: "neo" };
  const fromPanel = (payload: object) => deck.send(JSON.stringify({ event: "sendToPlugin", ...panel, payload }));
  const toPanel = (type: string, match: (payload: Record<string, any>) => boolean) =>
    waitFor((c) => c.event === "sendToPropertyInspector" && c.payload?.type === type && match(c.payload));
  deck.send(JSON.stringify({ event: "propertyInspectorDidAppear", ...panel }));
  fromPanel({ type: "ready" });
  await toPanel("settings", () => true);
  await toPanel("status", ({ link }) => link === "none");
  fromPanel({ type: "save", settings: { mode: "provider", url: "127.0.0.1" } });
  await toPanel("status", ({ link }) => link === "bad-address");
  fromPanel({ type: "save", settings: { mode: "provider", url } });
  await waitFor((c) => c.event === "setGlobalSettings" && c.payload?.url === url);
  await toPanel("status", ({ link }) => link === "connected");

  const feedback = await waitFor((c) => c.event === "setFeedback" && shows(c.payload?.["page-mmr"], drawn("1131", 27, 700)));
  assert.ok(shows(feedback.payload?.["page-mmr"], drawn("DIAM 2", 14.5, 800)));

  // The provider disappears: the plugin must dim the display by itself.
  for (const client of provider.clients) client.terminate();
  provider.close();
  await waitFor((c) => c.event === "setFeedback" && c.payload?.link?.enabled === true);
  await toPanel("status", ({ link }) => link === "lost");
});

test("the button sends its request and follows the on/off state", { timeout: 20_000 }, async (t) => {
  let enabled = false;
  const server = createServer((request, response) => {
    if (request.method === "POST") enabled = !enabled;
    response.end(JSON.stringify({ enabled }));
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const url = `http://127.0.0.1:${portOf(server)}`;
  // A phone running Stream Deck Mobile.
  const { commands, waitFor, send } = await startPlugin(t);
  send({ event: "deviceDidConnect", device: "phone", deviceInfo: { name: "Phone", size: { columns: 3, rows: 2 }, type: 3 } });
  const key = { action: "com.pooley.rl-stream-deck-neo.button", context: "key", device: "phone" };
  const event = (name: string, settings: object) =>
    send({
      event: name,
      ...key,
      payload: { controller: "Keypad", coordinates: { column: 0, row: 0 }, isInMultiAction: false, resources: {}, settings, state: 0 },
    });
  const settings = { url, statusUrl: url, statusField: "enabled" };

  event("willAppear", settings);
  await waitFor((c) => c.event === "setState" && c.context === "key" && c.payload?.state === 0);
  send({ event: "propertyInspectorDidAppear", ...key });
  event("keyDown", settings);
  await waitFor((c) => c.event === "setState" && c.payload?.state === 1);
  await waitFor((c) => c.event === "sendToPropertyInspector" && c.payload?.type === "outcome" && c.payload.ok);

  // The state also follows a change made elsewhere.
  commands.length = 0;
  enabled = false;
  await waitFor((c) => c.event === "setState" && c.payload?.state === 0);

  // Without a state, the key lights up for a moment. Never the check mark of the app.
  event("didReceiveSettings", { url });
  await waitFor((c) => c.event === "setImage" && c.payload?.state === 1);
  commands.length = 0;
  event("keyDown", { url });
  await waitFor((c) => c.event === "setState" && c.payload?.state === 1);
  await waitFor((c) => c.event === "setState" && c.payload?.state === 0);
  assert.ok(!commands.some((c) => c.event === "showOk"));

  event("keyDown", { url: "nowhere" });
  await waitFor((c) => c.event === "setImage" && c.context === "key" && decodeURIComponent(c.payload?.image ?? "").includes(problemDrawing("address")));
  await waitFor((c) => c.event === "sendToPropertyInspector" && c.payload?.reason === "bad-address");
});

test("holding a key sends its second request, and its second state has its own image", { timeout: 20_000 }, async (t) => {
  let scene = "none";
  const asked: string[] = [];
  const server = createServer(async (request, response) => {
    if (request.method === "POST") {
      let body = "";
      for await (const chunk of request) body += chunk;
      asked.push((scene = JSON.parse(body).scene));
    }
    response.end(JSON.stringify({ empty: scene === "empty", intro: scene === "intro" }));
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const url = `http://127.0.0.1:${portOf(server)}`;
  const { commands, waitFor, send } = await startPlugin(t);
  const icons = "icons/labeled/scenes";
  const settings = {
    url, body: '{"scene":"empty"}', statusUrl: url, statusField: "empty", offImage: `${icons}/empty-off.svg`, onImage: `${icons}/empty-on.svg`,
    longBody: '{"scene":"intro"}', longField: "intro", longImage: `${icons}/pre-intro-on.svg`,
  };
  const event = (name: string) =>
    send({
      event: name, action: "com.pooley.rl-stream-deck-neo.button", context: "key", device: "neo",
      payload: { controller: "Keypad", coordinates: { column: 0, row: 0 }, isInMultiAction: false, resources: {}, settings, state: 0 },
    });
  /** Images of the lit side, in the order they were sent. */
  const lit = () => commands.filter((c) => c.event === "setImage" && c.payload?.state === 1).map((c) => c.payload?.image);

  event("willAppear");
  await waitFor((c) => c.event === "setState" && c.payload?.state === 0);
  const [empty] = lit();

  commands.length = 0;
  event("keyDown");
  await delay(100);
  assert.deepEqual(asked, [], "a short press waits for the finger to leave");
  event("keyUp");
  await waitFor((c) => c.event === "setState" && c.payload?.state === 1);
  assert.deepEqual(asked, ["empty"]);

  commands.length = 0;
  event("keyDown");
  await waitFor((c) => c.event === "setImage" && c.payload?.state === 1);
  assert.deepEqual(asked, ["empty", "intro"], "sent while the finger is still there");
  const [intro] = lit();
  assert.ok(intro && empty && intro !== empty);
  event("keyUp");
  await delay(200);
  assert.equal(asked.length, 2, "nothing more when it leaves");

  commands.length = 0;
  event("keyDown");
  event("keyUp");
  await waitFor((c) => c.event === "setImage" && c.payload?.state === 1 && c.payload.image === empty);

  // The page changes while the finger is on the key: nothing leaves.
  event("keyDown");
  event("willDisappear");
  await delay(700);
  assert.equal(asked.length, 3);
});

test("keys on one address share its readings, and a progress bar runs until its end", { timeout: 20_000 }, async (t) => {
  let answer: object = { a: { on: false }, b: { on: false } };
  let reads = 0;
  const server = createServer((request, response) => {
    if (request.method === "POST") answer = { a: { on: true, timer: null }, b: { on: false } };
    else reads++;
    response.end(JSON.stringify(answer));
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const url = `http://127.0.0.1:${portOf(server)}`;
  const { commands, waitFor, send } = await startPlugin(t);
  const event = (name: string, id: string) =>
    send({
      event: name,
      action: "com.pooley.rl-stream-deck-neo.button",
      context: id,
      device: "neo",
      payload: {
        controller: "Keypad",
        coordinates: { column: id === "a" ? 0 : 1, row: 0 },
        isInMultiAction: false,
        resources: {},
        settings: { url, statusUrl: url, statusField: `${id}.on`, progressField: `${id}.timer` },
        state: 0,
      },
    });
  const state = (id: string, value: number) =>
    waitFor((c) => c.event === "setState" && c.context === id && c.payload?.state === value);
  const image = (id: string, drawn: boolean) =>
    waitFor((c) => c.event === "setImage" && c.context === id && Boolean(c.payload?.image) === drawn && c.payload?.state === 1);

  event("willAppear", "a");
  event("willAppear", "b");
  await state("a", 0);
  await state("b", 0);
  assert.equal(reads, 1);

  event("keyDown", "a");
  await state("a", 1);
  assert.equal(reads, 2);

  // Something else takes over for a while: b counts down, then a comes back.
  commands.length = 0;
  answer = { a: { on: false }, b: { on: true, timer: { startedAt: Date.now(), endsAt: Date.now() + 5_000 } } };
  await state("a", 0);
  await state("b", 1);
  await image("b", true);
  assert.equal(commands.some((c) => c.event === "setImage" && c.context === "a"), false);
  commands.length = 0;
  answer = { a: { on: true }, b: { on: false } };
  await image("b", false);
  await state("a", 1);
  await state("b", 0);
});

test("a folder of images is played in a loop while the key is off", { timeout: 20_000 }, async (t) => {
  let on = false;
  const server = createServer((_, response) => response.end(JSON.stringify(on))).listen(0, "127.0.0.1");
  await once(server, "listening");
  const folder = await mkdtemp(join(tmpdir(), "frames-"));
  t.after(async () => {
    server.closeAllConnections();
    server.close();
    await rm(folder, { recursive: true });
  });
  const svg = (n: number) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><path d="M${n} 0"/></svg>`;
  for (const n of [1, 2, 10]) await writeFile(join(folder, `${n}.svg`), svg(n));
  const { commands, waitFor, send } = await startPlugin(t);
  const event = (name: string) =>
    send({
      event: name,
      action: "com.pooley.rl-stream-deck-neo.button",
      context: "loop",
      device: "neo",
      payload: { controller: "Keypad", coordinates: { column: 0, row: 0 }, isInMultiAction: false, resources: {}, settings: { statusUrl: `http://127.0.0.1:${portOf(server)}`, offImage: folder }, state: 0 },
    });
  const images = () => commands.filter((c) => c.event === "setImage" && c.payload?.state === 0).map((c) => c.payload?.image);
  event("willAppear");
  await waitFor(() => images().length >= 5);
  const [first, second, third, ...again] = images();
  assert.equal(new Set([first, second, third]).size, 3);
  assert.deepEqual(again.slice(0, 2), [first, second]);

  on = true;
  await waitFor((c) => c.event === "setState" && c.payload?.state === 1);
  commands.length = 0;
  await delay(400);
  assert.deepEqual(images(), [], "nothing is drawn while the key is on");
  on = false;
  await waitFor(() => images().length > 0);
  assert.equal(images()[0], first);
  event("willDisappear");
  await delay(200);
  commands.length = 0;
  await delay(300);
  assert.deepEqual(images(), []);
});

test("the Infobar counts an activity down, then shows the MMR again by itself", { timeout: 20_000 }, async (t) => {
  const provider = new WebSocketServer({ host: "127.0.0.1", port: 0 });
  provider.on("connection", (client) => {
    const activity = { label: "Robot voice", startedAt: new Date().toISOString(), endsAt: new Date(Date.now() + 2_500).toISOString() };
    client.send(JSON.stringify({ ...JSON.parse(full), activity }));
  });
  await once(provider, "listening");
  t.after(() => {
    for (const client of provider.clients) client.terminate();
    provider.close();
  });
  const { commands, waitFor, send } = await startPlugin(t);
  send({
    event: "willAppear",
    action: "com.pooley.rl-stream-deck-neo.mmr",
    context: "infobar",
    device: "neo",
    payload: { controller: "Neo", coordinates: { column: 0, row: 0 }, isInMultiAction: false, resources: {}, settings: {} },
  });
  send({ event: "didReceiveGlobalSettings", payload: { settings: { url: `ws://127.0.0.1:${portOf(provider)}` } } });
  const started = await waitFor((c) => c.payload?.["activity-label"]?.value === "Robot voice");
  // The app refuses plain SVG text, and then ignores the items that follow.
  assert.match(started.payload?.["activity-icon"]?.value, /^data:image\/svg\+xml;base64,/);
  assert.doesNotMatch(JSON.stringify(started.payload), /<svg/);
  await waitFor((c) => c.payload?.["activity-time"]?.value === "00:01");
  commands.length = 0;
  await waitFor((c) => shows(c.payload?.["page-mmr"], drawn("1131", 27, 700)) && c.payload?.["activity-label"]?.enabled === false);
});

test("a provider that starts plays the intro: the keys from black, the picture, then the MMR", { timeout: 30_000 }, async (t) => {
  const { commands, waitFor, send } = await startPlugin(t);
  // An address where nothing answers yet.
  const free = createServer().listen(0, "127.0.0.1");
  await once(free, "listening");
  const port = portOf(free);
  free.close();
  const picture = fileURLToPath(new URL("../com.pooley.rl-stream-deck-neo.sdPlugin/imgs/plugin.png", import.meta.url));
  send({ event: "didReceiveGlobalSettings", payload: { settings: { url: `ws://127.0.0.1:${port}`, intro: { enabled: true, picture } } } });
  const appear = (action: string, context: string, controller: string) =>
    send({
      event: "willAppear",
      action: `com.pooley.rl-stream-deck-neo.${action}`,
      context,
      device: "neo",
      payload: { controller, coordinates: { column: 0, row: 0 }, isInMultiAction: false, resources: {}, settings: {}, state: 0 },
    });
  appear("mmr", "infobar", "Neo");
  appear("button", "key", "Keypad");
  await delay(5_200);
  commands.length = 0;
  const provider = new WebSocketServer({ host: "127.0.0.1", port });
  provider.on("connection", (client) => client.send(full));
  t.after(() => {
    for (const client of provider.clients) client.terminate();
    provider.close();
  });

  const opacity = (key: string, value: number) =>
    waitFor((c) => c.event === "setFeedback" && c.payload?.[key]?.enabled === true && c.payload[key].opacity === value);
  await opacity("intro", 1);
  await opacity("page-mmr", 1);
  const images = commands.filter((c) => c.event === "setImage" && c.context === "key").map((c) => c.payload?.image);
  assert.ok(images.length > 4 && images.slice(1, -1).every((image) => image.includes("fill-opacity")));
  assert.equal(images.at(-1), undefined, "the key has its own image again");
  const shown = commands.filter((c) => c.event === "setFeedback");
  const first = shown.findIndex((c) => c.payload?.["page-mmr"]?.enabled);
  assert.ok(shown.slice(0, first).some((c) => c.payload?.intro?.enabled));
  assert.ok(shown[first]?.payload?.["page-mmr"].opacity < 1);
});

test("without a provider, reads the MMR in the log of the game, with the emblems of the plugin", { timeout: 20_000 }, async (t) => {
  const folder = await mkdtemp(join(tmpdir(), "log-"));
  t.after(() => rm(folder, { recursive: true }));
  const logPath = join(folder, "Launch.log");
  const { waitFor, send } = await startPlugin(t, { logPath });
  const panel = { action: "com.pooley.rl-stream-deck-neo.mmr", context: "infobar", device: "neo" };
  send({ event: "willAppear", ...panel, payload: { controller: "Neo", coordinates: { column: 0, row: 0 }, isInMultiAction: false, resources: {}, settings: {} } });
  send({ event: "propertyInspectorDidAppear", ...panel });
  await waitFor((c) => c.event === "setFeedback" && c.payload?.message?.value === "Game log not found");
  await writeFile(logPath, [
    "Log: Log file open, 30/09/2026 17:03:55",
    "[0037.70] Matchmaking: Pre-divide PartyLeaderMMR: 40.9274",
    "[0037.70] Matchmaking: StartMatchmaking at 2026-09-30 15:04:32 in EU5 for playlists 13 on game server ",
    "",
  ].join("\r\n"));
  const page = await waitFor((c) => c.event === "setFeedback" && shows(c.payload?.["page-mmr"], drawn("919", 27, 700)));
  assert.ok(shows(page.payload?.["page-mmr"], drawn("~DIAM 2", 14.5, 800)));
  await waitFor((c) => c.event === "setFeedback" && shows(c.payload?.["page-emblem"], "data:image/png;base64,"));
  await waitFor((c) => c.event === "sendToPropertyInspector" && c.payload?.type === "status" && c.payload.link === "log");
});

test("the demo runs in the Infobar without any provider, and a new address ends it", { timeout: 20_000 }, async (t) => {
  const { commands, waitFor, send } = await startPlugin(t, { mode: "provider" });
  const panel = { action: "com.pooley.rl-stream-deck-neo.mmr", context: "infobar", device: "neo" };
  send({ event: "willAppear", ...panel, payload: { controller: "Neo", coordinates: { column: 0, row: 0 }, isInMultiAction: false, resources: {}, settings: {} } });
  send({ event: "propertyInspectorDidAppear", ...panel });
  const fromPanel = (payload: object) => send({ event: "sendToPlugin", ...panel, payload });
  const status = (link: string) => waitFor((c) => c.event === "sendToPropertyInspector" && c.payload?.type === "status" && c.payload.link === link);
  await waitFor((c) => c.event === "setFeedback" && c.payload?.message?.value === "Set up the source");

  fromPanel({ type: "demo", on: true });
  await waitFor((c) => c.event === "setFeedback" && shows(c.payload?.["page-mmr"], drawn("DEMO", 9, 600).slice(0, 80)));
  await status("demo");
  fromPanel({ type: "demo", on: false });
  commands.length = 0;
  await waitFor((c) => c.event === "setFeedback" && c.payload?.message?.value === "Set up the source");
  fromPanel({ type: "demo", on: true });
  await status("demo");
  fromPanel({ type: "save", settings: { url: "ws://127.0.0.1:1" } });
  await status("unreachable");
  await waitFor((c) => c.event === "setFeedback" && c.payload?.message?.value === "Provider not found");
  assert.equal(commands.some((c) => c.event === "setGlobalSettings" && "demo" in (c.payload ?? {})), false);

  fromPanel({ type: "test-provider", settings: { url: "ws://127.0.0.1:1" } });
  const answer = await waitFor((c) => c.event === "sendToPropertyInspector" && c.payload?.type === "test");
  assert.equal(answer.payload?.result.reason, "unreachable");
  // Neither OBS nor any key is needed.
  assert.equal(commands.some((c) => c.event === "setImage"), false);
});

test("in automatic mode, the alerts of the example program show over the MMR of the log", { timeout: 20_000 }, async (t) => {
  const program = spawn(process.execPath, ["examples/alerts.ts", "0"], { cwd: fileURLToPath(new URL("..", import.meta.url)), stdio: ["ignore", "pipe", "inherit"] });
  const folder = await mkdtemp(join(tmpdir(), "log-"));
  t.after(async () => {
    program.kill();
    await rm(folder, { recursive: true });
  });
  const [line] = await once(program.stdout, "data");
  const port = /127\.0\.0\.1:(\d+)/.exec(String(line))![1];
  const { waitFor, send } = await startPlugin(t, { mode: "automatic", logPath: join(folder, "Launch.log"), url: `ws://127.0.0.1:${port}` });
  const panel = { action: "com.pooley.rl-stream-deck-neo.mmr", context: "infobar", device: "neo" };
  send({ event: "willAppear", ...panel, payload: { controller: "Neo", coordinates: { column: 0, row: 0 }, isInMultiAction: false, resources: {}, settings: {} } });
  send({ event: "propertyInspectorDidAppear", ...panel });
  send({ event: "sendToPlugin", ...panel, payload: { type: "ready" } });
  await waitFor((c) => c.event === "sendToPropertyInspector" && c.payload?.type === "status" && c.payload.program?.link === "connected");

  const call = (query: string, headers = {}) => fetch(`http://127.0.0.1:${port}/alert?${query}`, { headers });
  assert.equal((await call("type=nothing&user=A")).status, 400);
  assert.equal((await call("type=follow&user=A", { Origin: "https://example.com" })).status, 403);
  assert.equal((await call("type=raid&user=Viewer_34&amount=42")).status, 200);
  await waitFor((c) => c.event === "setFeedback" && c.payload?.["alert-back"]?.enabled);
});
