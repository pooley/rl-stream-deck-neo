<p align="center">
  <img src="com.pooley.rl-stream-deck-neo.sdPlugin/imgs/plugin@2x.png" width="112" height="112" alt="Plugin logo">
</p>

<h1 align="center">RL MMR Infobar &amp; Stream Tools</h1>

<p align="center">
  <strong>Your Rocket League MMR in the Infobar of the Stream Deck Neo</strong>
</p>

<p align="center">
  <a href="README.md">Français</a> • <strong>English</strong>
</p>

<p align="center">
  <a href="https://github.com/pooley/rl-stream-deck-neo/releases/latest"><img src="https://img.shields.io/github/v/release/pooley/rl-stream-deck-neo?label=version&labelColor=1C1C22&color=2FD07A" alt="Latest version"></a>
  <a href="https://github.com/pooley/rl-stream-deck-neo/releases"><img src="https://img.shields.io/github/downloads/pooley/rl-stream-deck-neo/total?label=downloads&labelColor=1C1C22&color=2FD07A" alt="Downloads"></a>
  <a href="#install"><img src="https://img.shields.io/badge/Windows-tested-2FD07A?labelColor=1C1C22" alt="Windows: tested"></a>
  <a href="#install"><img src="https://img.shields.io/badge/Stream%20Deck-7.6%2B-2FD07A?labelColor=1C1C22" alt="Stream Deck 7.6 or later"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2FD07A?labelColor=1C1C22" alt="MIT license"></a>
  <a href="https://streamelements.com/pooley45/tip"><img src="https://img.shields.io/badge/%E2%99%A5-support%20the%20project-2FD07A?labelColor=1C1C22" alt="Support the project"></a>
</p>

<p align="center">
  <a href="../../releases/latest"><strong>Download</strong></a> •
  <a href="#install">Install</a> •
  <a href="#what-it-does">What it does</a> •
  <a href="#where-the-mmr-comes-from">Where the MMR comes from</a> •
  <a href="../../issues/new">Report a bug</a>
</p>

<p align="center">
  <img src="docs/images/infobar-pages.png" width="720" alt="The two pages of the Infobar, the MMR then the session">
</p>

The plugin shows your MMR in the Infobar of the Neo while you play, then the graph of your session after each match.
It reads the MMR that Rocket League writes on your PC: no account, no website, nothing changed in the game.
If you stream, it can also show your alerts and add a few keys.

## Install

You need a Stream Deck Neo, Windows 10 or later and the Stream Deck app 7.6 or later.

1. Download `com.pooley.rl-stream-deck-neo.streamDeckPlugin` from the [Releases](../../releases/latest) page.
2. Open it: the Stream Deck app installs the plugin.
3. Drag the **MMR** action to the Infobar.
4. Search a ranked match: your MMR shows after a few seconds, sometimes more than a minute.

To see what it looks like without playing, click **See the demo** in the settings of the action.

<p align="center">
  <a href="https://youtu.be/PlFMiTQ6EvM"><img src="https://i.ytimg.com/vi/PlFMiTQ6EvM/maxresdefault.jpg" width="560" alt="Demo video on YouTube"></a>
  <br><a href="https://youtu.be/PlFMiTQ6EvM">The plugin on a real Neo, with my own streaming setup (2 min)</a>
</p>

## What it does

Everything is already in the plugin, but some features need a program of yours. Without it, they do nothing.

| | What you see | What you plug in |
|---|---|---|
| **MMR and session** | Rank, MMR, wins, losses and graph, on [two pages or one](docs/configuration.md#display) | Nothing |
| **Rank emblems** | The ones of the plugin, or yours | Nothing, or [a folder of images](docs/emblems.md) |
| **Stream alerts** | Follows, subs, tips, bits and raids | [Your bot or a program](docs/alerts.md): the plugin does not connect to Twitch |
| **Timed effects** | A voice effect and its countdown | [A program](docs/protocol.md#activity) |
| **Intro** | The keys light up, then your image shows | [Your image](docs/intro.md), and a program to start it by itself |
| **SFX key** | A random sound of a folder | [OBS](docs/sfx.md) and your sounds |
| **Microphone key** | The real state of your microphone | [A small server of yours](docs/microphone.md) |
| **Request Button key** | A button for your program | [A program with an HTTP address](docs/button.md) |

<p align="center">
  <img src="docs/images/infobar-events.png" width="720" alt="A voice effect, a raid, a tip and gifted subs in the Infobar">
</p>

The keys are optional, and also work on the other Stream Decks and on Stream Deck Mobile. An [example profile](docs/profile.md) and 67 icons are included as a starting point.

![The keys as drawn by the plugin](docs/images/keys.png)

## Where the MMR comes from

**Automatic mode**, the default: the plugin reads the log of the game. It is your real MMR, with a few limits:

- The result of a match only comes after your next search starts. For the last match, start a search in the same playlist, then
  cancel it before a match is found.
- In a group, it updates only when you are the leader.
- Search one playlist at a time.
- It does not work if you play on a console or another PC.

**Provider mode**: a program of yours sends everything to the plugin. The MMR can come as soon as the match ends, with the exact
rank, but this program is not included. To write it: [the message format](docs/protocol.md) and [an example to copy](examples/provider.ts).

The full comparison and all the settings are in [docs/configuration.md](docs/configuration.md#two-modes).

### Two signs to know

<p align="center">
  <img src="docs/images/infobar-signs.png" width="720" alt="The ~ sign before the rank and the orange clock on the MMR, in the spread out then the condensed display">
</p>

- **`~` before the rank**: the rank and the division are estimated from your MMR, in 1v1, 2v2 and 3v3.
- **Orange clock**: the result of your last match is not counted yet.

## What has been tested

The Infobar, the alerts, the keys and the automatic mode when you play alone (3v3) are tested on a real Neo, on Windows. Still to be
confirmed: the automatic mode in 2v2 on the Neo and in a group, and the example program for the alerts with a real bot.

## Going further

- **Guides**: [settings](docs/configuration.md), [alerts](docs/alerts.md), [SFX](docs/sfx.md), [microphone](docs/microphone.md),
  [requests](docs/button.md), [emblems](docs/emblems.md), [intro](docs/intro.md), [example profile](docs/profile.md).
- **Developers**: [protocol](docs/protocol.md), [JSON schema](protocol/v1/), [building the plugin](docs/development.md).
- **An idea, a bug?** [Open an issue](../../issues/new).
- **The plugin is free.** If you like it, you can [support the project](https://streamelements.com/pooley45/tip).

## License

[MIT](LICENSE). The microphone icon and the error drawings are adapted from [Tabler Icons](https://tabler.io/icons) (MIT), and the texts are drawn
with Montserrat and Oxanium (SIL Open Font License). Details: [notices of the plugin](com.pooley.rl-stream-deck-neo.sdPlugin/THIRD-PARTY-NOTICES.txt) and
[of the icons](com.pooley.rl-stream-deck-neo.sdPlugin/icons/THIRD-PARTY-NOTICES.txt). The emblems were made with the help of AI.

Independent project, not affiliated with Psyonix, Epic Games or Elgato. The previews use made-up data.
