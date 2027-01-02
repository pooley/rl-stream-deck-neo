import { lightEmblem } from "../emblems/light.ts";
import { shortName, tierOf, type RankId } from "../protocol/ranks.ts";
import { hasConsistentHistory, type Activity, type Alert, type Snapshot } from "../protocol/snapshot.ts";
import { drawAlert, type AlertItem } from "./alert.ts";
import {
  activeBadge,
  activityBar,
  arrow,
  divisionDots,
  fallbackEmblem,
  glow,
  graph,
  TIER_COLORS,
  voiceIcon,
  type OldSign,
} from "./images.ts";
import { changeColor, contextOf, mmrPicture, pageNotch, rankPicture, sessionPicture, signed, smallNotch, turnOf, condensedBadge } from "./mmr.ts";
import { canWrite } from "./text.ts";

const MESSAGES = {
  en: {
    "no-source": "Set up the source",
    connecting: "Connecting…",
    unreachable: "Provider not found",
    refused: "Refused by the provider",
    "no-log": "Game log not found",
    "no-search": "Search a ranked match",
    "unknown-log": "Game log not readable",
    "invalid-data": "Invalid data",
    incompatible: "Incompatible protocol",
    unplugged: "OFFLINE",
    clock: "OUTDATED",
  },
  fr: {
    "no-source": "Configurer la source",
    connecting: "Connexion…",
    unreachable: "Fournisseur injoignable",
    refused: "Refusé par le fournisseur",
    "no-log": "Journal du jeu introuvable",
    "no-search": "Cherche un match classé",
    "unknown-log": "Journal du jeu illisible",
    "invalid-data": "Données invalides",
    incompatible: "Protocole incompatible",
    unplugged: "HORS LIGNE",
    clock: "PAS À JOUR",
  },
};

export type MessageId = Exclude<keyof typeof MESSAGES.en, OldSign>;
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
      /** Everything on one page, in small, instead of large texts on two pages. */
      condensed?: boolean;
      /** Milliseconds before the session shows, without any new message. */
      sessionIn?: number | null;
    }
  /** Takes the place of the MMR for a moment after a match, with a transition at each end. */
  | { kind: "session"; elapsed: number; timeLeft: number; under: Extract<Display, { kind: "snapshot" }> }
  /** Drawn over what it interrupts, which shows again when the alert leaves. */
  | { kind: "alert"; alert: Alert; elapsed: number; under: Exclude<Display, { kind: "alert" | "intro" }> }
  /** The picture of the intro, or the usual display that fades in after it. */
  | { kind: "intro"; picture: string | null; opacity: number; under: Display | null };

/** Characters of an emblem that can be sent ten times per second. */
const LIGHT = 100_000;

/** Every item of layouts/infobar.json. */
export const ITEM_KEYS = [
  "page-emblem", "page-mmr", "page-context", "page-session",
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

function signOf({ linkLost, snapshot }: Extract<Display, { kind: "snapshot" }>): OldSign | null {
  return linkLost ? "unplugged" : snapshot.stale ? "clock" : null;
}

function clock(milliseconds: number): string {
  const seconds = Math.ceil(milliseconds / 1000);
  return [Math.floor(seconds / 60), seconds % 60].map((part) => String(part).padStart(2, "0")).join(":");
}

/**
 * Values for every item of the layout, hidden ones included, so nothing remains
 * from the previous display. Items cannot move at runtime: those whose position
 * depends on their content exist several times ("alert-user-1", "alert-user-2"...)
 * and only the right one is enabled.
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
  const sign = display.kind === "snapshot" ? signOf(display) : null;
  const show = (key: ItemKey, value: string | null, color?: string): void => {
    if (value === null) return;
    feedback[key] = { enabled: true, value, ...(color && { color }), opacity: sign ? 0.5 : 1 };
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

  if (display.kind === "session") {
    const { snapshot, emblem } = display.under;
    const light = emblem && lightEmblem(emblem);
    const turn = turnOf(display.elapsed, display.timeLeft);
    const feedback = buildFeedback(display.under, language);
    const sign = signOf(display.under);
    const opacity = sign ? 0.5 : 1;
    if (sign) feedback.link = { enabled: true, value: pageNotch(sign, MESSAGES[language][sign], snapshot), opacity: 1 };
    // A heavy emblem stays where it is and only fades under a veil: sending it again would slow the transition down.
    const heavy = (light?.length ?? 0) > LIGHT;
    if (snapshot.rank && !heavy) {
      const { emblem: seen } = turn;
      feedback["page-emblem"] = seen.opacity > 0
        ? { enabled: true, value: rankPicture(light, TIER_COLORS[tierOf(snapshot.rank.id)], seen), opacity }
        : { enabled: false };
    }
    feedback["page-mmr"] = { enabled: true, value: mmrPicture(snapshot, turn, heavy ? 1 - turn.emblem.opacity : 0, sign !== null), opacity };
    feedback["page-session"] = { enabled: true, value: sessionPicture(snapshot, turn, sign !== null), opacity };
    feedback["page-context"] = { enabled: false };
    return feedback;
  }

  const { snapshot, emblem } = display;
  if (sign) {
    // The condensed page is full: the icon alone fits between the playlist and the record.
    const picture = display.condensed ? smallNotch(sign, 102) : pageNotch(sign, MESSAGES[language][sign], snapshot);
    feedback.link = { enabled: true, value: picture, opacity: 1 };
  } else if (snapshot.pending && display.condensed) {
    show("link", condensedBadge());
  }
  const { account, playlist, rank, mmr, session } = snapshot;
  const tint = TIER_COLORS[rank ? tierOf(rank.id) : "unranked"];

  if (!display.condensed) {
    if (rank) show("page-emblem", rankPicture(emblem && lightEmblem(emblem), tint));
    show("page-mmr", mmrPicture(snapshot, undefined, 0, sign !== null));
    const context = contextOf(snapshot);
    if (!canWrite(context, 600)) show("page-context", context);
    return feedback;
  }

  if (rank) {
    show("glow", glow(tint));
    show("emblem", emblem ?? fallbackEmblem(tint));
    show("rank", (rank.estimated ? "~" : "") + shortName(rank.id), tint);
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
  return feedback;
}
