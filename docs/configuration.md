# Configuration

Add the **MMR** action to the Infobar in the Stream Deck app, then select it to open its settings. They are shared by every copy of the action, and saved as you leave each field.

| Setting | Value |
|---|---|
| Provider address | `ws://` or `wss://` for a WebSocket provider, `http://` or `https://` for an HTTP one |
| Read every | HTTP only. 5 seconds by default, 2 at least |
| Token | Optional, sent to the provider in the `Authorization: Bearer` header |
| Emblem folder | Pick any emblem of the folder, or paste the path of the folder. See [Rank emblems](emblems.md) |

The panel shows the state of the connection, the reason why a message was refused, and the emblems found in the folder.

The token is stored in the global settings of the plugin, which are not part of the profiles you export. Prefer `wss://` or `https://` when the provider is not on your computer: otherwise the token travels in clear text.

To try the plugin without a provider of your own, run `npm run example` and use `ws://127.0.0.1:8765`.

The panel and the Infobar messages are in English or French, following the language of the Stream Deck app.
