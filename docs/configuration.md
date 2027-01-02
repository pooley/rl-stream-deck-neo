# Configuration

Add the **MMR** action to the Infobar in the Stream Deck app, then select it to open its settings. They are shared by every copy of the action, and saved as you leave each field.

| Setting | Value |
|---|---|
| Where your MMR comes from | Automatic by default, or a provider. See [Two modes](#two-modes) |
| Names of your accounts | Automatic only. `GameName = MAIN, OtherName = ALT`, 8 characters at most for what is shown |
| Log of the game | Automatic only. `Launch.log`, when it is not found by itself |
| Address of your program | Your provider, or in automatic mode the program that sends your [alerts](alerts.md), optional. `ws://` or `wss://` for WebSocket, `http://` or `https://` for HTTP |
| Read every | HTTP only. 5 seconds by default, 2 at least |
| Token | Optional, sent to the provider in the `Authorization: Bearer` header |
| Emblem folder | Empty for the emblems of the plugin. For yours, pick any emblem of the folder, or paste the path of the folder. See [Rank emblems](emblems.md) |
| Display | Spread out on two pages by default, or condensed on one. See below |
| Streamer name, points name | Optional, 20 characters at most. See [Names](#names) |
| Intro | Off by default. Makes the keys appear row by row when the provider starts, then an image of your own in the Infobar. See [Intro](intro.md) |

The panel shows the state of the connection, the reason why a message was refused, and the emblems found in the folder.

## Two modes

The plugin is a display that plugs into a program of yours, the provider, which sends everything to the deck. The automatic mode is for the MMR without any program.

| | Automatic (default) | Provider |
|---|---|---|
| To install | ✅ Nothing | ⚠️ A program of yours, in any language |
| MMR | ✅ Your real one, read in the log of the game | ✅ Whatever your program sends |
| Gain, wins, losses and graph | ✅ Worked out from your successive MMRs | ✅ If your program sends them |
| After a match | ⚠️ Updated shortly after your next search starts | ✅ As soon as your program knows |
| In a group you lead | 🧪 Same as alone, to be confirmed in the game | ✅ |
| In a group a friend leads | ❌ Not updated until your own next search | ✅ If your program knows |
| Searching several playlists at once | ❌ Not updated | ✅ If your program knows |
| Rank and division | ⚠️ Estimated, with a `~`, in 1v1, 2v2 and 3v3 only | ✅ Exact if your program knows them |
| Game on a console or another PC | ❌ | ✅ If your program allows it |

Stream alerts are built in, in both modes: plug in a program that sends them. See [Stream alerts](alerts.md).

An installation that already had a provider address stays in provider mode.

### How the automatic mode works

At each search, Rocket League writes your MMR in `Documents\My Games\Rocket League\TAGame\Logs\Launch.log`. The plugin finds your Documents folder by itself, even on another drive, and reads this file every second. It never changes it, changes nothing in the game, and sends nothing. The file also holds secrets of your login: the plugin does not keep, show or log its lines.

- **The result of a match shows at your next search.** From 15 seconds after a match, an orange clock on the corner of the MMR says that the MMR shown is still the one before it.
- **The last match of your session** needs a search too. Start one in the same playlist, then cancel it before a match is found: the game writes your MMR when the search starts.
- **The game does not write its log at once.** It saves it in blocks: usually a few seconds after the search starts, but more than a minute has been seen when a search is canceled and you stay in the menus. The plugin cannot make this faster.
- **After a match left before its end**, the game can write the old MMR again. The clock stays until the value changes.
- **Wins and losses** are worked out from the change of MMR. The record is hidden when more than four matches were played between two values.
- **Rank and division** come from [community thresholds](../src/sources/game-log/thresholds.ts) for 1v1, 2v2 and 3v3. They move with each season, and can be wrong close to a limit or during your placement matches. The other ranked modes show the MMR without a rank.
- **In a group**, only the game of the leader writes the MMR. If you are not the leader, yours shows the next time you search yourself. A value too far from your last one is ignored.
- **Search one playlist at a time:** the game writes a single MMR, without saying which playlist it belongs to.
- **A session** ends after three hours without a search.

| Infobar message | What to do |
|---|---|
| Game log not found | Start Rocket League once, or pick `Launch.log` in the settings |
| Search a ranked match | Your MMR shows at your next ranked search, after a few seconds, sometimes more than a minute |
| Game log not readable | The game does not write the MMR any more. Look for a new version of the plugin |

## Display

**Spread out:** the MMR has the Infobar to itself. Four seconds after each match, time to read the new MMR, the session comes in: its graph, its gain and its record, for 10 seconds unless you choose another time. An alert or an activity comes first: the session waits for its end.

![From the MMR to the session, and back](images/infobar.gif)

The dashed line is the MMR at the start of the session. The number in brackets is the current streak, from two matches on: `W 6 (2) / L 3` is two wins in a row. The streak is hidden when the history does not match the record, after a missing MMR for example.

**Condensed:** everything on one page, in small: rank, MMR, last match, record, starting MMR, gain and graph.

![Three sessions in the condensed display](images/infobar-condensed.png)

The graph needs `session.history`, see [the protocol](protocol.md).

## Names

Your streamer name and the name of your channel points can appear in the voice effects of the Infobar, demo included:

| | Without names | With `Alex` and `Coins` |
|---|---|---|
| Top line | `Points / Voice effect` | `Coins / Voice effect` |
| Bottom line | `STREAMER → Robot voice` | `Alex → Robot voice` |

A name you fill in replaces what your provider sends before ` / ` in `activity.title` and before ` → ` in `activity.detail`. The rest stays as sent, and so does a text without these signs. Leave the fields empty if your provider already sends the right names, or if its effects can target someone else than you.

## Demo

**See the demo** animates the Infobar with an invented session: a match every 40 seconds with the session after it, a stream alert, then a voice effect. It needs neither the game nor a provider. The account is named `DEMO`.

The demo is never saved. It ends when you stop it, change the address or restart the Stream Deck app, so an invented MMR cannot come back by itself during a stream.

## Test the connection

**Test the connection** connects once, apart from the connection in use, and waits 5 seconds at most for a message.

| Result | What to check |
|---|---|
| Nothing answers at this address | The provider is not running, or listens on another port |
| The provider answered with an error | The end of the address, or the token. The HTTP code is shown |
| Nothing received in 5 seconds | A WebSocket provider must send a message as soon as the plugin connects |
| Its message cannot be used | The field to fix is shown. See [the protocol](protocol.md) |

Before the first message, the Infobar also says whether the provider cannot be found or answers with an error. Later, a cut of more than three seconds keeps the last MMR on screen, dimmed, under an `OFFLINE` notch. `OUTDATED` instead means that the provider answers, but says that its values are old.

![The dimmed display with the OFFLINE notch, then with the OUTDATED notch](images/infobar-old.png)

## Secrets

The token is stored in the global settings of the plugin, which are not part of the profiles you export. Prefer `wss://` or `https://` when the provider is not on your computer: otherwise the token travels in clear text.

## For developers

To try a real connection without a provider of your own, run `npm run example` and use `ws://127.0.0.1:8765`, or `http://127.0.0.1:8765` to try the HTTP connection.

The panel and the Infobar messages are in English or French, following the language of the Stream Deck app.
