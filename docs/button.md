# Request button

*Optional: the Infobar does not need it. It needs a program of yours with an HTTP address.*

The **Request Button** action sends an HTTP request to your own system when you press the key: a stream bot, a home server, any program with an HTTP address. It works on every Stream Deck with keys, Stream Deck Mobile included.

| Setting | Value |
|---|---|
| Address | `http://` or `https://` |
| Method | `POST` by default |
| JSON to send | Optional, not used with `GET` |
| State address | Optional. Read every 3 seconds with `GET` to know whether the key is on or off |
| Field to read | Path of the value in the answer, such as `enabled` or `bot.enabled`. Leave it empty when the whole answer is the value |
| Images when on and off | Optional. See [Look](#look) |
| Progress field | Optional. Path of the progress in the same answer, such as `timer` |

When the request succeeds, the key takes the color of its state. A key without a state address lights up for one second instead, with its on image. When the request fails, it shows the reason in red for 4 seconds, with an outline that shrinks, then its real state again. A failure is no answer within 30 seconds, an HTTP error, or an answer that contains `"ok": false`. Keep the panel open while you press the key to read the reason.

`true`, `1` and `"on"` mean on. Anything else means off, and so does a server that does not answer. Without a state address, the key goes back to its off image after each press.

Keys that share a state address share its readings: eight keys on one address send one request every 3 seconds, and pressing one updates them all.

## Progress

When something lasts a known time, the key can show the seconds left and a bar, or your own image whose background shrinks.

![The seconds and the bar, then an icon whose background shrinks](images/progress.png)

The progress field must lead to the start and the end, in milliseconds since 1970 (`Date.now()` in JavaScript):

```json
{ "enabled": true, "timer": { "startedAt": 1767225600000, "endsAt": 1767225660000 } }
```

The bar shows only while the key is on. Send `null` when there is nothing to count. At the end, the key reads its state again instead of guessing it.

The Stream Deck app gives priority to an icon you chose yourself, so the bar does not appear on a key with a custom "on" icon. The title stays visible in both cases.

To keep your own image, set it in **Image when on** instead. The seconds are not shown, and the progress depends on the file:

- An SVG icon on a plain background: the color of the background shrinks to the left, and leaves a light icon on black. The background must be the first shape, a `<rect>` as large as the `viewBox`. The other shapes take their colors, such as `#0B0B0F`, from `fill` and `stroke`, and are only moved or resized.
- Any other image: a dark bar fills up at the very bottom, so choose a light image.

## Long press

One key can hold two actions. Open **Long press** in the panel:

| Setting | Value |
|---|---|
| Address | Optional. The address of the key when empty |
| JSON to send | Optional, not used with `GET` |
| Field of the second state | Optional. Path of a second value in the answer of the state address |
| Image of the second state | Shown while this second value is on |

Fill in the address or the JSON to turn it on. The second request leaves after half a second, while your finger is still on the key. The short press then has to wait for you to release the key. Keys without a long press still answer at once.

If both states are on, the key shows the first one.

## Look

The label is the title of the key, in the Stream Deck app. It can differ between off and on.

There are two ways to change the images, separately for off and on:

- In the panel, with the path of an SVG, PNG or JPEG file, 1 MB at most. An SVG needs a `viewBox`. The file is read when the key appears, and stays where it is: an exported profile only holds its path. If it cannot be read, the key uses its usual look. For the off state, the path of a folder plays its images in a loop, 10 per second and 100 at most, sorted by the numbers in their names.
- In the Stream Deck app, by choosing an icon for the key. It is stored in the profile and hides the image of the panel. Such a key does not take part in the [intro](intro.md).

Animated GIF and WebP files only work this second way: choose them in the Stream Deck app, not in the panel of the plugin.

## Say why

When your server refuses, its answer can tell the key what to show:

```json
{ "ok": false, "icon": "not-live", "message": "NOT LIVE" }
```

- `icon`: `obs-closed`, `no-source`, `server-off`, `not-live`, `password`, `no-sound` or `error`. Each one has its own text, in English or in French.
- `message`: replaces this text, 12 characters at most.

One of them is enough. Without them, the key shows REFUSED.

An icon chosen in the Stream Deck app hides the reason, and a title is written over it. Set your images in the panel to see it, or keep the panel open.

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

Two scenes on one key, with a server that answers `{ "scenes": { "empty": true, "intro": false } }` on `/scene`. The key always tells which one is on air:

| Setting | Short press | Long press |
|---|---|---|
| Address | `http://127.0.0.1:3000/scene` | Empty |
| JSON to send | `{ "scene": "empty" }` | `{ "scene": "intro" }` |
| State address | `http://127.0.0.1:3000/scene` | The same |
| Field to read | `scenes.empty` | `scenes.intro` |

## Try it

Run `node examples/switch.ts`, use `http://127.0.0.1:8766` for both addresses and `enabled` for the field. The key switches on and off at each press.

## Keep secrets out

These settings are saved with the key, so they are part of the profiles you export. Do not put a password or a token in an address or in the JSON.
