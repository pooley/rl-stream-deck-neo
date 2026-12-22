/** Runs the built plugin against a stand-in for the Stream Deck app and a real provider. */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { WebSocketServer, type WebSocket } from "ws";

const folder = fileURLToPath(new URL("../com.pooley.rl-stream-deck-neo.sdPlugin", import.meta.url));
const full = readFileSync(new URL("../protocol/v1/examples/valid/full.json", import.meta.url), "utf8");
const portOf = (server: WebSocketServer): number => (server.address() as AddressInfo).port;

interface Command {
  event: string;
  id?: string;
  context?: string;
  payload?: Record<string, any>;
}

test("the built plugin displays what the provider sends", { timeout: 20_000 }, async (t) => {
  const provider = new WebSocketServer({ host: "127.0.0.1", port: 0 });
  provider.on("connection", (client) => client.send(full));
  const app = new WebSocketServer({ host: "127.0.0.1", port: 0 });
  await Promise.all([once(provider, "listening"), once(app, "listening")]);

  const info = {
    application: { font: "", language: "en", platform: "windows", platformVersion: "11", version: "7.6.0" },
    colors: {},
    devicePixelRatio: 1,
    devices: [{ id: "neo", name: "Neo", size: { columns: 4, rows: 2 }, type: 9 }],
    plugin: { uuid: "com.pooley.rl-stream-deck-neo", version: "0.1.0.0" },
  };
  const plugin = spawn(
    process.execPath,
    ["bin/plugin.js", "-port", String(portOf(app)), "-pluginUUID", "test", "-registerEvent", "registerPlugin", "-info", JSON.stringify(info)],
    { cwd: folder, stdio: ["ignore", "inherit", "inherit"] },
  );
  t.after(() => {
    plugin.kill();
    for (const server of [app, provider]) {
      for (const client of server.clients) client.terminate();
      server.close();
    }
  });

  const [deck] = (await once(app, "connection")) as [WebSocket];
  const commands: Command[] = [];
  const url = `ws://127.0.0.1:${portOf(provider)}`;
  deck.on("message", (data) => {
    const command: Command = JSON.parse(data.toString());
    commands.push(command);
    if (command.event === "getGlobalSettings") {
      deck.send(JSON.stringify({ event: "didReceiveGlobalSettings", id: command.id, payload: { settings: {} } }));
    }
  });
  const waitFor = async (match: (command: Command) => boolean): Promise<Command> => {
    for (let i = 0; i < 500; i++) {
      const found = commands.find(match);
      if (found) return found;
      await delay(20);
    }
    throw new Error(`not received, got: ${commands.map((c) => c.event).join(", ")}`);
  };

  await waitFor(({ event }) => event === "getGlobalSettings");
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
  fromPanel({ type: "save", settings: { url: "127.0.0.1" } });
  await toPanel("status", ({ link }) => link === "bad-address");
  fromPanel({ type: "save", settings: { url } });
  await waitFor((c) => c.event === "setGlobalSettings" && c.payload?.url === url);
  await toPanel("status", ({ link }) => link === "connected");

  const feedback = await waitFor((c) => c.event === "setFeedback" && c.payload?.mmr?.value === "1131");
  assert.equal(feedback.payload?.rank.value, "D2");

  // The provider disappears: the plugin must dim the display by itself.
  for (const client of provider.clients) client.terminate();
  provider.close();
  await waitFor((c) => c.event === "setFeedback" && c.payload?.link?.enabled === true);
  await toPanel("status", ({ link }) => link === "lost");
});
