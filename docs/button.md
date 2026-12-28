# Request button

The **Request Button** action sends an HTTP request to your own system when you press the key: a stream bot, a home server, any program with an HTTP address. It works on every Stream Deck with keys, Stream Deck Mobile included.

| Setting | Value |
|---|---|
| Address | `http://` or `https://` |
| Method | `POST` by default |
| JSON to send | Optional, not used with `GET` |
| State address | Optional. Read every 3 seconds with `GET` to know whether the key is on or off |
| Field to read | Path of the value in the answer, such as `enabled` or `bot.enabled`. Leave it empty when the whole answer is the value |
| Progress field | Optional. Path of the progress in the same answer, such as `timer` |

The key shows a check mark when the request succeeds and a warning sign when it fails. A failure is no answer within 10 seconds, an HTTP error, or an answer that contains `"ok": false`. Keep the panel open while you press the key to read the reason.

`true`, `1` and `"on"` mean on. Anything else means off, and so does a server that does not answer. Without a state address, the key always keeps its first look.

Keys that share a state address share its readings: eight keys on one address send one request every 3 seconds, and pressing one updates them all.

## Progress bar

When something lasts a known time, the key can show the seconds left and a bar. The progress field must lead to the start and the end, in milliseconds since 1970 (`Date.now()` in JavaScript):

```json
{ "enabled": true, "timer": { "startedAt": 1767225600000, "endsAt": 1767225660000 } }
```

The bar shows only while the key is on. Send `null` when there is nothing to count. At the end, the key reads its state again instead of guessing it.

The Stream Deck app gives priority to an icon you chose yourself, so the bar does not appear on a key with a custom "on" icon. The title stays visible in both cases.

## Look

You can change the icon and the title of the key in the Stream Deck app, separately for off and on.

## Examples

A switch for a chat bot, with a server that answers `{ "enabled": true }` on `/bot`:

| Setting | Value |
|---|---|
| Address | `http://127.0.0.1:3000/bot/toggle` |
| State address | `http://127.0.0.1:3000/bot` |
| Field to read | `enabled` |

A key that changes the mood of an overlay:

| Setting | Value |
|---|---|
| Address | `http://127.0.0.1:3000/mood` |
| JSON to send | `{ "mood": "calm" }` |

## Try it

Run `node examples/switch.ts`, use `http://127.0.0.1:8766` for both addresses and `enabled` for the field. The key switches on and off at each press.

## Keep secrets out

These settings are saved with the key, so they are part of the profiles you export. Do not put a password or a token in an address or in the JSON.
