import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { readPicture } from "../src/keys/picture.ts";
import { PAGES, profileFiles } from "../tools/example-profile.ts";

const plugin = fileURLToPath(new URL("../com.pooley.rl-stream-deck-neo.sdPlugin/", import.meta.url));

test("every icon of the example profile is shipped with the plugin", async () => {
  for (const { settings } of PAGES.flatMap(({ keys }) => keys)) {
    for (const path of [settings.offImage, settings.onImage]) {
      if (path) assert.ok(await readPicture(join(plugin, path)), path);
    }
  }
});

test("the example profile holds nothing tied to one computer", () => {
  const text = [...profileFiles().values()].join("\n");
  assert.doesNotMatch(text, /[A-Z]:\\|\/Users\/|password|token/i);
  assert.deepEqual(new Set(text.match(/https?:\/\/[^/"]+/g)), new Set(["http://127.0.0.1:3000"]));
});

test("every shipped icon is a plain drawing", () => {
  const icons = readdirSync(join(plugin, "icons"), { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".svg"));
  assert.ok(icons.length > 100);
  for (const file of icons) {
    assert.doesNotMatch(readFileSync(join(plugin, "icons", file), "utf8"), /<script|<image|href=|url\(|\son\w+=/i, file);
  }
});
