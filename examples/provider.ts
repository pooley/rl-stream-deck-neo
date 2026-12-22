/**
 * Minimal provider: simulates a session, with a match every few seconds.
 * Usage: npm run example -- [port] [seconds between matches]
 */
import { WebSocketServer } from "ws";

const port = Number(process.argv[2] ?? 8765);
const seconds = Number(process.argv[3] ?? 5);

const start = 1220;
const history = [start];
let wins = 0;
let losses = 0;

function snapshot(): string {
  const mmr = history.at(-1)!;
  return JSON.stringify({
    protocol: "rl-mmr",
    version: "1.0",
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
  });
}

const server = new WebSocketServer({
  host: "127.0.0.1",
  port,
  // Web pages always send an Origin header. Refusing it keeps them from reading your data.
  verifyClient: ({ origin }: { origin?: string }) => !origin,
});

server.on("connection", (client) => client.send(snapshot()));

setInterval(() => {
  const won = Math.random() < 0.55;
  won ? wins++ : losses++;
  history.push(history.at(-1)! + (won ? 9 : -9));
  if (history.length > 200) history.shift();
  for (const client of server.clients) client.send(snapshot());
}, seconds * 1000);

server.on("listening", () => console.log(`Demo provider on ws://127.0.0.1:${port}`));
