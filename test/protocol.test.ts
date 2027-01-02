import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { Ajv2020 } from "ajv/dist/2020.js";
import { parseSnapshot } from "../src/protocol/snapshot.ts";
import { RANK_IDS } from "../src/protocol/ranks.ts";

const root = new URL("../protocol/v1/", import.meta.url);
const read = (path: string): string => readFileSync(new URL(path, root), "utf8");
const names = (folder: string): string[] =>
  readdirSync(new URL(`examples/${folder}/`, root)).map((file) => file.replace(/\.json$/, ""));

const schema = JSON.parse(read("schema.json"));
const matchesSchema = new Ajv2020({ allowUnionTypes: true }).compile(schema);

/** Every invalid example, with the field that must be reported. */
const REJECTED_FIELD: Record<string, string> = {
  "wrong-protocol": "protocol",
  "missing-version": "version",
  "incompatible-version": "version",
  "missing-account": "account",
  "account-too-long": "account",
  "blank-playlist": "playlist",
  "missing-mmr": "mmr",
  "mmr-as-text": "mmr",
  "mmr-decimal": "mmr",
  "mmr-out-of-range": "mmr",
  "unknown-rank": "rank.id",
  "division-out-of-range": "rank.division",
  "estimated-as-text": "rank.estimated",
  "date-not-utc": "updatedAt",
  "stale-as-text": "stale",
  "pending-as-text": "pending",
  "negative-wins": "session.wins",
  "history-with-gap": "session.history[1]",
  "history-too-long": "session.history",
  "not-an-object": "",
  "activity-without-end": "activity.endsAt",
  "activity-color-name": "activity.color",
  "activity-label-too-long": "activity.label",
  "alert-without-user": "alerts[0].user",
  "alert-amount-as-text": "alerts[0].amount",
  "alert-too-short": "alerts[0].seconds",
};

for (const name of names("valid")) {
  test(`accepts ${name}`, () => {
    const text = read(`examples/valid/${name}.json`);
    const result = parseSnapshot(text);
    assert.ok(result.ok, JSON.stringify(result));
    assert.deepEqual(result.warnings, name === "history-mismatch" ? ["history-mismatch"] : []);
    assert.ok(matchesSchema(JSON.parse(text)), "the schema must agree");
  });
}

for (const name of names("invalid")) {
  test(`rejects ${name}`, () => {
    const text = read(`examples/invalid/${name}.json`);
    const result = parseSnapshot(text);
    assert.ok(!result.ok);
    assert.equal(result.path, REJECTED_FIELD[name]);
    assert.equal(result.code, name === "incompatible-version" ? "incompatible-version" : "invalid-field");
    assert.ok(!matchesSchema(JSON.parse(text)), "the schema must agree");
  });
}

test("every listed invalid example exists", () => {
  assert.deepEqual(names("invalid").sort(), Object.keys(REJECTED_FIELD).sort());
});

test("reports broken JSON", () => {
  const result = parseSnapshot('{"protocol": "rl-m');
  assert.ok(!result.ok);
  assert.equal(result.code, "invalid-json");
});

test("fills missing optional fields and drops unknown ones", () => {
  const result = parseSnapshot(read("examples/valid/minimal.json"));
  assert.ok(result.ok);
  assert.deepEqual(result.snapshot, {
    updatedAt: null,
    stale: false,
    pending: false,
    account: "MAIN",
    playlist: "2s",
    rank: null,
    mmr: 1131,
    session: { delta: null, lastDelta: null, wins: null, losses: null, history: [] },
    activity: null,
    alerts: [],
  });
  const newer = parseSnapshot(read("examples/valid/newer-minor-version.json"));
  assert.ok(newer.ok && !("futureField" in newer.snapshot));
});

test("reads the alerts and ignores the types it does not know", () => {
  const result = parseSnapshot(read("examples/valid/alerts.json"));
  assert.ok(result.ok);
  assert.deepEqual(result.snapshot.alerts.map(({ type }) => type), ["follow", "tip", "gift", "raid"]);
  assert.deepEqual(result.snapshot.alerts[1], {
    id: "1769884196000-2", type: "tip", user: "Viewer_56", recipient: null, amount: 12.5, currency: "€", seconds: 8,
  });
});

test("refuses an activity that ends before it starts", () => {
  const message = JSON.parse(read("examples/valid/activity.json"));
  message.activity.endsAt = message.activity.startedAt;
  const result = parseSnapshot(JSON.stringify(message));
  assert.ok(!result.ok && result.path === "activity.endsAt");
});

test("ignores the division of ranks that have none", () => {
  const result = parseSnapshot(
    '{"protocol":"rl-mmr","version":"1.0","account":"A","playlist":"1s","mmr":1900,"rank":{"id":"supersonic_legend","division":1}}',
  );
  assert.ok(result.ok);
  assert.deepEqual(result.snapshot.rank, { id: "supersonic_legend", division: null, estimated: false });
});

test("the schema and the plugin know the same 23 ranks", () => {
  assert.equal(RANK_IDS.length, 23);
  assert.deepEqual(schema.properties.rank.properties.id.enum, [...RANK_IDS]);
});
