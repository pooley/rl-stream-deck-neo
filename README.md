# Rocket League for Stream Deck Neo

Shows your Rocket League MMR in the Infobar of the Elgato Stream Deck Neo: rank, division, current MMR, last match, session record and progress graph.

![Design preview of the Infobar, enlarged four times](docs/images/infobar-preview.png)

*Design preview with made-up data and a placeholder emblem. The plugin will use the emblems of the folder you choose.*

## Status

Early development: **there is nothing to install yet.**

- [x] Data protocol: schema, examples and validation
- [ ] Infobar display and rank emblems
- [ ] WebSocket connection
- [ ] Settings panel and HTTP connection
- [ ] First installable release

Planned after that: a generic button that sends a command to your own system.

## How it works

The plugin never fetches your MMR. It connects to a data provider that you run, and displays what the provider sends. Any program can be a provider, in any language, as long as it sends messages in the [`rl-mmr` format](docs/protocol.md).

## Requirements

- A Stream Deck Neo
- Stream Deck 7.6 or later, the first version that opens the Infobar to plugins

## Development

Requires Node.js 24 or later.

```sh
npm install
npm run check
```

`npm run check` runs the type checker and the tests.

| Folder | Content |
|---|---|
| `protocol/v1/` | JSON schema, valid and invalid examples |
| `src/protocol/` | Validation used by the plugin |
| `test/` | Tests |
| `docs/` | Documentation |

---

This project is not affiliated with Psyonix, Epic Games or Elgato.
