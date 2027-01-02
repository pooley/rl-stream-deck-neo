import { isRankId, type RankId } from "./ranks.ts";

export const PROTOCOL = "rl-mmr";
export const MAJOR_VERSION = 1;

const MAX_MMR = 9999;
const MAX_LABEL_LENGTH = 8;
const MAX_HISTORY = 200;
const MAX_ACTIVITY_LENGTH = 40;
const MAX_ALERTS = 20;
const MAX_ALERT_AMOUNT = 9_999_999;
const VERSION = /^(\d+)\.\d+$/;
const COLOR = /^#[0-9a-f]{6}$/i;
const LABEL = /^\S(?:.*\S)?$/u;
const UTC_DATE =
  /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?Z$/;

/** A validated message. Optional fields missing from the message are null. */
export interface Snapshot {
  updatedAt: string | null;
  stale: boolean;
  /** A match has ended and its result is not known yet: the values are those before it. */
  pending: boolean;
  account: string;
  playlist: string;
  /** `estimated`: worked out from the MMR rather than given by the game. */
  rank: { id: RankId; division: number | null; estimated: boolean } | null;
  mmr: number | null;
  session: {
    /** Current MMR minus the MMR at the start of the session. */
    delta: number | null;
    /** Latest MMR change. */
    lastDelta: number | null;
    wins: number | null;
    losses: number | null;
    /** Oldest to newest. */
    history: number[];
  };
  /** Something temporary that takes the place of the MMR until it ends. Times in milliseconds since 1970. */
  activity: Activity | null;
  /** Recent stream alerts, oldest first. Each one is shown once, over everything else. */
  alerts: Alert[];
}

export const ALERT_TYPES = ["follow", "sub", "gift", "tip", "cheer", "raid"] as const;
export type AlertType = (typeof ALERT_TYPES)[number];

export interface Alert {
  /** Tells a new alert from one already shown. */
  id: string;
  type: AlertType;
  user: string;
  /** Who received a gifted sub. */
  recipient: string | null;
  /** Months, gifted subs, money, bits or viewers, depending on the type. */
  amount: number | null;
  /** Symbol, for a tip. */
  currency: string | null;
  seconds: number;
}

export interface Activity {
  label: string;
  /** Small line above the label. */
  title: string | null;
  /** Small line under the label. */
  detail: string | null;
  /** #RRGGBB */
  color: string | null;
  startedAt: number;
  endsAt: number;
}

export type ErrorCode = "invalid-json" | "incompatible-version" | "invalid-field";
export type Warning = "history-mismatch";

export type ParseResult =
  | { ok: true; snapshot: Snapshot; warnings: Warning[] }
  | { ok: false; code: ErrorCode; path: string; message: string };

class Rejection extends Error {
  readonly code: ErrorCode;
  readonly path: string;

  constructor(code: ErrorCode, path: string, message: string) {
    super(message);
    this.code = code;
    this.path = path;
  }
}

function invalid(path: string, expected: string): Rejection {
  return new Rejection("invalid-field", path, `${path || "message"} must be ${expected}`);
}

function object(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw invalid(path, "an object");
  }
  return value as Record<string, unknown>;
}

function integer(value: unknown, path: string, min: number, max: number): number {
  if (!Number.isInteger(value) || (value as number) < min || (value as number) > max) {
    throw invalid(path, `an integer from ${min} to ${max}`);
  }
  return value as number;
}

function optionalInteger(value: unknown, path: string, min: number, max: number): number | null {
  return value === undefined || value === null ? null : integer(value, path, min, max);
}

function label(value: unknown, path: string, max = MAX_LABEL_LENGTH): string {
  if (typeof value !== "string" || !LABEL.test(value) || [...value].length > max) {
    throw invalid(path, `1 to ${max} characters, with no space at either end`);
  }
  return value;
}

function date(value: unknown, path: string): string {
  if (typeof value !== "string" || !UTC_DATE.test(value)) throw invalid(path, "a UTC date such as 2026-01-31T18:30:00Z");
  return value;
}

function checkHeader(message: Record<string, unknown>): void {
  if (message.protocol !== PROTOCOL) throw invalid("protocol", `"${PROTOCOL}"`);
  const version = typeof message.version === "string" ? VERSION.exec(message.version) : null;
  if (!version) throw invalid("version", 'a "major.minor" string');
  if (Number(version[1]) !== MAJOR_VERSION) {
    throw new Rejection(
      "incompatible-version",
      "version",
      `version ${message.version} is not supported, expected ${MAJOR_VERSION}.x`,
    );
  }
}

function readRank(value: unknown): Snapshot["rank"] {
  if (value === undefined || value === null) return null;
  const rank = object(value, "rank");
  if (!isRankId(rank.id)) throw invalid("rank.id", "a standard rank id");
  const division = optionalInteger(rank.division, "rank.division", 1, 4);
  const hasDivisions = rank.id !== "unranked" && rank.id !== "supersonic_legend";
  const { estimated = false } = rank;
  if (typeof estimated !== "boolean") throw invalid("rank.estimated", "a boolean");
  return { id: rank.id, division: hasDivisions ? division : null, estimated };
}

