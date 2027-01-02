import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Ajv } from "ajv";
import { parseSnapshot, type Alert, type Snapshot } from "../src/protocol/snapshot.ts";
import { buildFeedback, ITEM_KEYS, type Display, type Feedback, type ItemKey } from "../src/render/feedback.ts";
import { rankName, type RankId } from "../src/protocol/ranks.ts";
import { activityBar, graph as smallGraph } from "../src/render/images.ts";
import { graph, mmrPicture, sessionPicture } from "../src/render/mmr.ts";
import { OXANIUM } from "../src/render/oxanium.ts";
import { measure } from "../src/render/text.ts";
import { drawn } from "./drawn.ts";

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

function condensed(snapshot: Snapshot): Feedback {
  return buildFeedback({ kind: "snapshot", snapshot, emblem: null, linkLost: false, condensed: true });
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

test("draws the MMR in two images, and leaves nothing to the app", () => {
  assert.deepEqual(visible(render(example("full"))), ["page-emblem", "page-mmr"]);
  assert.deepEqual(visible(render(example("unknown-mmr"))), ["page-mmr"], "no emblem without a rank");
});

const mmrOf = (change: (snapshot: Snapshot) => void = () => {}): string => {
  const snapshot = structuredClone(example("full"));
  change(snapshot);
  return mmrPicture(snapshot);
};
test("writes the rank, the MMR, the last match and the session", () => {
  const image = mmrOf();
  for (const text of [
    drawn("DIAM 2", 14.5, 800), drawn("DIV 3", 10, 600), drawn("MAIN", 9, 600).slice(0, 40),
    drawn("1131", 27, 700), drawn("4", 15, 700), drawn("+7", 13.5, 700), drawn("(8W 7L)", 10.5, 600),
  ]) assert.ok(image.includes(text));
  const lost = mmrOf((s) => (s.session = { ...s.session, wins: 12, losses: 18, delta: -108, lastDelta: -10 }));
  for (const text of [drawn("10", 15, 700), drawn("−108", 13.5, 700), drawn("(12W 18L)", 10.5, 600)]) assert.ok(lost.includes(text));
});

test("points up above a gain, down below a loss, nowhere without a change", () => {
  const triangle = (lastDelta: number | null) => /translate\([\d.]+ ([\d.]+)\)" d="(M0 [06])/.exec(mmrOf((s) => (s.session.lastDelta = lastDelta)))?.slice(1);
  assert.deepEqual(triangle(9), ["6.5", "M0 6"]);
  assert.deepEqual(triangle(-9), ["20.5", "M0 0"]);
  assert.equal(triangle(0), undefined);
  assert.equal(triangle(null), undefined);
});

test("the longest texts leave room for one another", () => {
  const name = measure("UNRANKED", { size: 14.5, weight: 800 });
  const session = measure("−1234", { size: 13.5, weight: 700 }) + 4 + measure("(100W 100L)", { size: 10.5, weight: 600 });
  assert.ok(9 + name < 116 && 225 - session > 9 + measure("DIV 4", { size: 10, weight: 600 }));
});

test("names every rank", () => {
  assert.deepEqual(["diamond_2", "grand_champion_3", "supersonic_legend", "unranked"].map((id) => rankName(id as RankId)), ["DIAM 2", "GC 3", "SSL", "UNRANKED"]);
});

test("leaves to the app the names whose letters it cannot draw", () => {
  const feedback = render({ ...example("full"), account: "メイン" });
  assert.equal(value(feedback, "page-context"), "メイン 2v2");
  assert.equal(value(render({ ...example("full"), account: "Éloïse", playlist: "hoops" }), "page-context"), null);
});

const session = (elapsed: number, timeLeft = 10_000 - elapsed): Display =>
  ({ kind: "session", elapsed, timeLeft, under: { kind: "snapshot", snapshot: example("full"), emblem: null, linkLost: false } });

const pages = (elapsed: number) => {
  const feedback = buildFeedback(session(elapsed));
  return { mmr: value(feedback, "page-mmr")!, session: value(feedback, "page-session")! };
};

test("the outline goes round clockwise while the texts leave, then the same film plays backwards", () => {
  const frames = Array.from({ length: 9 }, (_, i) => i * 100);
  const film = frames.map((time) => pages(time));
  for (const { session } of film) assert.match(session, /stroke-opacity="1\.00"/, "never a dark moment");
  // Highest point of the graph's way, then the sides crossed by the outline: left, top, right.
  const drawnTo = film.map(({ session }) => Number(/<circle cx="(\d+)"/.exec(session)?.[1] ?? 0));
  assert.ok(drawnTo.every((x, i) => x >= (drawnTo[i - 1] ?? 0)) && drawnTo[0] === 0 && drawnTo.at(-1)! > 130, `${drawnTo}`);
  assert.ok(film[0]!.session.includes("M.5 43V") === true && !film[8]!.session.includes("M.5 43V"), "leaves the left edge");
  assert.ok(!film[0]!.session.includes("M231.5 7V") && film[8]!.session.includes("M231.5 7V"), "reaches the right one");
  assert.match(film[2]!.mmr, /translate\(-[\d.]+ 0\.0\)[^]*translate\([\d.]+ 0\.0\)/, "the rank to the left, the MMR to the right");
  assert.deepEqual(frames.map((time) => pages(10_000 - time - 200)).map(({ mmr, session }) => ({ mmr, session })), film);
  const rise = film.map(({ session }) => /<g transform="translate\(0\.0 ([\d.]+)\)"[^>]*><path d="M32 [^>]*stroke-opacity="0\.6"/.exec(session)?.[1]).filter(Boolean).map(Number);
  assert.ok(rise.length > 2 && rise.every((y, i) => i === 0 || y < rise[i - 1]!), "the dashed line rises with the starting MMR");
  assert.ok(pages(9_950).mmr.includes(drawn("1131", 27, 700)), "the MMR is back before the end");
});

test("both ends of the way of the outline match its usual places", () => {
  // [side, position along the side, opacity] of the pieces, compared to the gradients of the still outline.
  const first = pages(0).session;
  assert.ok(first.includes("M7 .5H11") && !/M[12]\d\d 49\.5H/.test(first));
});

const PNG = "data:image/png;base64,";
test("the emblem grows and fades, made small once", () => {
  const { under } = session(0) as Extract<Display, { kind: "session" }>;
  const image = (time: number, emblem: string) => value(buildFeedback({ ...session(time), under: { ...under, emblem } } as Display), "page-emblem");
  const small = `${PNG}AA==`;
  assert.match(image(200, small)!, /<g opacity="0\.[1-5]\d*" transform="translate\([^)]+\) scale\(1\.\d+\)">/);
  assert.equal(image(5_000, small), null);
  // Too heavy and not readable here: it stays in place, under a veil.
  const heavy = PNG + "A".repeat(200_000);
  assert.equal(image(200, heavy), image(5_000, heavy));
});

test("the condensed view shows a full snapshot on one page", () => {
  const feedback = condensed(example("full"));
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
  const feedback = condensed(snapshot);
  assert.equal(value(feedback, "losses-2"), "18");
  assert.equal(value(feedback, "losses-1"), null);
  assert.equal(value(feedback, "start-3"), "1239");
  assert.equal(value(feedback, "delta"), "−108");
  assert.equal(value(feedback, "change-down"), "10");
  assert.equal(value(feedback, "change-up"), null);
});

test("joins the account and a playlist name that is not two characters long", () => {
  const feedback = condensed({ ...example("full"), playlist: "hoops" });
  assert.equal(value(feedback, "context"), "MAIN hoops");
  assert.equal(value(feedback, "playlist"), null);
});

test("shows a dash and no starting MMR when the MMR is unknown", () => {
  const feedback = condensed(example("unknown-mmr"));
  assert.equal(value(feedback, "mmr"), "–");
  assert.deepEqual(visible(feedback), [
    "account", "playlist", "mmr", "wins-label", "wins", "losses-label-1", "losses-1",
  ]);
});

test("hides the graph with a single point or an inconsistent history", () => {
  assert.equal(value(condensed(example("session-start")), "graph"), null);
  assert.equal(value(condensed(example("history-mismatch")), "graph"), null);
});

test("the small graph draws a flat line for a constant MMR", () => {
  assert.match(smallGraph([1000, 1000], "#ffffff") ?? "", /M0\.0 14\.5L105\.0 14\.5/);
});

test("the session takes the whole Infobar: its graph, its gain and its record", () => {
  const feedback = buildFeedback(session(5_000));
  assert.deepEqual(visible(feedback), ["page-mmr", "page-session"]);
  const image = value(feedback, "page-session")!;
  assert.ok(!value(feedback, "page-mmr")!.includes("<path"), "nothing is left of the MMR");
  for (const text of ["url(#area)", drawn("+7", 22, 700), drawn("W 8", 10.5, 600), drawn("L 7", 10.5, 600), drawn("SESSION", 8, 600).slice(0, 40), drawn("1124", 8, 600)]) assert.ok(image.includes(text));
  const noRecord = { ...example("full").session, wins: null };
  assert.ok(sessionPicture({ ...example("full"), session: noRecord }).includes(drawn("+7", 22, 700)));
  assert.ok(measure("−1234", { size: 22, weight: 700 }) < 225 - 146 - 3, "the gain stays clear of the graph");
});

test("the streak is next to its side, from two matches on, when each match is known", () => {
  const streaks = (results: string, wins = results.split("W").length - 1) => {
    const base = example("full");
    const history = [...results].reduce((all, result) => [...all, all.at(-1)! + (result === "W" ? 9 : -9)], [1000]);
    const image = sessionPicture({ ...base, mmr: history.at(-1)!, session: { ...base.session, history, wins, losses: results.split("L").length - 1 } });
    const found = [" (2)", " (3)", " (4)"].filter((text) => image.includes(drawn(text, 10.5, 600)));
    return found.map((text) => text + (image.indexOf(drawn(text, 10.5, 600)) < image.indexOf(drawn("L 1", 10.5, 600).slice(0, 30)) ? "W" : "L"));
  };
  assert.deepEqual(streaks("LWW"), [" (2)W"]);
  assert.deepEqual(streaks("WWLLL"), [" (3)L"]);
  assert.deepEqual(streaks("WLWWWW"), [" (4)W"], "and nothing about the older ones");
  assert.deepEqual(streaks("WWL"), []);
  assert.deepEqual(streaks("LWW", 3), [], "a match is missing");
});

test("no graph with a single value", () => assert.equal(graph([1131], "#ffffff"), ""));

test("the graph leaves room for the numbers and never goes beyond the real values", () => {
  for (const history of [[1124, 1115, 1123, 1130, 1121, 1127, 1131], [900, 1300, 1300, 900], [1131, 1131], Array.from({ length: 200 }, (_, i) => 1000 + (i % 7) * 9)]) {
    const image = graph(history, "#1d7bff");
    const line = / d="(M[^"]+)" fill="none"/.exec(image)![1]!.match(/-?[\d.]+/g)!.map(Number);
    line.forEach((n, i) => assert.ok(i % 2 ? n >= 5 && n <= 45 : n >= 32 && n <= 146, `${n}`));
    assert.doesNotMatch(image, /NaN/);
  }
});

