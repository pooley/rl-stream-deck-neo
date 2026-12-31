# Configuration

Add the **MMR** action to the Infobar in the Stream Deck app, then select it to open its settings. They are shared by every copy of the action, and saved as you leave each field.

| Setting | Value |
|---|---|
| Provider address | `ws://` or `wss://` for a WebSocket provider, `http://` or `https://` for an HTTP one |
| Read every | HTTP only. 5 seconds by default, 2 at least |
| Token | Optional, sent to the provider in the `Authorization: Bearer` header |
| Emblem folder | Pick any emblem of the folder, or paste the path of the folder. See [Rank emblems](emblems.md) |
| Display | Spread out on two pages by default, or condensed on one. See below |
| Streamer name, points name | Optional, 20 characters at most. See [Names](#names) |
| Intro | Off by default. Makes the keys appear row by row when the provider starts, then an image of your own in the Infobar. See [Intro](intro.md) |

The panel shows the state of the connection, the reason why a message was refused, and the emblems found in the folder.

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

**See the demo** animates the Infobar with an invented session: a match every 40 seconds with the session after it, a stream alert, then a voice effect. It needs no provider, no OBS and no key. The account is named `DEMO`.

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

## Secrets

The token is stored in the global settings of the plugin, which are not part of the profiles you export. Prefer `wss://` or `https://` when the provider is not on your computer: otherwise the token travels in clear text.

## For developers

To try a real connection without a provider of your own, run `npm run example` and use `ws://127.0.0.1:8765`, or `http://127.0.0.1:8765` to try the HTTP connection.

The panel and the Infobar messages are in English or French, following the language of the Stream Deck app.
