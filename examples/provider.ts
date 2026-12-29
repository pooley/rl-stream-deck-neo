/**
 * Minimal provider: simulates a session, with a match every few seconds, and now and then a voice effect or a stream alert.
 * The same address works over WebSocket (ws://) and HTTP (http://): a real provider only needs one of them.
 * Usage: npm run example -- [port] [seconds between matches]
 */
import { createServer } from "node:http";
import { WebSocketServer } from "ws";

const port = Number(process.argv[2] ?? 8765);
const seconds = Number(process.argv[3] ?? 5);

const start = 1220;
const history = [start];
let wins = 0;
let losses = 0;

// Optional parts of the protocol: something that lasts a known time, and stream alerts.
const samples = [
  { type: "follow", user: "Viewer_34", seconds: 6 },
  { type: "tip", user: "Viewer_56", amount: 12.5, currency: "€", seconds: 6 },
  { type: "raid", user: "StreamerRL_1", amount: 42, seconds: 8 },
];
let activity: object | null = null;
let alerts: { id: string; sentAt: number }[] = [];

function snapshot(): string {
  const mmr = history.at(-1)!;
  // An alert stays in the messages for 30 seconds, so that a slow HTTP reader does not miss it.
  alerts = alerts.filter(({ sentAt }) => Date.now() - sentAt < 30_000);
  return JSON.stringify({
    protocol: "rl-mmr",
    version: "1.2",
    updatedAt: new Date().toISOString(),
    account: "DEMO",
    playlist: "2s",
    rank: { id: "champion_1", division: 2 },
    mmr,
    session: {
      delta: mmr - start,
      lastDelta: history.length > 1 ? mmr - history.at(-2)! : null,
      wins,
      losses,
      history,
    },
    activity,
    alerts: alerts.map(({ sentAt, ...alert }) => alert),
  });
}

// HTTP: the plugin reads the address again every few seconds.
const http = createServer((_, response) => {
  response.setHeader("Content-Type", "application/json");
  response.end(snapshot());
});

// WebSocket: a message at once, then one at each change.
const server = new WebSocketServer({
  server: http,
  // Web pages always send an Origin header. Refusing it keeps them from reading your data.
  verifyClient: ({ origin }: { origin?: string }) => !origin,
});

server.on("connection", (client) => client.send(snapshot()));

let matches = 0;
setInterval(() => {
  const won = Math.random() < 0.55;
  won ? wins++ : losses++;
  history.push(history.at(-1)! + (won ? 9 : -9));
  if (history.length > 200) history.shift();

  matches++;
  if (matches % 6 === 2) {
    const sample = samples[Math.floor(matches / 6) % samples.length]!;
    alerts.push({ id: `${Date.now()}`, sentAt: Date.now(), ...sample });
  }
  if (matches % 6 === 5) {
    const now = Date.now();
    activity = {
      title: "Points / Voice effect",
      label: "VIEWER_34",
      detail: "STREAMER → Robot voice",
      color: "#fd33ca",
      startedAt: new Date(now).toISOString(),
      endsAt: new Date(now + 15_000).toISOString(),
    };
  }
  for (const client of server.clients) client.send(snapshot());
}, seconds * 1000);

http.listen(port, "127.0.0.1", () => console.log(`Demo provider on ws://127.0.0.1:${port} and http://127.0.0.1:${port}`));