test("dims old values and signals them when stale or disconnected", () => {
  const [clock, plug] = [render(example("stale")), render(example("full"), true)];
  for (const feedback of [clock, plug]) {
    assert.ok(feedback["page-mmr"].enabled && feedback["page-mmr"].opacity === 0.5);
    assert.ok(feedback.link.enabled && feedback.link.opacity === 1);
  }
  // A provider that answers is not unplugged, even with old values. Without an answer, the plug comes first.
  assert.notEqual(value(clock, "link"), value(plug, "link"));
  assert.equal(value(render(example("stale"), true), "link"), value(plug, "link"));
  assert.equal(render(example("full")).link.enabled, false);
});

test("waits for the result of a match with a badge on the MMR, without a frame", () => {
  const pending = example("pending");
  const badge = "#ffb52e";
  for (const condensed of [false, true]) {
    const draw = (snapshot: Snapshot, linkLost = false) => buildFeedback({ kind: "snapshot", snapshot, emblem: null, linkLost, condensed });
    const key = condensed ? "link" : "page-mmr";
    const feedback = draw(pending);
    assert.ok(Object.values(feedback).every((item) => !item.enabled || item.opacity === 1), "nothing is dimmed");
    assert.ok(value(feedback, key)?.includes(badge));
    assert.equal(feedback.link.enabled, condensed, "no frame");
    // A real problem comes first.
    for (const other of [draw({ ...pending, pending: false }), draw({ ...pending, stale: true }), draw(pending, true)]) {
      assert.ok(!value(other, key)?.includes(badge));
    }
  }
  // It leaves with the MMR when the session shows.
  const under = { kind: "snapshot", snapshot: pending, emblem: null, linkLost: false } as const;
  const session = buildFeedback({ kind: "session", elapsed: 5_000, timeLeft: 5_000, under });
  assert.ok(!JSON.stringify(session).includes(badge));
});

