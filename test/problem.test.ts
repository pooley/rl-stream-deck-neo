import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PROBLEM_TIME, Stage, type StageAction } from "../src/intro/stage.ts";
import { parseProblem, problemImage, problemPicture, DRAWINGS, ICONS } from "../src/keys/problem.ts";

process.chdir(fileURLToPath(new URL("../com.pooley.rl-stream-deck-neo.sdPlugin", import.meta.url)));

test("reads what a server says of its refusal", () => {
  assert.equal(parseProblem({ ok: false }), undefined);
  assert.equal(parseProblem(null), undefined);
  assert.deepEqual(parseProblem({ icon: "not-live" }), { icon: "not-live" });
  assert.deepEqual(parseProblem({ message: "busy", icon: "toString" }), { icon: "error", text: "BUSY" });
  assert.deepEqual(parseProblem({ message: "a".repeat(40) }), { icon: "error", text: "A".repeat(12) });
});

test("each problem has its drawing, with its name or another text", () => {
  for (const drawing of DRAWINGS) assert.notEqual(problemPicture(drawing, "en"), problemPicture(drawing, "fr"));
  for (const icon of ICONS) {
    assert.match(problemPicture({ icon, text: "<A&B>" }, "fr"), />&#60;A&#38;B&#62;<\/text><\/svg>$/);
  }
});

test("the outline shrinks with the time left", () => {
  const sizes = [1, 0.75, 0.5, 0.25, 0].map((left) => problemImage("<svg></svg>", left).length);
  assert.deepEqual(sizes, [...sizes].sort((a, b) => b - a));
});

test("the reason covers the key at once, then the key gets back what was asked for in the meantime", (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  let now = 0;
  t.mock.method(performance, "now", () => now);
  const sent: [string | undefined, number | undefined][] = [];
  const action: StageAction = {
    id: "key", manifestId: "none", device: { id: "neo" }, coordinates: { column: 0, row: 0 },
    setImage: async (image, options) => void sent.push([image, options?.state]),
    setState: async () => {},
  };
  const pass = (time: number): void => {
    for (const end = now + time; now < end; ) {
      now += 100;
      t.mock.timers.tick(100);
    }
  };
  const picture = "<svg></svg>";
  const stage = new Stage();
  stage.enter(action);
  stage.explain("key", picture);
  assert.deepEqual(sent, [[problemImage(picture, 1), undefined]]);
  void stage.setImage(action, "off", { state: 0 });
  void stage.setImage(action, "on", { state: 1 });
  pass(PROBLEM_TIME);
  // 10 images per second at most.
  assert.equal(sent.length, PROBLEM_TIME / 100 + 2);
  assert.deepEqual(sent.slice(-2), [["off", 0], ["on", 1]]);

  // A new press ends it, and a key that left is not drawn any more.
  stage.explain("key", picture);
  stage.endProblem("key");
  assert.deepEqual(sent.at(-1), ["on", 1]);
  stage.explain("key", picture);
  stage.leave("key");
  const { length } = sent;
  pass(1_000);
  assert.equal(sent.length, length);
});
