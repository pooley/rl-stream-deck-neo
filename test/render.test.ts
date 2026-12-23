import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Ajv } from "ajv";
import { parseSnapshot, type Snapshot } from "../src/protocol/snapshot.ts";
import { buildFeedback, ITEM_KEYS, type Feedback, type ItemKey } from "../src/render/feedback.ts";
import { graph } from "../src/render/images.ts";

const json = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const layout = json("../com.pooley.rl-stream-deck-neo.sdPlugin/layouts/infobar.json");

function example(name: string): Snapshot {
  const url = new URL(`../protocol/v1/examples/valid/${name}.json`, import.meta.url);
  const result = parseSnapshot(readFileSync(url, "utf8"));
  assert.ok(result.ok);
  return result.snapshot;
}

function render(snapshot: Snapshot, linkLost = false, emblem: string | null = null): Feedback {
  return buildFeedback({ kind: "snapshot", snapshot, emblem, linkLost });
}

function value(feedback: Feedback, key: ItemKey): string | null {
  const item = feedback[key];
  return item.enabled ? item.value : null;
}

const visible = (feedback: Feedback): string[] => ITEM_KEYS.filter((key) => feedback[key].enabled);

test("the layout follows Elgato's schema", () => {
  const ajv = new Ajv({ strict: false, allErrors: true });
  const schema = json("../node_modules/@elgato/schemas/streamdeck/plugins/layout.json");
  assert.ok(ajv.validate(schema, layout), JSON.stringify(ajv.errors, null, 2));
});

test("the layout stays within 232 x 50 px, one depth per item", () => {
  for (const { key, rect: [x, y, width, height] } of layout.items) {
    assert.ok(x >= 0 && y >= 0 && x + width <= 232 && y + height <= 50, key);
  }
  const depths = layout.items.map((item: { zOrder: number }) => item.zOrder);
  assert.equal(new Set(depths).size, depths.length);
});

test("the layout and the renderer know the same items", () => {
  const keys = layout.items.map((item: { key: string }) => item.key);
  assert.deepEqual(keys.sort(), [...ITEM_KEYS].sort());
});

test("shows a full snapshot", () => {
  const feedback = render(example("full"));
  assert.deepEqual(visible(feedback), [
    "graph", "glow", "emblem", "rank", "division", "account", "playlist", "mmr", "arrow", "change-up",
    "wins-label", "wins", "losses-label-1", "losses-1", "start-1", "delta",
  ]);
  assert.equal(value(feedback, "rank"), "D2");
  assert.equal(value(feedback, "mmr"), "1131");
  assert.equal(value(feedback, "change-up"), "4");
  assert.equal(value(feedback, "start-1"), "1124");
  assert.equal(value(feedback, "delta"), "+7");
});

test("moves the neighbours of longer numbers", () => {
  const snapshot = example("full");
  snapshot.session = { ...snapshot.session, wins: 12, losses: 18, delta: -108, lastDelta: -10 };
  const feedback = render(snapshot);
  assert.equal(value(feedback, "losses-2"), "18");
  assert.equal(value(feedback, "losses-1"), null);
  assert.equal(value(feedback, "start-3"), "1239");
  assert.equal(value(feedback, "delta"), "−108");
  assert.equal(value(feedback, "change-down"), "10");
  assert.equal(value(feedback, "change-up"), null);
});

test("joins the account and a playlist name that is not two characters long", () => {
  const feedback = render({ ...example("full"), playlist: "hoops" });
  assert.equal(value(feedback, "context"), "MAIN hoops");
  assert.equal(value(feedback, "playlist"), null);
});

test("shows a dash and no starting MMR when the MMR is unknown", () => {
  const feedback = render(example("unknown-mmr"));
  assert.equal(value(feedback, "mmr"), "–");
  assert.deepEqual(visible(feedback), [
    "account", "playlist", "mmr", "wins-label", "wins", "losses-label-1", "losses-1",
  ]);
});

test("hides the graph with a single point or an inconsistent history", () => {
  assert.equal(value(render(example("session-start")), "graph"), null);
  assert.equal(value(render(example("history-mismatch")), "graph"), null);
});

test("dims old values and signals them when stale or disconnected", () => {
  for (const feedback of [render(example("stale")), render(example("full"), true)]) {
    assert.ok(feedback.mmr.enabled && feedback.mmr.opacity === 0.5);
    assert.ok(feedback.link.enabled && feedback.link.opacity === 1);
  }
});

test("prefers the emblem of the folder to the fallback", () => {
  assert.equal(value(render(example("full"), false, "data:image/png;base64,AA=="), "emblem"), "data:image/png;base64,AA==");
  assert.match(value(render(example("full")), "emblem") ?? "", /^<svg /);
});

test("a message replaces everything else", () => {
  assert.deepEqual(visible(buildFeedback({ kind: "message", id: "connecting" })), ["message"]);
  assert.equal(value(buildFeedback({ kind: "message", id: "connecting" }, "fr"), "message"), "Connexion…");
});

test("draws a flat line for a constant MMR", () => {
  assert.match(graph([1000, 1000], "#ffffff") ?? "", /M0\.0 14\.5L105\.0 14\.5/);
});