test("the notch covers neither the account nor the MMR", () => {
  const box = (snapshot: Snapshot, language: "en" | "fr") => {
    const image = value(buildFeedback({ kind: "snapshot", snapshot, emblem: null, linkLost: true }, language), "link") ?? "";
    const [, right, left] = /H\d+A3 3 0 0 0 (\d+) 5V.* (\d+) 12V5/.exec(image) ?? [];
    return [Number(left), Number(right)] as const;
  };
  for (const language of ["en", "fr"] as const) {
    for (const [account, playlist] of [["MAIN", "2s"], ["MAIN", "dropshot"], ["SECONDARY", "snowday"], ["Éléonore été", "hoops"]] as const) {
      const [left, right] = box({ ...example("full"), account, playlist, mmr: 1888 }, language);
      assert.ok(left > 9 + measure(`${account} ${playlist}`, { size: 9, weight: 600, spacing: 0.5 }), account);
      assert.ok(right < 225 - measure("1888", { size: 27, weight: 700 }), account);
    }
  }
  const [left, right] = box(example("full"), "fr");
  assert.equal(left + right, 232, "in the middle");
});

test("the session stays dimmed with its sign when the values are old", () => {
  const under = { kind: "snapshot", snapshot: { ...example("full"), stale: true }, emblem: null, linkLost: false } as const;
  for (const elapsed of [0, 400, 5_000]) {
    const feedback = buildFeedback({ kind: "session", elapsed, timeLeft: 10_000 - elapsed, under });
    assert.ok(feedback["page-session"].enabled && feedback["page-session"].opacity === 0.5);
    assert.ok(feedback.link.enabled && feedback.link.opacity === 1);
  }
});

