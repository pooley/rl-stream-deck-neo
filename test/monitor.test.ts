import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { SourceListener } from "../src/sources/source.ts";
import { Monitor } from "../src/state/monitor.ts";

const example = (path: string): string =>
  readFileSync(new URL(`../protocol/v1/examples/${path}.json`, import.meta.url), "utf8");

function setup() {
  let listener!: SourceListener;
  const monitor = new Monitor(() => {});
  const source = { start: (l: SourceListener) => void (listener = l), stop: () => {} };
  const text = () => (monitor.display.kind === "message" ? monitor.display.id : null);
  const shown = () => {
    assert.ok(monitor.display.kind === "snapshot");
    return monitor.display;
  };
  monitor.setSource(source);
  return { monitor, source, text, shown, listener };
}

test("explains why there is nothing to show yet", () => {
  assert.deepEqual(new Monitor(() => {}).display, { kind: "message", id: "no-source" });
  const { listener, text } = setup();
  assert.equal(text(), "connecting");
  listener.onMessage("{");
  assert.equal(text(), "invalid-data");
});

test("keeps the last values through a cut, until a new message", () => {
  const { monitor, listener, shown } = setup();
  assert.equal(monitor.link, "connecting");
  listener.onMessage(example("valid/full"));
  assert.equal(monitor.link, "connected");
  assert.equal(shown().linkLost, false);
  listener.onDown();
  assert.equal(shown().linkLost, true);
  assert.equal(monitor.link, "lost");
  assert.equal(shown().snapshot.mmr, 1131);
  listener.onMessage(example("valid/supersonic-legend"));
  assert.equal(shown().linkLost, false);
  assert.equal(shown().snapshot.mmr, 1912);
});

test("ignores an invalid message but reports it", () => {
  const { monitor, listener, shown } = setup();
  listener.onMessage(example("valid/full"));
  listener.onMessage(example("invalid/mmr-as-text"));
  assert.equal(shown().snapshot.mmr, 1131);
  assert.ok(monitor.lastResult && !monitor.lastResult.ok);
  assert.equal(monitor.lastResult.path, "mmr");
});

test("refuses another major version, then recovers", () => {
  const { listener, text, shown } = setup();
  listener.onMessage(example("valid/full"));
  listener.onMessage(example("invalid/incompatible-version"));
  assert.equal(text(), "incompatible");
  listener.onMessage(example("valid/full"));
  assert.equal(shown().snapshot.mmr, 1131);
});

test("forgets the previous source", () => {
  const { monitor, source, listener, text } = setup();
  listener.onMessage(example("valid/full"));
  monitor.setSource(source);
  assert.equal(text(), "connecting");
});
