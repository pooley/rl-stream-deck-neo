import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { BLACK, fadedImage } from "../src/intro/fade.ts";
import { openPicture } from "../src/intro/picture.ts";
import { Stage, type StageAction } from "../src/intro/stage.ts";
import { infobarScene, introEnd, rowOpacity, rowsEnd } from "../src/intro/timeline.ts";
import { buildFeedback } from "../src/render/feedback.ts";
import { Monitor } from "../src/state/monitor.ts";
import type { SourceListener } from "../src/sources/source.ts";

const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><circle r="9"/></svg>';

test("the second row starts when the first one is there", () => {
  const rows = (elapsed: number) => [rowOpacity(0, elapsed), rowOpacity(1, elapsed)];
  assert.deepEqual(rows(0), [0, 0]);
  const [first, second] = rows(450);
  assert.ok(first! > 0 && first! < 1 && second === 0);
  assert.deepEqual(rows(700), [1, 0]);
  assert.deepEqual(rows(rowsEnd([0, 1, 0])), [1, 1]);
  assert.equal(rowsEnd([]), 0);
});

test("the picture waits for the keys: one image fades in and out, several are played as they are", () => {
  const opacity = (elapsed: number) => infobarScene(1, 1_200, elapsed).opacity;
  assert.equal(opacity(1_100), 0);
  assert.ok(opacity(1_500) > 0 && opacity(1_500) < 1);
  assert.equal(opacity(2_500), 1);
  assert.equal(infobarScene(1, 1_200, introEnd(1, 1_200)).kind, "display");
  assert.equal(infobarScene(24, 1_200, 1_100).opacity, 0);
  assert.deepEqual(infobarScene(24, 1_200, 1_250), { kind: "picture", frame: 0, opacity: 1 });
  assert.deepEqual(infobarScene(24, 1_200, 3_550), { kind: "picture", frame: 23, opacity: 1 });
  assert.equal(infobarScene(24, 1_200, 3_600).kind, "display");
  assert.deepEqual(infobarScene(0, 1_200, 1_000), { kind: "picture", frame: 0, opacity: 0 });
});

test("the usual display fades in after the picture", () => {
  const under = { kind: "message", id: "connecting" } as const;
  const picture = buildFeedback({ kind: "intro", picture: "data:,x", opacity: 0.52, under: null });
  assert.deepEqual(picture.intro, { enabled: true, value: "data:,x", opacity: 0.5 });
  assert.deepEqual(picture.message, { enabled: false });
  const after = buildFeedback({ kind: "intro", picture: null, opacity: 0.3, under });
  assert.ok(after.message.enabled && after.message.opacity === 0.3);
  assert.deepEqual(after.intro, { enabled: false });
});

test("darkens an SVG in its own box, and any other image inside a new one", () => {
  const read = (uri: string) => decodeURIComponent(uri.slice(uri.indexOf(",") + 1));
  assert.equal(fadedImage(svg, 0), BLACK);
  assert.equal(fadedImage(svg, 1), svg);
  const encoded = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  for (const image of [svg, encoded, `data:image/svg+xml;charset=utf8,${encodeURIComponent(svg)}`]) {
    assert.match(read(fadedImage(image, 0.25)), /<circle r="9"\/><rect x="0" y="0" width="96" height="96" fill="#000000" fill-opacity="0.75"\/><\/svg>$/);
  }
  const png = `data:image/png;base64,${PIXEL.toString("base64")}`;
  assert.ok(read(fadedImage(png, 0.25)).includes(`xlink:href="${png}"`));
});

test("reads an image, or a folder in the order of its numbers", async (t) => {
  const folder = mkdtempSync(join(tmpdir(), "intro-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  assert.deepEqual(await openPicture(folder), { ok: false, error: "no-image" });
  for (const name of ["10", "2", "1"]) writeFileSync(join(folder, `${name}.svg`), svg.replace('r="9"', `r="${name}"`));
  writeFileSync(join(folder, "notes.txt"), "");
  const opened = await openPicture(folder);
  assert.ok(opened.ok);
  assert.deepEqual(opened.frames.map((frame) => /r="(\d+)"/.exec(Buffer.from(frame.split(",")[1]!, "base64").toString())?.[1]), ["1", "2", "10"]);
  writeFileSync(join(folder, "a.png"), PIXEL);
  const single = await openPicture(join(folder, "a.png"));
  assert.ok(single.ok && single.frames.length === 1);
  assert.deepEqual(await openPicture(join(folder, "notes.txt")), { ok: false, error: "unreadable" });
  assert.deepEqual(await openPicture(join(folder, "none.png")), { ok: false, error: "not-found" });
});

test("the stage holds the images during the intro, then gives them back", async (t) => {
  const sent: { id: string; image: string | undefined; state: number | undefined }[] = [];
  const key = (id: string, column: number, row: number): StageAction => ({
    id, manifestId: "none", device: { id: "neo" }, coordinates: { column, row },
    setImage: async (image, options) => void sent.push({ id, image, state: options?.state }),
    setState: async () => {},
  });
  const stage = new Stage();
  t.after(() => stage.stop());
  const [first, last] = [key("first", 0, 0), key("last", 3, 1)];
  stage.enter(last);
  stage.enter(first);
  await stage.setImage(first, svg, { state: 0 });
  assert.deepEqual(sent.splice(0), [{ id: "first", image: svg, state: 0 }]);

  assert.equal(stage.play(), 1_200);
  assert.deepEqual(sent.splice(0).map(({ image }) => image), [BLACK, BLACK]);
  // An image read late, or a state that changes, during the intro.
  await stage.setImage(last, "data:image/png;base64,AA==");
  assert.equal(sent.length, 0);
  await delay(1_500);
  const of = (id: string) => sent.filter((image) => image.id === id);
  assert.ok(of("first").length > 3 && of("last").length > 3);
  assert.deepEqual(of("first").slice(-2).map(({ image, state }) => [image, state]), [[svg, 0], [undefined, 1]]);
  assert.deepEqual(of("last").at(-1), { id: "last", image: "data:image/png;base64,AA==", state: undefined });
  sent.length = 0;
  await stage.setImage(first, undefined, { state: 0 });
  assert.equal(sent.length, 1);
});

test("the provider starts after a real absence, not after a hiccup", (t) => {
  let now = 0;
  t.mock.method(performance, "now", () => now);
  const full = JSON.stringify({ protocol: "rl-mmr", version: "1.0", account: "A", playlist: "2s", mmr: 1 });
  let starts = 0;
  let listener!: SourceListener;
  const source = { start: (l: SourceListener) => void (listener = l), stop: () => {} };
  const monitor = new Monitor(() => {}, () => starts++);
  monitor.setSource(source);
  now += 1_000;
  listener.onMessage(full);
  assert.equal(starts, 0, "it was already there");
  listener.onDown();
  now += 2_000;
  listener.onMessage(full);
  assert.equal(starts, 0);
  listener.onDown();
  now += 60_000;
  listener.onMessage("{");
  assert.equal(starts, 0);
  listener.onMessage(full);
  listener.onMessage(full);
  assert.equal(starts, 1);
});