test("prefers the emblem of the folder to the fallback", () => {
  assert.match(value(render(example("full"), false, "data:image/png;base64,AA=="), "page-emblem") ?? "", /<image [^>]*xlink:href="data:image\/png;base64,AA=="/);
  assert.doesNotMatch(value(render(example("full")), "page-emblem") ?? "", /<image/);
});

test("a message replaces everything else", () => {
  assert.deepEqual(visible(buildFeedback({ kind: "message", id: "connecting" })), ["message"]);
  assert.equal(value(buildFeedback({ kind: "message", id: "connecting" }, "fr"), "message"), "Connexion…");
});

test("an activity replaces everything else", () => {
  const { activity } = example("activity");
  assert.ok(activity);
  const feedback = buildFeedback({ kind: "activity", activity, timeLeft: 44_200, frame: 0, rank: "diamond_2" });
  assert.deepEqual(visible(feedback), [
    "activity-icon", "activity-title", "activity-badge", "activity-label", "activity-detail", "activity-time", "activity-bar",
  ]);
  assert.equal(value(feedback, "activity-label"), "VIEWER_34");
  assert.equal(value(feedback, "activity-detail"), "STREAMER → Robot voice");
  assert.equal(value(feedback, "activity-time"), "00:45");
  assert.match(value(feedback, "activity-bar") ?? "", /width="170\.9" height="50" fill="#fd33ca"/);

  const bare = { ...activity, title: null, detail: null, color: null, endsAt: activity.startedAt + 90_000 };
  const plain = buildFeedback({ kind: "activity", activity: bare, timeLeft: 90_000, frame: 1, rank: "diamond_2" });
  assert.equal(value(plain, "activity-title"), null);
  assert.equal(value(plain, "activity-time"), "01:30");
  assert.ok(plain["activity-label"].enabled && plain["activity-label"].color === "#1d7bff", "the color of the rank by default");
});

