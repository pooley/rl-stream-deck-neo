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

test("shows an activity until it ends, then the MMR again", (t) => {
  const { listener, shown, monitor } = setup();
  const start = Date.parse("2026-01-31T18:30:00Z");
  t.mock.timers.enable({ apis: ["Date"], now: start - 500 });
  listener.onMessage(example("valid/activity"));
  const timeLeft = () => (monitor.display.kind === "activity" ? monitor.display.timeLeft : null);
  assert.equal(timeLeft(), 60_000);
  t.mock.timers.setTime(start + 15_000);
  assert.equal(timeLeft(), 45_000);
  t.mock.timers.setTime(start + 60_000);
  assert.equal(shown().snapshot.mmr, 1131);
});

test("a message without the activity brings the MMR back at once", () => {
  const { listener, shown, monitor } = setup();
  const message = JSON.parse(example("valid/activity"));
  message.activity.endsAt = new Date(Date.now() + 60_000).toISOString();
  listener.onMessage(JSON.stringify(message));
  assert.equal(monitor.display.kind, "activity");
  listener.onMessage(example("valid/full"));
  assert.equal(shown().snapshot.mmr, 1131);
});

test("plays each alert once, raids first, then goes back to what was there", (t) => {
  const { listener, monitor } = setup();
  const start = Date.parse("2026-01-31T18:30:00Z");
  t.mock.timers.enable({ apis: ["Date"], now: start });
  const alert = () => (monitor.display.kind === "alert" ? monitor.display.alert.type : monitor.display.kind);
  const at = (seconds: number) => {
    t.mock.timers.setTime(start + seconds * 1000);
    return alert();
  };
  const message = JSON.parse(example("valid/alerts"));
  message.activity = JSON.parse(example("valid/activity")).activity;
  const [follow, tip, , raid] = message.alerts;

  listener.onMessage(JSON.stringify({ ...message, alerts: [follow] }));
  assert.equal(at(0), "follow");
  listener.onMessage(JSON.stringify({ ...message, alerts: [follow, tip, raid] }));
  assert.equal(at(7), "follow", "an alert is never cut");
  assert.equal(at(8), "raid");
  listener.onMessage(JSON.stringify({ ...message, alerts: [follow, tip, raid] }));
  assert.equal(at(25), "raid");
  assert.equal(at(26), "tip");
  listener.onMessage(JSON.stringify({ ...message, alerts: [] }));
  assert.equal(at(33), "tip", "it plays to the end even when the provider has forgotten it");
  assert.equal(at(34), "activity");
  assert.ok(monitor.display.kind === "activity" && monitor.display.timeLeft === 26_000);
  assert.equal(at(60), "snapshot");
});

test("a new source starts without the alerts of the previous one", () => {
  const { monitor, source, listener } = setup();
  listener.onMessage(example("valid/alerts"));
  assert.equal(monitor.display.kind, "alert");
  monitor.setSource(source);
  listener.onMessage(example("valid/full"));
  assert.equal(monitor.display.kind, "snapshot");
});
