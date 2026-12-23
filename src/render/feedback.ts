import { shortName, tierOf } from "../protocol/ranks.ts";
import { hasConsistentHistory, type Snapshot } from "../protocol/snapshot.ts";
import {
  arrow,
  divisionDots,
  fallbackEmblem,
  GAIN,
  glow,
  graph,
  linkLostDot,
  LOSS,
  NEUTRAL,
  TIER_COLORS,
} from "./images.ts";

const MESSAGES = {
  en: {
    "no-source": "Set up the source",
    connecting: "Connecting…",
    "invalid-data": "Invalid data",
    incompatible: "Incompatible protocol",
  },
  fr: {
    "no-source": "Configurer la source",
    connecting: "Connexion…",
    "invalid-data": "Données invalides",
    incompatible: "Protocole incompatible",
  },
};

export type MessageId = keyof typeof MESSAGES.en;
export type Language = keyof typeof MESSAGES;

/** What the Infobar has to show. */
export type Display =
  | { kind: "message"; id: MessageId }
  | {
      kind: "snapshot";
      snapshot: Snapshot;
      /** Data URI from the emblem folder, null to use the fallback. */
      emblem: string | null;
      linkLost: boolean;
    };

/** Every item of layouts/infobar.json. */
export const ITEM_KEYS = [
  "graph", "glow", "emblem", "rank", "division",
  "account", "playlist", "context", "mmr", "arrow", "change-up", "change-down", "change-flat",
  "wins-label", "wins",
  "losses-label-1", "losses-1", "losses-label-2", "losses-2",
  "start-1", "start-2", "start-3", "delta",
  "link", "message",
] as const;

export type ItemKey = (typeof ITEM_KEYS)[number];
export type Item = { enabled: false } | { enabled: true; value: string; color?: string; opacity: 0.5 | 1 };
export type Feedback = Record<ItemKey, Item>;

function signed(value: number): string {
  return value === 0 ? "0" : `${value > 0 ? "+" : "−"}${Math.abs(value)}`;
}

function changeColor(value: number): string {
  return value === 0 ? NEUTRAL : value > 0 ? GAIN : LOSS;
}

/**
 * Values for every item of the layout, hidden ones included, so nothing remains
 * from the previous display. Items cannot move at runtime: those whose position
 * depends on the width of their neighbour exist once per width ("losses-1",
 * "losses-2"...) and only the right one is enabled.
 */
export function buildFeedback(display: Display, language: Language = "en"): Feedback {
  const feedback = Object.fromEntries(
    ITEM_KEYS.map((key) => [key, { enabled: false }]),
  ) as Feedback;
  const dimmed = display.kind === "snapshot" && (display.linkLost || display.snapshot.stale);
  const show = (key: ItemKey, value: string | null, color?: string): void => {
    if (value === null) return;
    feedback[key] = { enabled: true, value, ...(color && { color }), opacity: dimmed ? 0.5 : 1 };
  };

  if (display.kind === "message") {
    show("message", MESSAGES[language][display.id]);
    return feedback;
  }

  const { snapshot, emblem } = display;
  const { account, playlist, rank, mmr, session } = snapshot;
  const tint = TIER_COLORS[rank ? tierOf(rank.id) : "unranked"];

  if (rank) {
    show("glow", glow(tint));
    show("emblem", emblem ?? fallbackEmblem(tint));
    show("rank", shortName(rank.id), tint);
    if (rank.division !== null) show("division", divisionDots(rank.division));
  }

  if (playlist.length === 2) {
    show("account", account, tint);
    show("playlist", playlist);
  } else {
    show("context", `${account} ${playlist}`, tint);
  }
  show("mmr", mmr === null ? "–" : String(mmr));

  if (session.lastDelta !== null) {
    const direction = session.lastDelta === 0 ? "flat" : session.lastDelta > 0 ? "up" : "down";
    if (direction !== "flat") show("arrow", arrow(direction));
    show(`change-${direction}`, String(Math.abs(session.lastDelta)), changeColor(session.lastDelta));
  }

  if (session.wins !== null && session.losses !== null) {
    const slot = session.wins < 10 ? 1 : 2;
    show("wins-label", "W");
    show("wins", String(session.wins));
    show(`losses-label-${slot}`, "L");
    show(`losses-${slot}`, String(session.losses));
  }

  if (session.delta !== null) {
    show("delta", signed(session.delta), changeColor(session.delta));
    if (mmr !== null) {
      const digits = Math.min(String(Math.abs(session.delta)).length, 3) as 1 | 2 | 3;
      show(`start-${digits}`, String(mmr - session.delta));
    }
  }

  if (hasConsistentHistory(snapshot)) show("graph", graph(session.history, tint));
  if (dimmed) feedback.link = { enabled: true, value: linkLostDot(), opacity: 1 };
  return feedback;
}