function renderAlert(data: Partial<Alert>, elapsed: number, language: "en" | "fr" = "fr"): Feedback {
  const alert: Alert = { id: "1", type: "raid", user: "Viewer_34", recipient: null, amount: null, currency: null, seconds: 8, ...data };
  return buildFeedback({ kind: "alert", alert, elapsed, under: { kind: "snapshot", snapshot: example("full"), emblem: null, linkLost: false } }, language);
}

test("an alert crosses the MMR, then replaces it, then brings it back", () => {
  const before = visible(render(example("full")));
  assert.deepEqual(visible(renderAlert({ amount: 42 }, 0)), [...before, "alert-back", "alert-front"]);
  assert.deepEqual(visible(renderAlert({ amount: 42 }, 4_000)), ["alert-back", "alert-user-1", "alert-front"]);
  assert.deepEqual(visible(renderAlert({ amount: 42 }, 7_900)), [...before, "alert-back", "alert-front"]);
});

test("the name of an alert is pure white and only a number needs the block", () => {
  const feedback = renderAlert({ type: "follow" }, 4_000);
  assert.deepEqual(visible(feedback), ["alert-back", "alert-user-1"]);
  assert.deepEqual(feedback["alert-user-1"], { enabled: true, value: "Viewer_34", opacity: 1 });
  const name = layout.items.find((item: { key: string }) => item.key === "alert-user-1");
  assert.equal(name.color, "#ffffff");
});

test("writes the number of an alert in the language of the app", () => {
  const tip = { type: "tip", amount: 12.5, currency: "€" } as const;
  const starts = (data: Partial<Alert>, text: string, language?: "en" | "fr") => {
    // Same letters whatever their size: only the spacing changes the moves between them.
    const letters = [...text].filter((letter) => letter !== " ").map((letter) => OXANIUM[500][letter]![1]);
    const image = value(renderAlert(data, 4_000, language), "alert-front")!;
    let at = 0;
    for (const letter of letters) assert.ok((at = image.indexOf(letter, at) + 1) > 0, `${text} : ${letter}`);
  };
  starts(tip, "12,50 €");
  starts(tip, "€12.50", "en");
  starts({ type: "sub", amount: 12 }, "12mois");
  starts({ type: "cheer", amount: 1000 }, "1 000bits");
  // A letter without outline: the app writes the number.
  assert.equal(value(renderAlert({ ...tip, currency: "₿" }, 4_000), "alert-tip-2"), "12,50\u00a0₿");
  assert.equal(value(renderAlert({ ...tip, amount: 5, currency: "₿" }, 4_000), "alert-tip-1"), "5\u00a0₿");
});

test("a longer name takes a smaller size, a gifted sub names who received it", () => {
  assert.ok(visible(renderAlert({ user: "A_Very_Long_Viewer_Name_1", amount: 5 }, 4_000)).includes("alert-user-3"));
  const gift = renderAlert({ type: "gift", recipient: "Viewer_90" }, 4_000);
  assert.deepEqual(visible(gift), ["alert-back", "alert-user-up-1", "alert-recipient"]);
  assert.equal(value(gift, "alert-recipient"), "→ Viewer_90");
});

test("draws a flat line for a constant MMR", () => {
  assert.match(graph([1000, 1000], "#ffffff"), /M32 25\.0L33 25\.0L.*L146 25\.0"/);
});

test("the activity background is equally dark for every color", () => {
  const opacity = (color: string) => Number(/fill-opacity="([\d.]+)"/.exec(activityBar(1, color))?.[1]);
  assert.ok(opacity("#ffffff") < opacity("#fd33ca") && opacity("#fd33ca") < opacity("#6293ff") + 0.05);
  assert.equal(opacity("#ffffff"), 0.111);
  assert.equal(opacity("#000000"), 0.25);
});
