# Stream alerts

Follows, subs, gifted subs, tips, bits and raids can show in the Infobar, in place of the MMR for a few seconds. The plugin has everything to show them: you only have to plug your program or your WebSocket server into it. They work in both [modes](configuration.md#two-modes), automatic or provider.

**They do not come by themselves.** The plugin does not connect to Twitch, YouTube or any alert service, and asks for no account. It listens to one program, which you choose, and shows what this program sends. Without a program, there is no alert, and everything else works.

```text
Twitch, tips…  →  your bot or your program  →  the plugin  →  the Infobar
```

## Three ways to get them

| | What you need | For whom |
|---|---|---|
| **Your stream bot, with the small example program** | A bot that can call a web address when something happens, and Node.js | No code to write |
| **Your own program** | Any language: it sends [a JSON message](protocol.md#alerts) over WebSocket or HTTP | Those who code |
| **Your MMR provider** | Nothing more, if it already sends alerts | Those in provider mode |

To see what they look like first, click **See the demo** in the settings.

## With your stream bot

1. Install [Node.js](https://nodejs.org) 24 or later, [download this project](https://github.com/pooley/rl-stream-deck-neo/archive/refs/heads/main.zip), and run `npm install` then `npm run alerts` in its folder. Leave the window open while you stream.
2. In the settings of the **MMR** action, enter `ws://127.0.0.1:8766` under **Address of your program**, then **Test the connection**.
3. Open `http://127.0.0.1:8766/alert?type=follow&user=Viewer_34` in your browser: the alert shows in the Infobar.
4. In your bot, call the same address at each event, with the name of the viewer as your bot writes it. Streamer.bot has a [Fetch URL](https://docs.streamer.bot/api/sub-actions/core/network/fetch-url) sub-action for this. Other bots have a similar action, often called "web request". These bots have not been tried with this example yet.

| In the address | Value |
|---|---|
| `type` | `follow`, `sub`, `gift`, `tip`, `cheer` or `raid` |
| `user` | The name to show |
| `amount` | Optional. Months for a `sub`, subs for a `gift`, money for a `tip`, bits for a `cheer`, viewers for a `raid` |
| `currency` | Optional, for a `tip`. `€` or `$` |
| `recipient` | Optional, for a `gift` |

The example only answers programs of your own computer, and refuses web pages.

## With your own program

In automatic mode, the plugin takes only the alerts and the [activity](protocol.md#activity) from your program. The MMR still comes from the log of the game, so this is enough:

```json
{
  "protocol": "rl-mmr",
  "version": "1.3",
  "alerts": [{ "id": "1769884200000-1", "type": "raid", "user": "Viewer_34", "amount": 42, "seconds": 12 }]
}
```

In provider mode, the same program gives the MMR too: its message must be [complete](protocol.md#fields).

## Nothing shows?

| In the settings | What to do |
|---|---|
| Nothing answers at this address | Start your program. The port must be the same on both sides |
| Last message refused | The field to fix is named. See [the protocol](protocol.md#alerts) |
| Connected, but no alert | The plugin is ready: your bot or your program has not sent anything. Try the address of step 3 |
