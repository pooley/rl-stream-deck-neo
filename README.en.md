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
  Rank, division, MMR and the graph of your session, at a glance while you play.
  <br>And, if you feel like it, extra keys: soundboard, microphone and requests.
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
  <a href="#optional-keys">Optional keys</a> •
  <a href="#connect-your-data">Connect your data</a> •
  <a href="../../issues/new">Report a bug</a>
</p>

<p align="center">
  <img src="docs/images/infobar-pages.png" width="720" alt="The two pages of the Infobar, the MMR then the session, enlarged four times">
</p>

- **Your whole ranking at a glance**: rank, division, MMR, last match, wins, losses and the graph of the session.
- **Two displays**: spread out on two pages, or condensed on one.
- **Stream alerts** and timed effects, which take the place of the MMR for as long as they last.
- **Your images**: rank emblems and startup intro.
- **Three optional kinds of keys**: a soundboard that draws its sounds at random, a microphone mute and a request to your
  program. The Infobar does not need them.

*Previews drawn with made-up data and the fallback emblem. On the device, the font of the names and of the condensed
display is slightly different.*

<p align="center">
  <a href="https://youtu.be/PlFMiTQ6EvM"><img src="docs/images/video.jpg" width="560" alt="Demo video on YouTube"></a>
  <br><a href="https://youtu.be/PlFMiTQ6EvM">Watch the plugin on a real Neo, with my own streaming setup (2 min)</a>
</p>

> [!IMPORTANT]
> The plugin displays your MMR, it does not fetch it. It needs a provider: a program of yours that sends the data, in any
> language. To try it with nothing else, a button in the settings starts a demo.

## Requirements

- A Stream Deck Neo, for the Infobar.
- An MMR provider, or the demo to begin with.
- The Stream Deck app, 7.6 or later.
- Windows 10 or later. The plugin is used on a real Neo with Stream Deck 8.0 on Windows; it is meant for macOS 13 too, but
  has not been tried there yet.

OBS and a local server are only for some of the [optional keys](#optional-keys), which also work on the other models and on
Stream Deck Mobile.

## Install

1. Download `com.pooley.rl-stream-deck-neo.streamDeckPlugin` from the [Releases](../../releases/latest) page.
2. Open it: the Stream Deck app installs the plugin.
3. Drag the **MMR** action to the Infobar.
4. In its settings, click **See the demo**, or enter the address of your provider and click **Test the connection**: the
   result says what is wrong.

The panel is in English or French, following the language of the app. All the settings:
**[docs/configuration.md](docs/configuration.md)**.

### Try it without a provider

**See the demo**, in the settings, brings the Infobar to life with an invented MMR, a few alerts and a voice effect. The demo
stops with the app: a fake MMR will not come back by itself during a stream.

## The Infobar

Two displays to choose from, in the settings of the MMR action.

**Spread out**, the default: the MMR has the whole screen. After each match, the page of the session takes its place for ten
seconds: the graph and its starting MMR, the gain and the record, with the current streak in brackets.

<p align="center">
  <img src="docs/images/infobar.gif" width="720" alt="From the MMR to the page of the session, and back">
</p>

**Condensed**: everything on one page, smaller.

<p align="center">
  <img src="docs/images/infobar-condensed.png" width="720" alt="The condensed display in three sessions">
</p>

Your provider can also announce stream alerts (follow, sub, gifted sub, tip, bits, raid) and a timed activity, such as a
voice effect. They take the place of the MMR, which comes back by itself. Each alert has its own color and icon.
Your name and the one of your channel points can be set in the settings.

<p align="center">
  <img src="docs/images/infobar-events.png" width="720" alt="A voice effect, a raid, a tip and gifted subs in the Infobar">
</p>

When the values are no longer up to date, the display is dimmed and a colored frame, with a notch at the top, tells why:

- **Crossed-out cloud, “OFFLINE”:** your provider has not answered for three seconds. Check that it is running; the plugin reconnects by itself.
- **Clock, “OUTDATED”:** your provider answers, but says that its values are old.

Only the icon remains when room is short: in the condensed display, or with a very long account name.

<p align="center">
  <img src="docs/images/infobar-old.png" width="720" alt="The dimmed display with the OFFLINE notch, then with the OUTDATED notch">
</p>

**Rank emblems.** The plugin ships no Rocket League artwork. You choose a folder of your own, with one file per rank;
without it, a simple emblem is drawn. File names: **[docs/emblems.md](docs/emblems.md)**.

**Intro.** When the provider starts, the keys can appear row by row, then your image shows in the Infobar. Off by default:
**[docs/intro.md](docs/intro.md)**.

## Optional keys

The Infobar is what the plugin is for. These keys are extras, independent from one another: without them, there is nothing to
set up.

![The keys as drawn by the plugin](docs/images/keys.png)

| Key | What it does | What it needs |
|---|---|---|
| [SFX](docs/sfx.md) | a soundboard: one key plays a random sound of a folder, on your stream and in your headphones | OBS |
| [Microphone](docs/microphone.md) | mutes your microphone and always shows its real state | a local server of yours |
| [Request Button](docs/button.md) | sends an HTTP request, and another one on a long press; can show whether it is on and the time left | a program with an HTTP address |

**Why SFX, when the app already has a Soundboard?** The one in the app plays the file chosen for the key, with its fades and
its loop, without OBS. SFX answers another need: one key is a whole folder. Each press draws a sound, never the same twice in
a row, and adding one is only a matter of dropping a file. The sound goes through a source of OBS, with its filters, its
volume and its audio tracks.

When an action works, the color of the key is enough to say it. When it fails, the key shows why for four seconds: OBS
closed, server off, empty folder… The outline shows the time left.

![Four error keys, with their outline that empties](docs/images/errors.png)

**A starting point:** an [example profile](docs/profile.md) for the Neo, with a stream page and a page of sounds, can be
downloaded next to the plugin. And 67 icons, off and on, with or without a name, are included to dress your keys.

Every image can be replaced with your own, as SVG, PNG or JPEG in the settings of the plugin. For an animated GIF or WebP,
choose it in the Stream Deck app, on the icon of the key. The plugin ships no sound.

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

[MIT](LICENSE). The microphone icon and the error drawings are adapted from [Tabler Icons](https://tabler.io/icons) (MIT), and the texts of these
keys are drawn with Montserrat. Those of the spread out display and the numbers of the alerts are drawn with
[Oxanium](com.pooley.rl-stream-deck-neo.sdPlugin/THIRD-PARTY-NOTICES.txt). Both fonts are under the SIL Open Font License. The icons included have their own
[notices](com.pooley.rl-stream-deck-neo.sdPlugin/icons/THIRD-PARTY-NOTICES.txt).

Independent project, not affiliated with Psyonix, Epic Games or Elgato.
