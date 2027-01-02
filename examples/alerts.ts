/**
 * Minimal alert program: turns a web request into an alert on the Infobar. Any bot that can call an address when someone follows,
 * subscribes or tips can use it. It gives no MMR: made for the automatic mode, see docs/alerts.md.
 * Usage: npm run alerts -- [port], then open http://127.0.0.1:8766/alert?type=follow&user=Viewer_34 with your bot
 */
import { createServer } from "node:http";
import { WebSocketServer } from "ws";

const port = Number(process.argv[2] ?? 8766);
const TYPES = ["follow", "sub", "gift", "tip", "cheer", "raid"];
/** An alert stays in the messages for a while, so that a plugin that reads over HTTP does not miss it. */
const LIFE = 30_000;

let count = 0;
let alerts: { id: string; sentAt: number }[] = [];

function message(): string {
  alerts = alerts.filter(({ sentAt }) => Date.now() - sentAt < LIFE).slice(-20);
  return JSON.stringify({ protocol: "rl-mmr", version: "1.3", alerts: alerts.map(({ sentAt, ...alert }) => alert) });
}

/** The reason of a refusal, or null when the alert is on its way. */
function add(query: URLSearchParams): string | null {
  const type = query.get("type") ?? "";
  const text = (name: string, max: number) => [...(query.get(name) ?? "").trim()].slice(0, max).join("").trim();
  const user = text("user", 40);
  const amount = query.get("amount") ? Number(query.get("amount")) : null;
  if (!TYPES.includes(type)) return `type must be one of: ${TYPES.join(", ")}`;
  if (!user) return "user is missing";
  if (amount !== null && !(amount >= 0 && amount <= 9_999_999)) return "amount must be a number";
  const sentAt = Date.now();
  alerts.push({
    id: `${sentAt}-${++count}`, sentAt,
    ...{ type, user, amount, currency: text("currency", 3) || null, recipient: text("recipient", 40) || null, seconds: type === "raid" ? 12 : 8 },
  });
  return null;
}

const http = createServer((request, response) => {
  // Browsers say where a request comes from: a web page must not be able to send alerts, nor to read them.
  const site = request.headers["sec-fetch-site"];
  if (request.headers.origin || (site && site !== "none")) return void response.writeHead(403).end();
  const url = new URL(request.url ?? "/", "http://127.0.0.1");
  if (url.pathname !== "/alert") return void response.setHeader("Content-Type", "application/json").end(message());
  const refusal = add(url.searchParams);
  if (refusal) return void response.writeHead(400).end(refusal);
  for (const client of sockets.clients) client.send(message());
  response.end("ok");
});
const sockets = new WebSocketServer({ server: http, verifyClient: ({ origin }: { origin?: string }) => !origin });
sockets.on("connection", (client) => client.send(message()));

http.listen(port, "127.0.0.1", () => {
  const { port: used } = http.address() as { port: number };
  console.log(`Address for the plugin: ws://127.0.0.1:${used}\nTo try it, open http://127.0.0.1:${used}/alert?type=follow&user=Viewer_34`);
});
