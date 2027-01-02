import type { LogEvent } from "./lines.ts";
import { estimateRank, playlistName } from "./playlists.ts";

/** Without any search for this long, the next one starts a new session. */
const SESSION_GAP = 3 * 3_600_000;
/** What a match is usually worth. */
const USUAL_CHANGE = 9;
/** Beyond, the number of wins cannot be told from the change of MMR. */
const MAX_MATCHES = 4;
/** A larger change for each match, while in a group, is the MMR of someone else. */
const MAX_CHANGE = 60;
const MAX_HISTORY = 200;
const MAX_NAME = 8;

/** One account in one playlist. */
interface Line {
  /** Not rounded: two matches in a row never give exactly the same. */
  mmr: number | null;
  /** Matches played since this MMR was read. */
  matches: number;
  start: number;
  lastDelta: number | null;
  wins: number;
  losses: number;
  /** False when wins and losses could not be told. */
  counted: boolean;
  history: number[];
}

/**
 * Wins and losses behind a change of MMR, or null when they cannot be told. The log never gives the result of a match.
 * A match that changed nothing, such as one that was cancelled, is left out.
 */
export function resultsOf(change: number, matches: number): { wins: number; losses: number } | null {
  if (matches > MAX_MATCHES) return null;
  const played = Math.max(1, matches);
  if (played === 1) return change > 0 ? { wins: 1, losses: 0 } : { wins: 0, losses: 1 };
  const balance = Math.max(-played, Math.min(played, Math.round(change / USUAL_CHANGE)));
  const counted = (played - balance) % 2 === 0 ? played : played - 1;
  const wins = (counted + balance) / 2;
  return { wins, losses: counted - wins };
}

/** Follows the log line by line and keeps the MMR of each account and playlist. */
export class Tracker {
  readonly #names: Record<string, string>;
  readonly #lines = new Map<string, Line>();
  #account = { id: "", name: "" };
  #playlist: number | null = null;
  /** Written just before the search it belongs to. */
  #mmr: number | null = null;
  #searchedAt = -Infinity;
  /** A value too far from the previous one, kept until the size of the group is known. */
  #doubtful: { line: Line; mmr: number } | null = null;
  #match: { line: Line; over: boolean } | null = null;
  #unknownFormat = false;

  /** @param names what to show for the accounts, by name in the game */
  constructor(names: Record<string, string> = {}) {
    this.#names = names;
  }

  /** The game searched for a ranked match without the MMR that used to come with it. */
  get unknownFormat(): boolean {
    return this.#unknownFormat;
  }

  read(event: LogEvent): void {
    if (event.type === "mmr") this.#mmr = event.mmr;
    if (event.type === "search") this.#search(event.playlists, event.at);
    if (event.type === "party") this.#settle(event.size);
    if (event.type === "join") this.#join(event.playlist, event.again);
    // A ranked match that is left before its end counts too.
    if (event.type === "finished" || event.type === "menu" || event.type === "open") this.#endMatch();
    if (event.type === "login") this.#account = { id: event.id, name: event.name };
  }

  /** The rl-mmr message for the account and the playlist in use. Null before the first ranked search. */
  get message(): { pending: boolean; [field: string]: unknown } | null {
    if (this.#playlist === null) return null;
    const line = this.#line(this.#playlist);
    const mmr = line.mmr === null ? null : Math.round(line.mmr);
    const rank = mmr === null ? null : estimateRank(this.#playlist, mmr);
    return {
      protocol: "rl-mmr",
      version: "1.3",
      account: this.#accountName(),
      playlist: playlistName(this.#playlist)!,
      mmr,
      pending: mmr !== null && line.matches > 0,
      rank: rank && { ...rank, estimated: true },
      session: mmr === null ? null : {
        delta: mmr - line.start,
        lastDelta: line.lastDelta,
        wins: line.counted ? line.wins : null,
        losses: line.counted ? line.losses : null,
        history: line.history,
      },
    };
  }

  #accountName(): string {
    const { name } = this.#account;
    return [...(this.#names[name.toLowerCase()] ?? name).trim()].slice(0, MAX_NAME).join("").trim() || "RL";
  }

  #line(playlist: number): Line {
    const key = `${this.#account.id} ${playlist}`;
    let line = this.#lines.get(key);
    if (!line) {
      line = { mmr: null, matches: 0, start: 0, lastDelta: null, wins: 0, losses: 0, counted: true, history: [] };
      this.#lines.set(key, line);
    }
    return line;
  }

  #search(playlists: number[], at: number): void {
    const mmr = this.#mmr;
    this.#mmr = null;
    this.#doubtful = null;
    if (at - this.#searchedAt > SESSION_GAP) this.#lines.clear();
    this.#searchedAt = at;
    // One value for several playlists: nothing says which one it belongs to.
    const [playlist] = playlists;
    if (playlist === undefined || playlists.length > 1 || playlistName(playlist) === null) return;
    this.#playlist = playlist;
    const line = this.#line(playlist);
    this.#unknownFormat = mmr === null || mmr < 0 || mmr > 9999;
    if (mmr === null || this.#unknownFormat) return;
    if (line.mmr !== null && Math.abs(mmr - line.mmr) > MAX_CHANGE * Math.max(1, line.matches)) {
      this.#doubtful = { line, mmr };
      line.matches = Math.max(1, line.matches);
    } else this.#update(line, mmr);
  }

  /** Alone, a sudden change is real, at the start of a season for example. In a group, it is not the MMR of this player. */
  #settle(size: number): void {
    const doubtful = this.#doubtful;
    this.#doubtful = null;
    if (doubtful && size === 1) this.#restart(doubtful.line, doubtful.mmr);
  }

  #restart(line: Line, mmr: number): void {
    const start = Math.round(mmr);
    Object.assign(line, { mmr, matches: 0, start, lastDelta: null, wins: 0, losses: 0, counted: true, history: [start] });
  }

  #update(line: Line, mmr: number): void {
    if (line.mmr === null) return this.#restart(line, mmr);
    // The result of the last match is not counted yet: seen after a match left before its end.
    if (mmr === line.mmr) return;
    const value = Math.round(mmr);
    const results = resultsOf(mmr - line.mmr, line.matches);
    line.lastDelta = value - Math.round(line.mmr);
    if (results) {
      line.wins += results.wins;
      line.losses += results.losses;
    } else line.counted = false;
    line.mmr = mmr;
    line.matches = 0;
    line.history = [...line.history, value].slice(-MAX_HISTORY);
  }

  #join(playlist: number, again: boolean): void {
    // Back in the match that was just left: it is the same one.
    if (again && this.#match?.over) {
      this.#match.line.matches = Math.max(0, this.#match.line.matches - 1);
      this.#match.over = false;
      return;
    }
    this.#endMatch();
    this.#match = null;
    if (playlistName(playlist) === null) return;
    this.#playlist = playlist;
    this.#match = { line: this.#line(playlist), over: false };
  }

  #endMatch(): void {
    if (!this.#match || this.#match.over) return;
    this.#match.over = true;
    this.#match.line.matches++;
  }
}
