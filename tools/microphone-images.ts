/** Draws the images the Microphone key shows at rest, from src/microphone/draw.ts. Run it after changing the drawing. */
import { writeFileSync } from "node:fs";
import { drawKey } from "../src/microphone/draw.ts";

const images = new URL("../com.pooley.rl-stream-deck-neo.sdPlugin/imgs/", import.meta.url);
writeFileSync(new URL("microphone-open.svg", images), drawKey(0));
writeFileSync(new URL("microphone-muted.svg", images), drawKey(1));
