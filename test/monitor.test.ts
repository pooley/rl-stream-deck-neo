import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Display } from "../src/render/feedback.ts";
import type { SourceListener } from "../src/sources/source.ts";
import { CUT_DELAY, Monitor } from "../src/state/monitor.ts";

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

test("keeps the last values through a cut, until a new message", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { monitor, listener, shown } = setup();
  assert.equal(monitor.link, "connecting");
  listener.onMessage(example("valid/full"));
  assert.equal(monitor.link, "connected");
  assert.equal(shown().linkLost, false);
  listener.onDown();
  assert.equal(monitor.link, "lost");
  t.mock.timers.tick(CUT_DELAY - 1);
  listener.onDown();
  assert.equal(shown().linkLost, false, "a short cut does not blink");
  t.mock.timers.tick(1);
  assert.equal(shown().linkLost, true, "a new failure does not start the wait again");
  assert.equal(shown().snapshot.mmr, 1131);
  listener.onMessage(example("valid/supersonic-legend"));
  assert.equal(shown().linkLost, false);
  assert.equal(shown().snapshot.mmr, 1912);
  listener.onDown();
  listener.onMessage(example("valid/full"));
  t.mock.timers.tick(CUT_DELAY);
  assert.equal(shown().linkLost, false, "back in time");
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

test("puts the names of the settings in an activity, and leaves the rest as sent", () => {
  const { monitor, listener } = setup();
  const message = JSON.parse(example("valid/activity"));
  message.activity.endsAt = new Date(Date.now() + 60_000).toISOString();
  const texts = (title: string | null, detail: string | null) => {
    listener.onMessage(JSON.stringify({ ...message, activity: { ...message.activity, title, detail } }));
    assert.ok(monitor.display.kind === "activity");
    return [monitor.display.activity.title, monitor.display.activity.detail];
  };
  assert.deepEqual(texts("Points / Effet de voix", "STREAMER → Robot"), ["Points / Effet de voix", "STREAMER → Robot"]);
  monitor.setNames({ streamer: "Éloïse", points: " Pépites " });
  assert.deepEqual(texts("Points / Effet de voix", "STREAMER → A → B"), ["Pépites / Effet de voix", "Éloïse → A → B"]);
  assert.deepEqual(texts("Voice effect", null), ["Voice effect", null]);
  monitor.setNames({ streamer: "Alex", points: "  " });
  assert.deepEqual(texts("Points / Effet de voix", "STREAMER → Robot"), ["Points / Effet de voix", "Alex → Robot"]);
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

test("says why nothing comes, until the first message", (t) => {
  const { monitor, listener, text, shown } = setup();
  listener.onFailure("unreachable");
  assert.deepEqual([text(), monitor.problem], ["unreachable", "unreachable"]);
  listener.onFailure("refused", "HTTP 401");
  assert.equal(text(), "refused");
  listener.onMessage(example("valid/full"));
  assert.equal(monitor.problem, null);
  // From then on, a failure is a cut: the last values stay.
  t.mock.timers.enable({ apis: ["setTimeout"] });
  listener.onDown();
  listener.onFailure("unreachable");
  t.mock.timers.tick(CUT_DELAY);
  assert.equal(shown().linkLost, true);
  assert.equal(monitor.problem, null);
});

test("shows the session for a moment after each match, once the new MMR has been seen", (t) => {
  const { monitor, listener } = setup();
  const start = Date.parse("2026-01-31T18:30:00Z");
  t.mock.timers.enable({ apis: ["Date"], now: start });
  const at = (seconds: number) => {
    t.mock.timers.setTime(start + seconds * 1000);
    return monitor.display.kind;
  };
  const full = JSON.parse(example("valid/full"));
  let mmr = full.mmr;
  const send = (more = {}) => listener.onMessage(JSON.stringify({ ...full, mmr, session: { ...full.session, history: [...full.session.history, ...(mmr === full.mmr ? [] : [mmr])] }, ...more }));
  send();
  assert.equal(at(5), "snapshot", "no match yet: the first message is not one");
  mmr += 9;
  send();
  assert.equal(at(8), "snapshot");
  assert.ok(monitor.display.kind === "snapshot" && monitor.display.sessionIn === 1_000);
  assert.equal(at(9), "session");
  send();
  assert.equal(at(18), "session", "the same message again changes nothing");
  assert.equal(at(19), "snapshot");
  assert.ok(monitor.display.kind === "snapshot" && !monitor.display.sessionIn && !monitor.display.condensed);

  // An alert covers it: it starts over afterwards.
  mmr += 9;
  send();
  assert.equal(at(24), "session");
  const alerts = [{ id: "a", type: "follow", user: "Viewer_34", seconds: 8 }];
  send({ alerts });
  assert.equal(at(25), "alert");
  const under = () => (monitor.display.kind === "alert" ? monitor.display.under : null);
  assert.ok(under()?.kind === "session", "the alert crosses what was there");
  assert.equal(at(32), "alert");
  assert.equal(under()?.kind, "snapshot");
  assert.equal(at(33), "session");
  assert.equal(at(41), "session");
  assert.equal(at(43), "snapshot");

  // Another account is not a match.
  send({ account: "ALT" });
  assert.equal(at(50), "snapshot");
  monitor.setView(0);
  mmr += 9;
  send({ account: "ALT" });
  assert.equal(at(55), "snapshot", "everything is on one page");
  assert.ok(monitor.display.kind === "snapshot" && monitor.display.condensed);
});

test("a program gives its alerts and activities whatever the source of the MMR", (t) => {
  const start = Date.parse("2026-01-31T18:30:00Z");
  t.mock.timers.enable({ apis: ["Date"], now: start });
  const monitor = new Monitor(() => {});
  const listeners: SourceListener[] = [];
  const source = () => ({ start: (l: SourceListener) => void listeners.push(l), stop: () => {} });
  monitor.setSource(source(), source());
  const [log, program] = listeners as [SourceListener, SourceListener];
  const send = (more: object) => program.onMessage(JSON.stringify({ protocol: "rl-mmr", version: "1.3", ...more }));
  const shown = (): Display => monitor.display;
  const alerts = [{ id: "a", type: "follow", user: "Viewer_34", seconds: 8 }];
  assert.equal(monitor.programStatus.link, "connecting");
  log.onFailure("no-search");

  // Before any MMR.
  send({ alerts });
  assert.equal(monitor.programStatus.link, "connected");
  const first = shown();
  assert.ok(first.kind === "alert" && first.under.kind === "message" && first.under.id === "no-search");
  t.mock.timers.setTime(start + 8_000);
  assert.equal(shown().kind, "message");

  // The messages of the log neither bring the alert back nor end the activity.
  log.onMessage(example("valid/full"));
  send({ alerts });
  assert.equal(shown().kind, "snapshot");
  const { activity } = JSON.parse(example("valid/activity"));
  send({ activity });
  log.onMessage(example("valid/full"));
  assert.equal(shown().kind, "activity");

  // The program closes: the MMR does not depend on it.
  t.mock.timers.setTime(start + 60_000);
  program.onDown();
  assert.equal(monitor.programStatus.link, "lost");
  const last = shown();
  assert.ok(last.kind === "snapshot" && !last.linkLost);
  send({ alerts: [{ id: "b" }] });
  assert.match(monitor.programStatus.refusal ?? "", /alerts\[0\]/);
  assert.equal(shown().kind, "snapshot");
});
