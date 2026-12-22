# The `rl-mmr` protocol, version 1.0

A provider sends one kind of message: a complete snapshot of what the Infobar must display. There are no partial updates and no commands, so each message replaces the previous one entirely.

```json
{
  "protocol": "rl-mmr",
  "version": "1.0",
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

## Fields

| Field | Type | Required | Rule |
|---|---|---|---|
| `protocol` | string | yes | Always `rl-mmr` |
| `version` | string | yes | `major.minor`, currently `1.0` |
| `account` | string | yes | 1 to 8 characters, displayed as is, no space at either end |
| `playlist` | string | yes | Same rule as `account` |
| `mmr` | integer or `null` | yes | 0 to 9999. Send `null` when unknown, never 0 |
| `rank` | object or `null` | no | See below |
| `rank.id` | string | with `rank` | One of the 23 standard ids |
| `rank.division` | integer or `null` | no | 1 to 4. Ignored for `unranked` and `supersonic_legend` |
| `updatedAt` | string or `null` | no | When the values were read, in UTC (ending in `Z`) |
| `stale` | boolean | no | `true` when you know the values are outdated |
| `session.delta` | integer or `null` | no | Current MMR minus the MMR at the start of the session |
| `session.lastDelta` | integer or `null` | no | Latest MMR change |
| `session.wins`, `session.losses` | integer or `null` | no | 0 to 9999 |
| `session.history` | list of integers or `null` | no | Oldest to newest, 200 values at most |

The whole `session` object is optional.

### Rank ids

`unranked`, `bronze_1` to `bronze_3`, then the same for `silver`, `gold`, `platinum`, `diamond`, `champion` and `grand_champion`, and finally `supersonic_legend`.

## What the plugin does with a message

- **Invalid message:** it is rejected as a whole. The last valid snapshot stays on screen and the settings panel names the faulty field.
- **Unknown field:** it is ignored, so a 1.0 plugin can read a 1.1 message.
- **Different major version:** it is refused, with an explicit message.
- **Missing or `null` value:** a dash for the MMR, nothing for the other elements.
- **New account or playlist:** nothing is kept from the previous snapshot, graph included.
- **Session start:** the starting MMR on screen is `mmr` minus `session.delta`. It is the only value the plugin works out itself.
- **Inconsistent history:** the last value of `session.history` must equal `mmr`. Otherwise the graph is hidden and the rest is displayed.
- **Old values:** an MMR that is two hours old is normal when nobody plays. The display is dimmed when the connection is lost or `stale` is `true`, never because of the age alone.

## Transport

| | WebSocket (preferred) | HTTP |
|---|---|---|
| Start | Send a snapshot as soon as the plugin connects | Answer `GET` with a snapshot |
| Updates | Send a snapshot at each change | Read every 5 s by default |
| Bandwidth | Nothing to send without a change | `ETag` and `304 Not Modified` are supported |
| Connection lost | Closed, or no answer to a ping within 10 s | 3 failures in a row |
| Retry | After 1 s, then increasing up to 30 s | Same |

A WebSocket message can be 64 KB at most. A token, if you use one, arrives in the `Authorization: Bearer` header.

See [`examples/provider.ts`](../examples/provider.ts) for a minimal provider.

If your provider listens on your computer, refuse WebSocket connections that carry an `Origin` header you do not know. Otherwise any website you visit could read your data. The plugin does not send this header.

## Check your messages

- [`protocol/v1/schema.json`](../protocol/v1/schema.json) works with any JSON Schema validator (draft 2020-12).
- [`protocol/v1/examples/`](../protocol/v1/examples/) contains messages that must be accepted and messages that must be refused. The plugin's own tests use the same files.
