# Rocket League for Stream Deck Neo

Shows your Rocket League MMR in the Infobar of the Elgato Stream Deck Neo: rank, division, current MMR, last match, session record and progress graph. Its keys control your own programs, your microphone and your sound effects.

![Design preview of the Infobar, enlarged four times](docs/images/infobar-preview.png)

*Preview with made-up data and the fallback emblem. The font on the device will differ.*

## Status

Version 0.1, used on a real Neo with Stream Deck 8.0 on Windows. It has not been tried on macOS.

## How it works

The plugin never fetches your MMR. It connects to a data provider that you run, and displays what the provider sends. Any program can be a provider, in any language, as long as it sends messages in the [`rl-mmr` format](docs/protocol.md). The [demo provider](examples/provider.ts) is a short example to copy.

## Requirements

- A Stream Deck Neo for the Infobar. The button works on any Stream Deck with keys, Stream Deck Mobile included
- Stream Deck 7.6 or later, the first version that opens the Infobar to plugins

## Install

There is no download yet: build the plugin from its source, with Node.js 24 or later.

```sh
npm install
npm run pack
```

Then open `dist/com.pooley.rl-stream-deck-neo.streamDeckPlugin`: the Stream Deck app installs it.

To try it without a provider of your own:

1. Run `npm run example`, which simulates a session with a few alerts.
2. In the Stream Deck app, drag the **MMR** action to the Infobar.
3. In its settings, enter `ws://127.0.0.1:8765` as the provider address.

## Configuration

Everything about the Infobar is set from the panel of the action in the Stream Deck app. See [Configuration](docs/configuration.md).

## Infobar alerts and activities

A provider can also announce stream alerts, and something that lasts a known time, such as a voice effect. They take the place of the MMR, then it comes back. See [the protocol](docs/protocol.md#activity).

![An activity, a raid, a tip and gifted subs](docs/images/infobar-events.png)

## Keys

![The keys as drawn by the plugin](docs/images/keys.png)

You can replace every image with your own.

### Request Button

Sends an HTTP request to a program of yours, and can show whether it is on or off and the time left. See [Request button](docs/button.md).

### Microphone

Mutes your microphone through a server of yours, and always shows its real state. See [Microphone](docs/microphone.md).

### SFX

Plays a random sound of a folder through OBS, on your stream and in your headphones. See [SFX](docs/sfx.md).

## Intro

When your provider starts, the keys can appear row by row, then the Infobar shows an image of yours. Off by default. See [Intro](docs/intro.md).

## Rank emblems

The plugin ships no Rocket League artwork. You choose a folder of your own, with one PNG, SVG or JPEG file per rank. See [Rank emblems](docs/emblems.md).

## Development

`npm run check` runs the type checker, builds the plugin, runs the tests and validates the package with the Elgato tools. `npm run preview -- "path/to/emblems"` draws every state of the Infobar in `dist/preview.html`; the folder is optional.

To work in the Stream Deck app, build the plugin, run `npx streamdeck dev` and `npx streamdeck link com.pooley.rl-stream-deck-neo.sdPlugin` once, restart the app, then keep `npm run watch` running: it rebuilds and restarts the plugin when the code or the manifest changes. Without the developer mode turned on by the first command, the app ignores the restarts.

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
| `src/intro/` | Fade of the keys and images of the intro |
| `examples/` | Demo provider, and a switch for the Request Button |
| `tools/` | Preview, images and leveling of the sounds |
| `test/` | Tests |
| `docs/` | Documentation |

## License

[MIT](LICENSE). The microphone icon is adapted from [Tabler Icons](https://tabler.io/icons) (MIT), and the names on that key are drawn with Montserrat (SIL Open Font License).

---

This project is not affiliated with Psyonix, Epic Games or Elgato.
