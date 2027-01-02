import assert from "node:assert/strict";
import { appendFile, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { parseSnapshot, type Snapshot } from "../src/protocol/snapshot.ts";
import { readLine } from "../src/sources/game-log/lines.ts";
import { estimateRank, playlistName } from "../src/sources/game-log/playlists.ts";
import { GameLogSource, parseAccounts, type GameLogSettings } from "../src/sources/game-log/source.ts";
import { THRESHOLDS } from "../src/sources/game-log/thresholds.ts";
import { resultsOf, Tracker } from "../src/sources/game-log/tracker.ts";

const OPEN = "Log: Log file open, 30/09/2026 17:03:55";
const MENU = "[0800.00] Log: LoadMap: MENU_Main_p?closed";
const FINISHED = "[0700.00] Party: Ranked Game Finished, Clear party member server";
const login = (name: string, id = name): string =>
  `[0015.70] Party: HandleLocalPlayerLoginStatusChanged PlayerName=${name} PlayerID=Epic|${id}|0 LoginStatus=LS_LoggedIn IsPrimary=True IsInParty=False`;
const join_ = (playlist: number, more = ""): string =>
  `[0313.38] JoinGame: StartJoin Reservation=((ServerName="EU0",Playlist=${playlist},DSRToken="secret",JoinPassword="secret")) JoinSettings=((PlaylistId=${playlist}${more}))`;
/** As the game writes it: the MMR comes before the search, the size of the group after. */
function search(mmr: number | null, { playlists = "11", time = "10:00:00", size = 1 } = {}): string[] {
  const mu = mmr === null ? [] : [`[0296.96] Matchmaking: Pre-divide PartyLeaderMMR: ${((mmr - 100) / 20).toFixed(4)}`];
  return [
    ...mu,
    "[0296.96] Matchmaking: Post-divide PartyLeaderMMR: 1.0000",
    "[0296.96] Matchmaking: PartyLeaderTier=(16)",
    `[0296.96] Matchmaking: StartMatchmaking at 2026-09-30 ${time} in EU9,EU7 for playlists ${playlists} on game server `,
    `[0296.96] Matchmaking: PreferredRegions.Length=(5) PreferredPlaylists.Length=(1) Party.GetOrderedPartyMemberIDs().Length=(${size})`,
  ];
}
/** Written three times by the game. */
const match = (playlist = 11): string[] => [join_(playlist), FINISHED, FINISHED, MENU, FINISHED];

function follow(...lines: (string | string[])[]) {
  const tracker = new Tracker({ mainname: "MAIN" });
  const read = (...more: (string | string[])[]): Snapshot | null => {
    for (const line of more.flat()) {
      const event = readLine(line);
      if (event) tracker.read(event);
    }
    if (!tracker.message) return null;
    const result = parseSnapshot(JSON.stringify(tracker.message));
    assert.ok(result.ok, JSON.stringify(result));
    assert.deepEqual(result.warnings, []);
    return result.snapshot;
  };
  return { tracker, read, first: read(...lines) };
}

test("only takes known values from a line, never its text", () => {
  assert.deepEqual(readLine("[0107.43] Matchmaking: Pre-divide PartyLeaderMMR: 40.9274"), { type: "mmr", mmr: 40.9274 * 20 + 100 });
  assert.deepEqual(readLine(join_(13, ',Password="secret",bRankedReconnect=True')), { type: "join", playlist: 13, again: true });
  assert.deepEqual(readLine(search(null)[2]!), { type: "search", playlists: [11], at: Date.parse("2026-09-30T10:00:00Z") });
  assert.equal(readLine("[0121.98] EAC: Beginning protected session"), null);
});

test("shows the MMR of the first ranked search, with an estimated rank", () => {
  const { first, read } = follow(OPEN, login("MainName"));
  assert.equal(first, null);
  assert.equal(read(search(1400, { playlists: "2" })), null, "a casual search has an MMR too");
  const snapshot = read(search(919, { playlists: "13" }))!;
  assert.deepEqual([snapshot.account, snapshot.playlist, snapshot.mmr, snapshot.pending], ["MAIN", "3v3", 919, false]);
  assert.deepEqual(snapshot.rank, { id: "diamond_2", division: 1, estimated: true });
  assert.deepEqual(snapshot.session, { delta: 0, lastDelta: null, wins: 0, losses: 0, history: [919] });
});

test("counts each match once, from the next search on", () => {
  const { read } = follow(OPEN, login("MainName"), search(1000));
  assert.equal(read(join_(11))!.pending, false);
  assert.equal(read(FINISHED)!.pending, true, "the MMR shown is the one before the match");
  assert.equal(read(FINISHED, MENU, FINISHED)!.mmr, 1000);
  const won = read(search(1009))!;
  assert.deepEqual([won.mmr, won.pending], [1009, false]);
  const lost = read(match(), search(999))!;
  assert.deepEqual(lost.session, { delta: -1, lastDelta: -10, wins: 1, losses: 1, history: [1000, 1009, 999] });
  assert.deepEqual(read(match(2), search(1400, { playlists: "2" }))!.session, lost.session, "a casual match changes nothing");
});

test("keeps old values marked after a match left before its end", () => {
  const { read } = follow(OPEN, login("MainName"), search(1000), join_(11), MENU);
  assert.equal(read()!.pending, true);
  const same = read(search(1000))!;
  assert.deepEqual([same.pending, same.session.losses], [true, 0], "the game does not know the result yet");
  // Both at once: a loss for the match left, then another one.
  assert.deepEqual(read(match(), search(981))!.session, { delta: -19, lastDelta: -19, wins: 0, losses: 2, history: [1000, 981] });
});

test("coming back to the match does not count it twice", () => {
  const { read } = follow(OPEN, login("MainName"), search(1000), join_(11), OPEN, login("MainName"));
  assert.equal(read()!.pending, true);
  assert.equal(read(join_(11, ",bRankedReconnect=True"))!.pending, false);
  assert.deepEqual(read(FINISHED, search(1009))!.session.wins, 1);
});

test("tells wins and losses from the change of MMR", () => {
  const results = (change: number, matches: number) => Object.values(resultsOf(change, matches) ?? {}).join("-");
  assert.equal(results(16, 1), "1-0");
  assert.equal(results(-2, 1), "0-1");
  assert.equal(results(9, 0), "1-0", "played elsewhere");
  assert.equal(results(1, 2), "1-1");
  assert.equal(results(9, 2), "1-0", "one of them was cancelled");
  assert.equal(results(-10, 3), "1-2");
  assert.equal(resultsOf(9, 5), null);
});

test("leaves the record out when it cannot be told", () => {
  const { read } = follow(OPEN, login("MainName"), search(1000), Array.from({ length: 5 }, () => match()).flat());
  const { session, mmr } = read(search(1009))!;
  assert.deepEqual([mmr, session.wins, session.losses, session.delta], [1009, null, null, 9]);
});

test("ignores the MMR of someone else in a group, and accepts a new season alone", () => {
  const { read } = follow(OPEN, login("MainName"), search(1000), match());
  const group = read(search(1500, { size: 3 }))!;
  assert.deepEqual([group.mmr, group.pending], [1000, true]);
  assert.equal(read(search(1009, { size: 3 }))!.mmr, 1009);
  const season = read(search(800))!;
  assert.deepEqual([season.mmr, season.pending, season.session.wins, season.session.history], [800, false, 0, [800]]);
});

test("keeps each account and playlist apart", () => {
  const { read } = follow(OPEN, login("MainName"), search(1000), match(), search(1009), search(700, { playlists: "10" }));
  assert.equal(read()!.playlist, "1v1");
  assert.deepEqual(read(search(1009))!.session.history, [1000, 1009]);
  const other = read(login("SomeoneElse"))!;
  assert.deepEqual([other.account, other.playlist, other.mmr, other.rank], ["SomeoneE", "2v2", null, null], "nothing known yet for this account");
  assert.equal(read(search(1300))!.mmr, 1300);
  assert.equal(read(login("MainName"))!.mmr, 1009);
});

test("starts a new session after three hours without a search", () => {
  const { read } = follow(OPEN, login("MainName"), search(1000), match(), search(1009, { time: "12:59:00" }), match(), OPEN, login("MainName"));
  assert.deepEqual(read()!.session.history, [1000, 1009], "the game starting again is not a new session");
  assert.deepEqual(read(search(1018, { time: "16:00:00" }))!.session, { delta: 0, lastDelta: null, wins: 0, losses: 0, history: [1018] });
});

test("does not guess the playlist of a search for several of them", () => {
  const { read } = follow(OPEN, login("MainName"), search(1000));
  assert.equal(read(search(1200, { playlists: "11,13" }))!.mmr, 1000);
  assert.deepEqual([read(join_(13))!.playlist, read()!.mmr], ["3v3", null]);
});

test("notices that the game does not write the MMR any more", () => {
  const { tracker, read } = follow(OPEN, login("MainName"), search(null));
  assert.equal(tracker.unknownFormat, true);
  read(search(1000));
  assert.equal(tracker.unknownFormat, false);
});

test("every threshold is in order, and every playlist has a name that fits", () => {
  for (const [playlist, ranks] of Object.entries(THRESHOLDS)) {
    assert.equal(ranks.length, 22);
    const starts = ranks.flatMap(([, divisions]) => divisions);
    assert.ok(starts.every((start, i) => i === 0 || start > starts[i - 1]!), playlist);
  }
  for (const id of [10, 11, 13, 27, 28, 29, 30]) assert.ok(playlistName(id)!.length <= 8);
  assert.deepEqual(estimateRank(11, 0), { id: "bronze_1", division: 1 });
  assert.deepEqual(estimateRank(11, 971), { id: "diamond_2", division: 3 });
  assert.deepEqual(estimateRank(11, 1950), { id: "supersonic_legend", division: null });
  assert.equal(estimateRank(27, 900), null);
});

test("reads the names of the accounts", () => {
  assert.deepEqual(parseAccounts(" MainName = MAIN,Other=ALT, broken, =X"), { mainname: "MAIN", other: "ALT" });
});

async function run(t: TestContext, content: string[] | null, settings: GameLogSettings = {}) {
  const folder = await mkdtemp(join(tmpdir(), "game-log-"));
  const path = join(folder, "Launch.log");
  if (content) await writeFile(path, content.join("\r\n") + "\r\n");
  const events: string[] = [];
  const messages: Snapshot[] = [];
  const source = new GameLogSource({ path, ...settings }, { interval: 10, pendingDelay: 150 });
  t.after(async () => {
    source.stop();
    await rm(folder, { recursive: true });
  });
  source.start({
    onMessage: (text) => {
      const result = parseSnapshot(text);
      assert.ok(result.ok);
      messages.push(result.snapshot);
    },
    onDown: () => void events.push("down"),
    onFailure: (problem) => void (events.at(-1) !== problem && events.push(problem)),
  });
  const until = async (condition: () => boolean) => {
    for (let i = 0; i < 300 && !condition(); i++) await delay(10);
    assert.ok(condition());
  };
  const add = (...lines: string[]) => appendFile(path, lines.join("\r\n") + "\r\n");
  return { path, events, messages, source, until, add };
}

test("follows the file, half-written lines and new files included", async (t) => {
  const { path, events, messages, until, add } = await run(t, null, { accounts: "MainName = MAIN" });
  await until(() => events.at(-1) === "no-log");
  await writeFile(path, [OPEN, login("MainName"), ""].join("\r\n"));
  await until(() => events.at(-1) === "no-search");
  const [mu, ...rest] = search(1000);
  await appendFile(path, mu!.slice(0, 40));
  await delay(50);
  await appendFile(path, mu!.slice(40) + "\r\n");
  await add(...rest);
  await until(() => messages.length === 1);
  assert.deepEqual([messages[0]!.account, messages[0]!.mmr], ["MAIN", 1000]);

  // The game starts again: same name, another file, longer than the previous one.
  await rename(path, `${path}.old`);
  await until(() => events.at(-2) === "down");
  await writeFile(path, [OPEN.replace("17:", "18:"), login("MainName"), "x".repeat(5_000), ...search(1009), ""].join("\r\n"));
  await until(() => messages.at(-1)!.mmr === 1009);
});

test("reads everything once at the start, then only says what changes", async (t) => {
  const { messages, until, add } = await run(t, [OPEN, login("MainName"), ...search(1000), ...match(), ...search(1009)]);
  await until(() => messages.length > 0);
  assert.deepEqual(messages.map(({ mmr }) => mmr), [1009]);
  await add(join_(11), FINISHED);
  await add(...search(1018));
  await until(() => messages.length > 1);
  assert.deepEqual([messages[1]!.mmr, messages[1]!.pending], [1018, false], "a quick search shows no clock");
  await add(join_(11), FINISHED);
  await until(() => messages.at(-1)!.pending);
  assert.equal(messages.at(-1)!.stale, false, "waiting for the next search is not a problem");
});

test("says that the values are old when the MMR is gone from the log", async (t) => {
  const { events, messages, until, add } = await run(t, [OPEN, login("MainName"), ...search(null)]);
  await until(() => events.at(-1) === "unknown-log");
  await add(...search(1000));
  await until(() => messages.at(-1)?.mmr === 1000);
  await add(...search(null));
  await until(() => messages.at(-1)!.stale);
});
