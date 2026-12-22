import { isRankId, type RankId } from "./ranks.ts";

export const PROTOCOL = "rl-mmr";
export const MAJOR_VERSION = 1;

const MAX_MMR = 9999;
const MAX_LABEL_LENGTH = 8;
const MAX_HISTORY = 200;
const VERSION = /^(\d+)\.\d+$/;
const LABEL = /^\S(?:.*\S)?$/u;
const UTC_DATE =
  /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?Z$/;

/** A validated message. Optional fields missing from the message are null. */
export interface Snapshot {
  updatedAt: string | null;
  stale: boolean;
  account: string;
  playlist: string;
  rank: { id: RankId; division: number | null } | null;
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

function label(value: unknown, path: string): string {
  if (typeof value !== "string" || !LABEL.test(value) || [...value].length > MAX_LABEL_LENGTH) {
    throw invalid(path, `1 to ${MAX_LABEL_LENGTH} characters, with no space at either end`);
  }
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
  return { id: rank.id, division: hasDivisions ? division : null };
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

function readSnapshot(value: unknown): Snapshot {
  const message = object(value, "");
  checkHeader(message);
  const { updatedAt, stale } = message;
  if (updatedAt != null && (typeof updatedAt !== "string" || !UTC_DATE.test(updatedAt))) {
    throw invalid("updatedAt", "a UTC date such as 2026-01-31T18:30:00Z");
  }
  if (stale !== undefined && typeof stale !== "boolean") throw invalid("stale", "a boolean");
  if (message.mmr === undefined) throw invalid("mmr", "present, null when unknown");
  return {
    updatedAt: (updatedAt as string | null | undefined) ?? null,
    stale: stale ?? false,
    account: label(message.account, "account"),
    playlist: label(message.playlist, "playlist"),
    rank: readRank(message.rank),
    mmr: optionalInteger(message.mmr, "mmr", 0, MAX_MMR),
    session: readSession(message.session),
  };
}

/** The graph is only trustworthy when its last point is the current MMR. */
export function hasConsistentHistory({ mmr, session }: Snapshot): boolean {
  return session.history.length === 0 || session.history.at(-1) === mmr;
}

/** Validates one message. An invalid message is rejected as a whole. */
export function parseSnapshot(text: string): ParseResult {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { ok: false, code: "invalid-json", path: "", message: "message is not valid JSON" };
  }
  try {
    const snapshot = readSnapshot(value);
    return { ok: true, snapshot, warnings: hasConsistentHistory(snapshot) ? [] : ["history-mismatch"] };
  } catch (error) {
    if (!(error instanceof Rejection)) throw error;
    return { ok: false, code: error.code, path: error.path, message: error.message };
  }
}
