# Rocket League for Stream Deck Neo

Shows your Rocket League MMR in the Infobar of the Elgato Stream Deck Neo: rank, division, current MMR, last match, session record and progress graph.

![Design preview of the Infobar, enlarged four times](docs/images/infobar-preview.png)

*Preview with made-up data and the fallback emblem. The font on the device will differ.*

## Status

Early development: **there is nothing to install yet.**

- [x] Data protocol: schema, examples and validation
- [x] Infobar display and rank emblems, not yet tried on a real Neo
- [x] WebSocket connection, with automatic recovery
- [x] Settings panel and HTTP connection
- [x] Button that sends a request to your own system, tried with Stream Deck Mobile
- [ ] Trial in the Stream Deck app, on a real Neo
- [ ] First installable release

## How it works

The plugin never fetches your MMR. It connects to a data provider that you run, and displays what the provider sends. Any program can be a provider, in any language, as long as it sends messages in the [`rl-mmr` format](docs/protocol.md).

## Configuration

Everything is set from the panel of the action in the Stream Deck app. See [Configuration](docs/configuration.md).

## Button

A second action, for the keys, sends an HTTP request to a program of yours and can show whether it is on or off. See [Request button](docs/button.md).

## Microphone

A third action mutes your microphone through a server of yours, and always shows its real state. See [Microphone](docs/microphone.md).

## SFX

A fourth action plays a random sound of a folder through OBS, on your stream and in your headphones. See [SFX](docs/sfx.md).

## Intro

When your provider starts, the keys can appear row by row, then the Infobar shows an image of yours. Off by default. See [Intro](docs/intro.md).

## Rank emblems

The plugin ships no Rocket League artwork. You choose a folder of your own, with one PNG, SVG or JPEG file per rank. See [Rank emblems](docs/emblems.md).

## Requirements

- A Stream Deck Neo for the Infobar. The button works on any Stream Deck with keys, Stream Deck Mobile included
- Stream Deck 7.6 or later, the first version that opens the Infobar to plugins

## Development

Requires Node.js 24 or later.

```sh
npm install
npm run check
```

`npm run check` runs the type checker, builds the plugin, runs the tests and validates the package with the Elgato tools. `npm run preview -- "path/to/emblems"` draws every state of the Infobar in `dist/preview.html`; the folder is optional.

To work in the Stream Deck app, build the plugin, run `npx streamdeck dev` and `npx streamdeck link com.pooley.rl-stream-deck-neo.sdPlugin` once, restart the app, then keep `npm run watch` running: it rebuilds and restarts the plugin when the code or the manifest changes. Without the developer mode turned on by the first command, the app ignores the restarts.

`npm run example` starts a [demo provider](examples/provider.ts) that simulates a session. It is also a starting point for your own.

| Folder | Content |
|---|---|
| `protocol/v1/` | JSON schema, valid and invalid examples |
| `src/protocol/` | Validation used by the plugin |
| `src/render/` | From a snapshot to the values of the Infobar layout |
| `src/emblems/` | Reading of the emblem folder |
| `com.pooley.rl-stream-deck-neo.sdPlugin/` | What gets installed |
| `src/sources/` | Connections to a provider |
| `src/keys/` | Images chosen for the keys |
| `src/button/` | Requests sent by the button |
| `src/microphone/` | Requests, drawing and transitions of the microphone key |
| `src/sfx/` | Choice of a sound and playback through OBS |
| `src/state/` | What to display, depending on the data and the connection |
| `src/actions/` | The only code tied to the Stream Deck SDK, with `src/plugin.ts` |
| `examples/` | Demo provider |
| `tools/` | Preview, images and leveling of the sounds |
| `test/` | Tests |
| `docs/` | Documentation |

---

This project is not affiliated with Psyonix, Epic Games or Elgato.
