/** Stand-in for the Stream Deck app, with the built plugin connected to it. */
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import type { TestContext } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { WebSocketServer, type WebSocket } from "ws";

const folder = fileURLToPath(new URL("../com.pooley.rl-stream-deck-neo.sdPlugin", import.meta.url));

interface Command {
  event: string;
  id?: string;
  context?: string;
  payload?: Record<string, any>;
}

export async function startPlugin(t: TestContext, settings: object = {}) {
  const app = new WebSocketServer({ host: "127.0.0.1", port: 0 });
  await once(app, "listening");

  const info = {
    application: { font: "", language: "en", platform: "windows", platformVersion: "11", version: "7.6.0" },
    colors: {},
    devicePixelRatio: 1,
    devices: [{ id: "neo", name: "Neo", size: { columns: 4, rows: 2 }, type: 9 }],
    plugin: { uuid: "com.pooley.rl-stream-deck-neo", version: "0.3.0.0" },
  };
  const plugin = spawn(
    process.execPath,
    ["bin/plugin.js", "-port", String((app.address() as AddressInfo).port), "-pluginUUID", "test", "-registerEvent", "registerPlugin", "-info", JSON.stringify(info)],
    { cwd: folder, stdio: ["ignore", "inherit", "inherit"] },
  );
  t.after(() => {
    plugin.kill();
    for (const client of app.clients) client.terminate();
    app.close();
  });

  const [deck] = (await once(app, "connection")) as [WebSocket];
  const commands: Command[] = [];
  deck.on("message", (data) => {
    const command: Command = JSON.parse(data.toString());
    commands.push(command);
    if (command.event === "getGlobalSettings") {
      deck.send(JSON.stringify({ event: "didReceiveGlobalSettings", id: command.id, payload: { settings } }));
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
  const send = (message: object) => deck.send(JSON.stringify(message));
  return { deck, commands, waitFor, send };
}

/** The drawing of a problem, without the end that receives the outline. */
export const problemDrawing = (name: string): string =>
  readFileSync(new URL(`../com.pooley.rl-stream-deck-neo.sdPlugin/imgs/problems/en/${name}.svg`, import.meta.url), "utf8").trim().slice(0, -"</svg>".length);
