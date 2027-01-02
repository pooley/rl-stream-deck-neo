/**
 * Writes dist/preview.html: the Infobar in every state, drawn from the real layout.
 * Usage: npm run preview -- "path/to/emblems"
 * The font of the Stream Deck app is unknown, so letter shapes and widths are approximate.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { openEmblemFolder } from "../src/emblems/folder.ts";
import type { RankId } from "../src/protocol/ranks.ts";
import type { Alert, Snapshot } from "../src/protocol/snapshot.ts";
import { buildFeedback, type Display, type ItemKey } from "../src/render/feedback.ts";

interface LayoutItem {
  key: ItemKey;
  type: "text" | "pixmap";
  rect: [number, number, number, number];
  zOrder: number;
  alignment?: string;
  color?: string;
  font?: { size: number; weight: number };
  "text-overflow"?: string;
}

const root = new URL("../", import.meta.url);
const layout: { items: LayoutItem[] } = JSON.parse(
  readFileSync(new URL("com.pooley.rl-stream-deck-neo.sdPlugin/layouts/infobar.json", root), "utf8"),
);

const directory = process.argv[2];
const folder = directory ? await openEmblemFolder(directory) : null;
if (folder && !folder.ok) throw new Error(`Emblem folder: ${folder.error}`);
const emblems = folder?.emblems;

function snapshot(
  id: RankId, division: number | null, account: string, playlist: string,
  history: number[], wins: number, losses: number, more: Partial<Snapshot> = {},
): Snapshot {
  const mmr = history.at(-1)!;
  const lastDelta = history.length > 1 ? mmr - history.at(-2)! : null;
  return {
    updatedAt: null, stale: false, pending: false, account, playlist, rank: { id, division, estimated: false }, mmr,
    session: { delta: mmr - history[0]!, lastDelta, wins, losses, history },
    activity: null,
    alerts: [],
    ...more,
  };
}

function display(data: Snapshot, linkLost = false): Extract<Display, { kind: "snapshot" }> {
  const emblem = data.rank && emblems?.[data.rank.id];
  return {
    kind: "snapshot", snapshot: data, linkLost,
    emblem: emblem?.status === "found" ? emblem.dataUri : null,
  };
}

/** Everything on one page. */
const condensed = (data: Snapshot): Display => ({ ...display(data), condensed: true });

/** The page that follows a match. */
const session = (data: Snapshot, elapsed = 5_000): Display => ({ kind: "session", elapsed, timeLeft: 10_000 - elapsed, under: display(data) });

/** An alert in place, over the first state. */
function alert(data: Partial<Alert> & Pick<Alert, "type">, elapsed = 2_500): Display {
  return {
    kind: "alert", elapsed, under: display(snapshot("champion_1", 2, "ALT", "3s", gains, 9, 3)),
    alert: { id: "1", user: "Viewer_34", recipient: null, amount: null, currency: null, seconds: 8, ...data },
  };
}

