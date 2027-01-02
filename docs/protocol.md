# The `rl-mmr` protocol, version 1.3

A provider sends one kind of message: a complete snapshot of what the Infobar must display. There are no partial updates and no commands, so each message replaces the previous one entirely.

```json
{
  "protocol": "rl-mmr",
  "version": "1.3",
  "updatedAt": "2026-01-31T18:30:00Z",
  "stale": false,
  "account": "MAIN",
  "playlist": "2s",
  "rank": { "id": "diamond_2", "division": 3 },
  "mmr": 1131,
  "session": {
    "delta": 7,
    "lastDelta": 4,
    "wins": 8,
    "losses": 7,
    "history": [1124, 1130, 1127, 1131]
  }
}
```

In automatic mode, only `protocol`, `version`, `activity` and `alerts` are read, and the rest can be left out: see [Stream alerts](alerts.md).

## Fields

| Field | Type | Required | Rule |
|---|---|---|---|
| `protocol` | string | yes | Always `rl-mmr` |
| `version` | string | yes | `major.minor`, currently `1.3` |
| `account` | string | yes | 1 to 8 characters, displayed as is, no space at either end |
| `playlist` | string | yes | Same rule as `account` |
| `mmr` | integer or `null` | yes | 0 to 9999. Send `null` when unknown, never 0 |
| `rank` | object or `null` | no | See below |
| `rank.id` | string | with `rank` | One of the 23 standard ids |
| `rank.division` | integer or `null` | no | 1 to 4. Ignored for `unranked` and `supersonic_legend` |
| `rank.estimated` | boolean | no | Since 1.3. `true` when you work the rank out from the MMR: a `~` is shown before it |
| `updatedAt` | string or `null` | no | When the values were read, in UTC (ending in `Z`) |
| `stale` | boolean | no | `true` when you know the values are outdated |
| `pending` | boolean | no | Since 1.3. `true` when a match has ended and you do not know its result yet: an orange clock is shown, nothing is dimmed |
| `session.delta` | integer or `null` | no | Current MMR minus the MMR at the start of the session |
| `session.lastDelta` | integer or `null` | no | Latest MMR change |
| `session.wins`, `session.losses` | integer or `null` | no | 0 to 9999 |
| `session.history` | list of integers or `null` | no | Oldest to newest, 200 values at most |
| `activity` | object or `null` | no | Since 1.1. See below |
| `alerts` | list or `null` | no | Since 1.2. Recent stream alerts, 20 at most. See below |

The whole `session` object is optional.

### Activity

Something temporary, such as a voice effect that lasts a minute. While it lasts, the Infobar shows it in place of the MMR, with a countdown and a background that empties.

```json
"activity": {
  "title": "Points / Voice effect",
  "label": "VIEWER_34",
  "detail": "STREAMER → Robot voice",
  "color": "#fd33ca",
  "startedAt": "2026-01-31T18:30:00Z",
  "endsAt": "2026-01-31T18:31:00Z"
}
```

| Field | Required | Rule |
|---|---|---|
| `label` | yes | Main line, 1 to 40 characters. The end of a text that is too wide fades out |
| `title`, `detail` | no | Small lines above and under the label, same rule |
| `color` | no | `#RRGGBB`, for the label, the icon and the background, which is darkened. The color of the rank by default. Choose a light color, since the label is drawn over it |
| `startedAt`, `endsAt` | yes | In UTC. The end must be after the start |

A title written `Points / Voice effect` and a detail written `STREAMER → Robot voice` let the streamer put their own names in the settings: see [Names](configuration.md#names).

Send the same object in every message while it lasts. The plugin counts down by itself and goes back to the MMR at the end. To stop earlier, send a message without `activity`, or with `null`.

### Alerts

Stream alerts, shown one at a time over the MMR or the activity.

```json
"alerts": [
  { "id": "1769884200000-1", "type": "raid", "user": "Viewer_34", "amount": 42, "seconds": 18 },
  { "id": "1769884201000-2", "type": "tip", "user": "Viewer_56", "amount": 12.5, "currency": "€", "seconds": 8 }
]
```

| Field | Required | Rule |
|---|---|---|
| `id` | yes | Unique, 1 to 64 characters |
| `type` | yes | `follow`, `sub`, `gift`, `tip`, `cheer` or `raid`. Another type is ignored |
| `user` | yes | 1 to 40 characters |
| `amount` | no | Months for a `sub`, subs for a `gift`, money for a `tip`, bits for a `cheer`, viewers for a `raid` |
| `currency` | no | Symbol of a `tip`, 1 to 3 characters |
| `recipient` | no | Who received a single gifted sub |
| `seconds` | yes | Time on screen, 3 to 60 |

Keep an alert in your messages for about 30 seconds, so that a plugin that reads over HTTP does not miss it. The plugin shows each `id` once, for its full duration, even if you have stopped sending it. Those that wait are shown raids first, then in the order of the list. To turn a type off, do not send it.

### Rank ids

`unranked`, `bronze_1` to `bronze_3`, then the same for `silver`, `gold`, `platinum`, `diamond`, `champion` and `grand_champion`, and finally `supersonic_legend`.

## What the plugin does with a message

- **Invalid message:** it is rejected as a whole. The last valid snapshot stays on screen and the settings panel names the faulty field.
- **Unknown field:** it is ignored, so an older plugin can read a newer message.
- **Different major version:** it is refused, with an explicit message.
- **Missing or `null` value:** a dash for the MMR, nothing for the other elements.
- **New account or playlist:** nothing is kept from the previous snapshot, graph included.
- **Session start:** the starting MMR on screen is `mmr` minus `session.delta`. It is the only value the plugin works out itself.
- **Inconsistent history:** the last value of `session.history` must equal `mmr`. Otherwise the graph is hidden and the rest is displayed.
- **Old values:** an MMR that is two hours old is normal when nobody plays. The display is dimmed when the connection is lost for three seconds (`OFFLINE` notch) or `stale` is `true` (`OUTDATED` notch), never because of the age alone.

## Transport

| | WebSocket (preferred) | HTTP |
|---|---|---|
| Start | Send a snapshot as soon as the plugin connects | Answer `GET` with a snapshot |
| Updates | Send a snapshot at each change | Read every 5 s by default |
| Bandwidth | Nothing to send without a change | `ETag` and `304 Not Modified` are supported |
| Connection lost | Closed, or no answer to a ping within 10 s | 3 failures in a row |
| Retry | After 1 s, then increasing up to 30 s | Same |

A WebSocket message can be 64 KB at most. A token, if you use one, arrives in the `Authorization: Bearer` header.

See [`examples/provider.ts`](../examples/provider.ts) for a minimal provider, over WebSocket and HTTP.

If your provider listens on your computer, refuse WebSocket connections that carry an `Origin` header you do not know. Otherwise any website you visit could read your data. The plugin does not send this header.

## Check your messages

- [`protocol/v1/schema.json`](../protocol/v1/schema.json) works with any JSON Schema validator (draft 2020-12).
- [`protocol/v1/examples/`](../protocol/v1/examples/) contains messages that must be accepted and messages that must be refused. The plugin's own tests use the same files.
