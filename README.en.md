<p align="center">
  <img src="com.pooley.rl-stream-deck-neo.sdPlugin/imgs/plugin@2x.png" width="112" height="112" alt="Plugin logo">
</p>

<h1 align="center">RL for Stream Deck Neo</h1>

<p align="center">
  <strong>Your Rocket League MMR in the Infobar of the Stream Deck Neo</strong>
</p>

<p align="center">
  <a href="README.md">Français</a> • <strong>English</strong>
</p>

<p align="center">
  Rank, division, MMR and the graph of your session, at a glance while you play. And keys to control your own programs,
  your microphone and your sounds.
</p>

<p align="center">
  <a href="https://github.com/pooley/rl-stream-deck-neo/releases/latest"><img src="https://img.shields.io/github/v/release/pooley/rl-stream-deck-neo?label=version&labelColor=1C1C22&color=2FD07A" alt="Latest version"></a>
  <a href="https://github.com/pooley/rl-stream-deck-neo/releases"><img src="https://img.shields.io/github/downloads/pooley/rl-stream-deck-neo/total?label=downloads&labelColor=1C1C22&color=2FD07A" alt="Downloads"></a>
  <a href="#requirements"><img src="https://img.shields.io/badge/Windows-tested-2FD07A?labelColor=1C1C22" alt="Windows: tested"></a>
  <a href="#requirements"><img src="https://img.shields.io/badge/macOS-not%20tested-FFB224?labelColor=1C1C22" alt="macOS: not tested yet"></a>
  <a href="#requirements"><img src="https://img.shields.io/badge/Stream%20Deck-7.6%2B-2FD07A?labelColor=1C1C22" alt="Stream Deck 7.6 or later"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2FD07A?labelColor=1C1C22" alt="MIT license"></a>
  <a href="https://streamelements.com/pooley45/tip"><img src="https://img.shields.io/badge/%E2%99%A5-support%20the%20project-2FD07A?labelColor=1C1C22" alt="Support the project"></a>
</p>

<p align="center">
  <a href="../../releases/latest"><strong>Download</strong></a> •
  <a href="#install">Install</a> •
  <a href="#the-infobar">The Infobar</a> •
  <a href="#the-keys">The keys</a> •
  <a href="#connect-your-data">Connect your data</a> •
  <a href="../../issues/new">Report a bug</a>
</p>

<p align="center">
  <img src="docs/images/infobar-preview.png" width="720" alt="Preview of the Infobar in three sessions, enlarged four times">
</p>

- **Your whole ranking at a glance**: rank, division, MMR, last match, wins, losses and the graph of the session.
- **Stream alerts** and timed effects, which take the place of the MMR for as long as they last.
- **Three kinds of keys**: a request to your program, a microphone mute, a random sound.
- **Your images everywhere**: rank emblems, keys and startup intro.

*Previews drawn with made-up data and the fallback emblem. The font on the device is slightly different.*

> [!IMPORTANT]
> The plugin displays your MMR, it does not fetch it. It needs a provider: a program of yours that sends the data, in any
> language. A demo is included, to try it right away.

## Requirements

- A Stream Deck Neo for the Infobar. The keys also work on the other models and on Stream Deck Mobile.
- The Stream Deck app, 7.6 or later.
- Windows 10 or later. The plugin is used on a real Neo with Stream Deck 8.0 on Windows; it is meant for macOS 13 too, but
  has not been tried there yet.

## Install

1. Download `com.pooley.rl-stream-deck-neo.streamDeckPlugin` from the [Releases](../../releases/latest) page.
2. Open it: the Stream Deck app installs the plugin.
3. Drag the **MMR** action to the Infobar, then enter the address of your provider in its settings.

The panel is in English or French, following the language of the app. All the settings:
**[docs/configuration.md](docs/configuration.md)**.

### Try it without a provider

With Node.js 24 or later, in the folder of the repository:

```sh
npm install
npm run example
```

Then enter `ws://127.0.0.1:8765` as the address. The demo simulates a session, with a few alerts and a voice effect.

## The Infobar

The MMR is always on screen. Your provider can also announce stream alerts (follow, sub, gifted sub, tip, bits, raid) and a
timed activity, such as a voice effect. They take the place of the MMR, which comes back by itself.

<p align="center">
  <img src="docs/images/infobar-events.png" width="720" alt="A voice effect, a raid, a tip and gifted subs in the Infobar">
</p>

When the connection is lost, the display is dimmed instead of passing an old MMR off as current.

**Rank emblems.** The plugin ships no Rocket League artwork. You choose a folder of your own, with one file per rank;
without it, a simple emblem is drawn. File names: **[docs/emblems.md](docs/emblems.md)**.

**Intro.** When the provider starts, the keys can appear row by row, then your image shows in the Infobar. Off by default:
**[docs/intro.md](docs/intro.md)**.

## The keys

![The keys as drawn by the plugin](docs/images/keys.png)

| Key | What it does |
|---|---|
| [Request Button](docs/button.md) | sends an HTTP request to your program; can show whether it is on and the time left |
| [Microphone](docs/microphone.md) | mutes your microphone through your own server, and always shows its real state |
| [SFX](docs/sfx.md) | plays a random sound of a folder with OBS, on your stream and in your headphones |

Every image can be replaced with your own. The plugin ships no sound.

## Connect your data

A provider sends a JSON message, over WebSocket or HTTP:

```json
{
  "protocol": "rl-mmr",
  "version": "1.2",
  "account": "MAIN",
  "playlist": "2s",
  "rank": { "id": "diamond_2", "division": 3 },
  "mmr": 1131,
  "session": { "delta": 7, "lastDelta": 4, "wins": 8, "losses": 7, "history": [1124, 1130, 1127, 1131] }
}
```

- The full format: **[docs/protocol.md](docs/protocol.md)**.
- A short provider to copy: **[examples/provider.ts](examples/provider.ts)**.
- A JSON schema and examples to check your messages: **[protocol/v1/](protocol/v1/)**.

## Your feedback

An idea, a bug, a provider to share, a trial on macOS? [Open an issue](../../issues/new).

## Support the project

This plugin is free. If it is useful to you, you can make a donation, never required:
**[♥ Support the development](https://streamelements.com/pooley45/tip)**

## Development

With Node.js 24 or later:

| Command | What it does |
|---|---|
| `npm run check` | checks the types, builds, runs the tests and validates the plugin with the Elgato tool |
| `npm run pack` | creates the file to install in `dist/` |
| `npm run preview` | draws every state of the Infobar in `dist/preview.html` |
| `npm run watch` | rebuilds and restarts the plugin at each change |

The architecture, the content of the folders and the work in the app are described in
**[docs/development.md](docs/development.md)**.

## License

[MIT](LICENSE). The microphone icon is adapted from [Tabler Icons](https://tabler.io/icons) (MIT), and the names on that key
are drawn with Montserrat (SIL Open Font License).

Independent project, not affiliated with Psyonix, Epic Games or Elgato.