const gains = [1220, 1229, 1220, 1229, 1238, 1247, 1238, 1247, 1256, 1265, 1256, 1265, 1274];
const losses = [1996, 1987, 1978, 1960, 1968, 1941, 1932, 1940, 1922, 1905, 1898, 1888];
/** Between two matches in the automatic mode. */
const awaited: Partial<Snapshot> = { pending: true, rank: { id: "champion_1", division: 2, estimated: true } };
const states: Record<string, Display> = {
  "Winning session": display(snapshot("champion_1", 2, "ALT", "3s", gains, 9, 3)),
  "Winning session, second page": session(snapshot("champion_1", 2, "ALT", "3s", gains, 9, 3)),
  "Second page coming in": session(snapshot("champion_1", 2, "ALT", "3s", gains, 9, 3), 200),
  "Losing session, second page": session(snapshot("diamond_2", 3, "MAIN", "2s", [1000, 991, 982, 991, 982, 973, 964, 955], 1, 6)),
  "Condensed, winning session": condensed(snapshot("champion_1", 2, "ALT", "3s", gains, 9, 3)),
  "Condensed, losing session": condensed(snapshot("diamond_2", 3, "MAIN", "2s", [1000, 991, 982, 991, 982, 973, 964, 955], 1, 6)),
  "Condensed, longest values": condensed(snapshot("supersonic_legend", null, "MAIN", "3s", losses, 12, 18)),
  "Three-digit MMR": display(snapshot("diamond_2", 3, "MAIN", "2s", [1000, 991, 982, 990, 981, 972, 960, 951], 3, 9)),
  "Longest values": display(snapshot("supersonic_legend", null, "MAIN", "3s", losses, 12, 18)),
  "Session start": display(snapshot("grand_champion_1", 1, "MAIN", "2s", [1451], 0, 0)),
  "Longer playlist name": display(snapshot("platinum_3", 4, "MAIN", "hoops", [820, 829, 838], 2, 0)),
  "Connection lost": display(snapshot("champion_1", 2, "ALT", "3s", gains, 9, 3), true),
  "Connection lost, longest values": display(snapshot("supersonic_legend", null, "MAIN", "3s", losses, 12, 18), true),
  "Connection lost, long playlist": display(snapshot("grand_champion_1", 1, "MAIN", "dropshot", [1451, 1441], 0, 1), true),
  "Connection lost, long name": display(snapshot("unranked", null, "SECONDARY", "snowday", gains, 9, 3), true),
  "Connection lost, condensed": { ...display(snapshot("champion_1", 2, "ALT", "3s", gains, 9, 3), true), condensed: true },
  "Connection lost, condensed, longest values": { ...display(snapshot("supersonic_legend", null, "MAIN", "3s", losses, 12, 18), true), condensed: true },
  "Old values": display(snapshot("champion_1", 2, "ALT", "3s", gains, 9, 3, { stale: true })),
  "Old values, second page": session(snapshot("supersonic_legend", null, "MAIN", "3s", losses, 12, 18, { stale: true })),
  "Old values, second page coming in": session(snapshot("champion_1", 2, "ALT", "3s", gains, 9, 3, { stale: true }), 400),
  "Old values, condensed": condensed(snapshot("champion_1", 2, "ALT", "3s", gains, 9, 3, { stale: true })),
  "Result awaited": display(snapshot("champion_1", 2, "ALT", "3s", gains, 9, 3, awaited)),
  "Result awaited, longest values": display(snapshot("supersonic_legend", null, "MAIN", "3s", losses, 12, 18, { pending: true })),
  "Result awaited, long name": display(snapshot("unranked", null, "SECONDARY", "snowday", gains, 9, 3, { pending: true })),
  "Result awaited, condensed": condensed(snapshot("champion_1", 2, "ALT", "3s", gains, 9, 3, awaited)),
  "Result awaited, condensed, longest values": condensed(snapshot("supersonic_legend", null, "MAIN", "3s", losses, 12, 18, { pending: true })),
  "Unknown MMR": display({ ...snapshot("unranked", null, "ALT", "1s", [0], 2, 1), mmr: null }),
  "Activity": {
    kind: "activity", timeLeft: 38_000, frame: 3, rank: "champion_1",
    activity: { label: "VIEWER_34", title: "Points / Voice effect", detail: "STREAMER → Robot voice", color: "#FD33CA", startedAt: 0, endsAt: 60_000 },
  },
  "Activity, long name": {
    kind: "activity", timeLeft: 38_000, frame: 3, rank: "champion_1",
    activity: { label: "A_VERY_LONG_VIEWER_NAME_1", title: "Points / Voice effect", detail: "STREAMER → Robot voice", color: "#4BE08A", startedAt: 0, endsAt: 60_000 },
  },
  "Alert, opening": alert({ type: "raid", amount: 42 }, 250),
  "Alert, follow": alert({ type: "follow" }),
  "Alert, raid": alert({ type: "raid", user: "StreamerRL_1", amount: 42 }),
  "Alert, sub": alert({ type: "sub" }),
  "Alert, resub": alert({ type: "sub", amount: 12 }),
  "Alert, gifted sub": alert({ type: "gift", recipient: "SmallCar" }),
  "Alert, gifted subs": alert({ type: "gift", amount: 5 }),
  "Alert, tip": alert({ type: "tip", amount: 12.5, currency: "$" }),
  "Alert, cheer": alert({ type: "cheer", amount: 500 }),
  "Alert, longest name": alert({ type: "follow", user: "A_Very_Long_Viewer_Name_1" }),
  "Alert, longest name and number": alert({ type: "raid", user: "A_Very_Long_Viewer_Name_1", amount: 1250 }),
  "Message": { kind: "message", id: "connecting" },
};

const escape = (text: string): string => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");

function draw(state: Display): string {
  const feedback = buildFeedback(state);
  const items = layout.items.map(({ key, type, rect: [x, y, width, height], zOrder, ...style }) => {
    const item = feedback[key];
    if (!item.enabled) return "";
    const box = `left:${x}px;top:${y}px;width:${width}px;height:${height}px;z-index:${zOrder};opacity:${item.opacity}`;
    if (type === "pixmap") {
      const source = item.value.startsWith("<svg")
        ? `data:image/svg+xml;base64,${Buffer.from(item.value).toString("base64")}`
        : item.value;
      return `<img style="${box}" src="${source}" alt="">`;
    }
    const font = `color:${item.color ?? style.color};font-size:${style.font?.size}px;font-weight:${style.font?.weight}`;
    const fade = style["text-overflow"] === "fade" ? "overflow:hidden;mask-image:linear-gradient(to right,#000 88%,transparent);" : "";
    return `<span style="${fade}${box};${font};justify-content:${style.alignment}">${escape(item.value)}</span>`;
  });
  return `<div class="bar">${items.join("")}</div>`;
}

const sections = Object.entries(states).map(([name, state]) => `<h2>${name}</h2>${draw(state)}`);
mkdirSync(new URL("dist/", root), { recursive: true });
writeFileSync(
  new URL("dist/preview.html", root),
  `<!doctype html><meta charset="utf-8"><title>Infobar preview</title><style>
body{background:#1c1c22;color:#ddd;font:600 5px "Segoe UI",sans-serif;margin:6px;width:232px;zoom:4}
h2{font-size:5px;margin:4px 0 2px}
.bar{position:relative;width:232px;height:50px;background:#000;overflow:hidden}
.bar>*{position:absolute;display:flex;align-items:center;white-space:pre;line-height:1}
.bar img{object-fit:contain}
</style>${sections.join("\n")}\n`,
);
console.log("dist/preview.html");
