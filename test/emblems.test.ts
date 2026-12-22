import assert from "node:assert/strict";
import { mkdir, mkdtemp, open, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { openEmblemFolder } from "../src/emblems/folder.ts";

const PNG = Buffer.from("89504e470d0a1a0a00000000", "hex");
let folder: string;

before(async () => {
  folder = await mkdtemp(join(tmpdir(), "emblems-"));
  await writeFile(join(folder, "diamond_2.png"), PNG);
  await writeFile(join(folder, "d2.png"), "ignored: the standard name comes first");
  await writeFile(join(folder, "GC1.PNG"), PNG);
  await writeFile(join(folder, "Champion 3.svg"), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  await writeFile(join(folder, "na.jpg"), Buffer.from("ffd8ffe0", "hex"));
  await writeFile(join(folder, "ssl.png"), "not a png");
  await mkdir(join(folder, "gold_1.png"));
  const huge = await open(join(folder, "b1.png"), "w");
  await huge.write(PNG);
  await huge.truncate(10 * 1024 * 1024 + 1);
  await huge.close();
});

after(() => rm(folder, { recursive: true }));

test("finds emblems by standard or short name, whatever the case and separator", async () => {
  const result = await openEmblemFolder(folder);
  assert.ok(result.ok);
  const { emblems } = result;
  assert.deepEqual(emblems.diamond_2, {
    status: "found",
    file: "diamond_2.png",
    dataUri: `data:image/png;base64,${PNG.toString("base64")}`,
  });
  assert.equal(emblems.grand_champion_1.status, "found");
  assert.ok(emblems.champion_3.status === "found");
  assert.match(emblems.champion_3.dataUri, /^data:image\/svg\+xml;base64,/);
  assert.ok(emblems.unranked.status === "found");
  assert.match(emblems.unranked.dataUri, /^data:image\/jpeg;base64,/);
});

test("reports missing and unusable files", async () => {
  const result = await openEmblemFolder(folder);
  assert.ok(result.ok);
  assert.deepEqual(result.emblems.silver_1, { status: "missing" });
  assert.deepEqual(result.emblems.supersonic_legend, { status: "unreadable", file: "ssl.png" });
  assert.deepEqual(result.emblems.gold_1, { status: "unreadable", file: "gold_1.png" });
  assert.deepEqual(result.emblems.bronze_1, { status: "unreadable", file: "b1.png" });
});

test("explains why a folder cannot be used", async () => {
  assert.deepEqual(await openEmblemFolder(join(folder, "nowhere")), { ok: false, error: "not-found" });
  const file = await openEmblemFolder(join(folder, "d2.png"));
  assert.ok(!file.ok);
});
