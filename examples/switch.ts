/**
 * Minimal on/off server, to try the Request Button.
 * Usage: node examples/switch.ts [port]
 */
import { createServer } from "node:http";

const port = Number(process.argv[2] ?? 8766);
let enabled = false;

createServer((request, response) => {
  // Web pages send an Origin header with POST. Refusing it keeps them from pressing the switch.
  if (request.headers.origin) return void response.writeHead(403).end();
  if (request.method === "POST") {
    enabled = !enabled;
    console.log(enabled ? "on" : "off");
  }
  response.setHeader("Content-Type", "application/json");
  response.end(JSON.stringify({ enabled }));
}).listen(port, "127.0.0.1", () => console.log(`Demo switch on http://127.0.0.1:${port}`));