function readSession(value: unknown): Snapshot["session"] {
  const session = value === undefined || value === null ? {} : object(value, "session");
  const history = session.history ?? [];
  if (!Array.isArray(history) || history.length > MAX_HISTORY) {
    throw invalid("session.history", `a list of at most ${MAX_HISTORY} values`);
  }
  return {
    delta: optionalInteger(session.delta, "session.delta", -MAX_MMR, MAX_MMR),
    lastDelta: optionalInteger(session.lastDelta, "session.lastDelta", -MAX_MMR, MAX_MMR),
    wins: optionalInteger(session.wins, "session.wins", 0, MAX_MMR),
    losses: optionalInteger(session.losses, "session.losses", 0, MAX_MMR),
    history: history.map((point, i) => integer(point, `session.history[${i}]`, 0, MAX_MMR)),
  };
}

function readActivity(value: unknown): Activity | null {
  if (value === undefined || value === null) return null;
  const activity = object(value, "activity");
  const startedAt = Date.parse(date(activity.startedAt, "activity.startedAt"));
  const endsAt = Date.parse(date(activity.endsAt, "activity.endsAt"));
  if (!(endsAt > startedAt)) throw invalid("activity.endsAt", "after activity.startedAt");
  const { color } = activity;
  if (color != null && (typeof color !== "string" || !COLOR.test(color))) throw invalid("activity.color", "a color such as #a46af2");
  const line = (key: "title" | "detail"): string | null =>
    activity[key] == null ? null : label(activity[key], `activity.${key}`, MAX_ACTIVITY_LENGTH);
  return {
    label: label(activity.label, "activity.label", MAX_ACTIVITY_LENGTH),
    title: line("title"),
    detail: line("detail"),
    color: (color as string | null | undefined) ?? null,
    startedAt,
    endsAt,
  };
}

function readAlerts(value: unknown): Alert[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > MAX_ALERTS) throw invalid("alerts", `a list of at most ${MAX_ALERTS} alerts`);
  return value.flatMap((item, i): Alert[] => {
    const path = `alerts[${i}]`;
    const alert = object(item, path);
    const { type, amount } = alert;
    if (typeof type !== "string") throw invalid(`${path}.type`, "a string");
    // A type added by a newer version: ignored, like an unknown field.
    if (!ALERT_TYPES.includes(type as AlertType)) return [];
    if (amount != null && !(typeof amount === "number" && amount >= 0 && amount <= MAX_ALERT_AMOUNT)) {
      throw invalid(`${path}.amount`, `a number from 0 to ${MAX_ALERT_AMOUNT}`);
    }
    return [{
      id: label(alert.id, `${path}.id`, 64),
      type: type as AlertType,
      user: label(alert.user, `${path}.user`, MAX_ACTIVITY_LENGTH),
      recipient: alert.recipient == null ? null : label(alert.recipient, `${path}.recipient`, MAX_ACTIVITY_LENGTH),
      amount: (amount as number | null | undefined) ?? null,
      currency: alert.currency == null ? null : label(alert.currency, `${path}.currency`, 3),
      seconds: integer(alert.seconds, `${path}.seconds`, 3, 60),
    }];
  });
}

function readSnapshot(value: unknown): Snapshot {
  const message = object(value, "");
  checkHeader(message);
  const { updatedAt, stale, pending } = message;
  if (stale !== undefined && typeof stale !== "boolean") throw invalid("stale", "a boolean");
  if (pending !== undefined && typeof pending !== "boolean") throw invalid("pending", "a boolean");
  if (message.mmr === undefined) throw invalid("mmr", "present, null when unknown");
  return {
    updatedAt: updatedAt == null ? null : date(updatedAt, "updatedAt"),
    stale: stale ?? false,
    pending: pending ?? false,
    account: label(message.account, "account"),
    playlist: label(message.playlist, "playlist"),
    rank: readRank(message.rank),
    mmr: optionalInteger(message.mmr, "mmr", 0, MAX_MMR),
    session: readSession(message.session),
    activity: readActivity(message.activity),
    alerts: readAlerts(message.alerts),
  };
}

export type Extras = Pick<Snapshot, "activity" | "alerts">;
export type ExtrasResult = { ok: true; extras: Extras } | Extract<ParseResult, { ok: false }>;

/** The graph is only trustworthy when its last point is the current MMR. */
export function hasConsistentHistory({ mmr, session }: Snapshot): boolean {
  return session.history.length === 0 || session.history.at(-1) === mmr;
}

function parse<Result>(text: string, read: (value: unknown) => Result): Result | Extract<ParseResult, { ok: false }> {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { ok: false, code: "invalid-json", path: "", message: "message is not valid JSON" };
  }
  try {
    return read(value);
  } catch (error) {
    if (!(error instanceof Rejection)) throw error;
    return { ok: false, code: error.code, path: error.path, message: error.message };
  }
}

/** Validates one message. An invalid message is rejected as a whole. */
export function parseSnapshot(text: string): ParseResult {
  return parse<ParseResult>(text, (value) => {
    const snapshot = readSnapshot(value);
    return { ok: true, snapshot, warnings: hasConsistentHistory(snapshot) ? [] : ["history-mismatch"] };
  });
}

/** Only the alerts and the activity, for a program that does not give the MMR: the rest can be missing, and is not read. */
export function parseExtras(text: string): ExtrasResult {
  return parse<ExtrasResult>(text, (value) => {
    const message = object(value, "");
    checkHeader(message);
    return { ok: true, extras: { activity: readActivity(message.activity), alerts: readAlerts(message.alerts) } };
  });
}
