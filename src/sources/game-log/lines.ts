/**
 * The lines of Launch.log that matter here. This file also holds the secrets of the login and of the servers: only the
 * values below leave this module, never the text of a line.
 */
export type LogEvent =
  /** The game starts: always the first line. */
  | { type: "open" }
  | { type: "login"; id: string; name: string }
  /** Written just before a search. */
  | { type: "mmr"; mmr: number }
  /** `at` in milliseconds since 1970. */
  | { type: "search"; playlists: number[]; at: number }
  /** Follows each search. */
  | { type: "party"; size: number }
  | { type: "join"; playlist: number; again: boolean }
  /** Written several times for each match. */
  | { type: "finished" }
  | { type: "menu" };

const RULES: [pattern: RegExp, read: (groups: string[]) => LogEvent][] = [
  [/^\W*Log: Log file open, /, () => ({ type: "open" })],
  [
    /\] Party: HandleLocalPlayerLoginStatusChanged PlayerName=(.+?) PlayerID=(\S+) LoginStatus=LS_LoggedIn IsPrimary=True\b/,
    ([name, id]) => ({ type: "login", id: id!, name: name! }),
  ],
  [/\] Matchmaking: Pre-divide PartyLeaderMMR: (-?\d+(?:\.\d+)?)/, ([mu]) => ({ type: "mmr", mmr: Number(mu) * 20 + 100 })],
  [
    /\] Matchmaking: StartMatchmaking at (\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) .*?\bfor playlists ([\d, ]+)/,
    ([day, time, playlists]) => ({ type: "search", playlists: playlists!.match(/\d+/g)!.map(Number), at: Date.parse(`${day}T${time}Z`) }),
  ],
  [/\] Matchmaking: .*GetOrderedPartyMemberIDs\(\)\.Length=\((\d+)\)/, ([size]) => ({ type: "party", size: Number(size) })],
  [
    /\] JoinGame: StartJoin .*JoinSettings=\(\(PlaylistId=(\d+)(.*)/,
    ([playlist, rest]) => ({ type: "join", playlist: Number(playlist), again: rest!.includes("bRankedReconnect=True") }),
  ],
  [/\] Party: Ranked Game Finished\b/, () => ({ type: "finished" })],
  [/\] Log: LoadMap: MENU_/i, () => ({ type: "menu" })],
];

export function readLine(line: string): LogEvent | null {
  for (const [pattern, read] of RULES) {
    const match = pattern.exec(line);
    if (match) return read(match.slice(1));
  }
  return null;
}
