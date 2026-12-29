import { shortName, tierOf, type RankId } from "../protocol/ranks.ts";
import { hasConsistentHistory, type Activity, type Alert, type Snapshot } from "../protocol/snapshot.ts";
import { drawAlert, type AlertItem } from "./alert.ts";
import {
  activeBadge,
  activityBar,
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
  voiceIcon,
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
  /** Takes the place of the MMR until it ends. `frame` moves the voice icon and the badge. */
  | { kind: "activity"; activity: Activity; timeLeft: number; frame: number; rank: RankId }
  | {
      kind: "snapshot";
      snapshot: Snapshot;
      /** Data URI from the emblem folder, null to use the fallback. */
      emblem: string | null;
      linkLost: boolean;
    }
  /** Drawn over what it interrupts, which shows again when the alert leaves. */
  | { kind: "alert"; alert: Alert; elapsed: number; under: Exclude<Display, { kind: "alert" | "intro" }> }
  /** The picture of the intro, or the usual display that fades in after it. */
  | { kind: "intro"; picture: string | null; opacity: number; under: Display | null };

/** Every item of layouts/infobar.json. */
export const ITEM_KEYS = [
  "graph", "glow", "emblem", "rank", "division",
  "account", "playlist", "context", "mmr", "arrow", "change-up", "change-down", "change-flat",
  "wins-label", "wins",
  "losses-label-1", "losses-1", "losses-label-2", "losses-2",
  "start-1", "start-2", "start-3", "delta",
  "link", "message",
  "activity-icon", "activity-title", "activity-badge",
  "activity-label", "activity-detail", "activity-time", "activity-bar",
  "alert-back", "alert-user-1", "alert-user-2", "alert-user-3", "alert-user-up-1", "alert-user-up-2", "alert-recipient",
  "alert-front", "alert-amount-1", "alert-amount-2", "alert-amount-3", "alert-unit", "alert-tip-1", "alert-tip-2", "alert-tip-3",
  "intro",
] as const;

export type ItemKey = (typeof ITEM_KEYS)[number];
/** The only values the app accepts. */
export type Opacity = 0 | 0.1 | 0.2 | 0.3 | 0.4 | 0.5 | 0.6 | 0.7 | 0.8 | 0.9 | 1;
export type Item = { enabled: false } | { enabled: true; value: string; color?: string; opacity: Opacity };
export type Feedback = Record<ItemKey, Item>;

function hidden(): Feedback {
  return Object.fromEntries(ITEM_KEYS.map((key) => [key, { enabled: false }])) as Feedback;
}

function signed(value: number): string {
  return value === 0 ? "0" : `${value > 0 ? "+" : "−"}${Math.abs(value)}`;
}

function clock(milliseconds: number): string {
  const seconds = Math.ceil(milliseconds / 1000);
  return [Math.floor(seconds / 60), seconds % 60].map((part) => String(part).padStart(2, "0")).join(":");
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
  if (display.kind === "intro") {
    const { picture, under } = display;
    const faded = (opacity: number) => (Math.round(opacity * display.opacity * 10) / 10) as Opacity;
    const feedback = under ? buildFeedback(under, language) : hidden();
    if (picture) feedback.intro = { enabled: true, value: picture, opacity: 1 };
    for (const item of Object.values(feedback)) if (item.enabled) item.opacity = faded(item.opacity);
    return feedback;
  }
  if (display.kind === "alert") {
    const { items, covers } = drawAlert(display.alert, display.elapsed, language);
    const feedback = covers ? hidden() : buildFeedback(display.under, language);
    for (const [key, item] of Object.entries(items)) feedback[key as AlertItem] = { enabled: true, ...item, opacity: 1 };
    return feedback;
  }
  const feedback = hidden();
  const dimmed = display.kind === "snapshot" && (display.linkLost || display.snapshot.stale);
  const show = (key: ItemKey, value: string | null, color?: string): void => {
    if (value === null) return;
    feedback[key] = { enabled: true, value, ...(color && { color }), opacity: dimmed ? 0.5 : 1 };
  };

  if (display.kind === "message") {
    show("message", MESSAGES[language][display.id]);
    return feedback;
  }

  if (display.kind === "activity") {
    const { activity, timeLeft, frame } = display;
    const color = activity.color ?? TIER_COLORS[tierOf(display.rank)];
    show("activity-icon", voiceIcon(frame, color));
    show("activity-title", activity.title);
    show("activity-badge", activeBadge(frame));
    show("activity-label", activity.label, color);
    show("activity-detail", activity.detail);
    show("activity-time", clock(timeLeft));
    show("activity-bar", activityBar(timeLeft / (activity.endsAt - activity.startedAt), color));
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
