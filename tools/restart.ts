/** Builds the plugin and restarts it in the Stream Deck app. `npm run watch` runs it again at each change. */
import { execSync } from "node:child_process";

try {
  execSync("npm run build", { stdio: "inherit" });
  execSync("npx streamdeck restart com.pooley.rl-stream-deck-neo", { stdio: "inherit" });
} catch {
  // The command has already printed its error. The next change tries again.
  process.exitCode = 1;
}
