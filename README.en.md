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
  Rank, division, MMR and the graph of your session, at a glance while you play.
  <br>And, if you feel like it, extra keys: soundboard, microphone and requests.
</p>

<p align="center">
  <a href="https://github.com/pooley/rl-stream-deck-neo/releases/latest"><img src="https://img.shields.io/github/v/release/pooley/rl-stream-deck-neo?label=version&labelColor=1C1C22&color=2FD07A" alt="Latest version"></a>
  <a href="https://github.com/pooley/rl-stream-deck-neo/releases"><img src="https://img.shields.io/github/downloads/pooley/rl-stream-deck-neo/total?label=downloads&labelColor=1C1C22&color=2FD07A" alt="Downloads"></a>
  <a href="#requirements"><img src="https://img.shields.io/badge/Windows-tested-2FD07A?labelColor=1C1C22" alt="Windows: tested"></a>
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

- **Your MMR, with or without a program**: sent by yours, or read in the log of the game.
- **Your whole ranking at a glance**: rank, division, MMR, last match, wins, losses and the graph of the session.
- **Two displays**: spread out on two pages, or condensed on one.
- **Your stream alerts**, if a program of yours sends them to the plugin: [how to](#stream-alerts).
- **Your images**: rank emblems and startup intro.
- **Three optional kinds of keys**: a soundboard that draws its sounds at random, a microphone mute and a request to your
  program. The Infobar does not need them.

*Previews drawn with made-up data and the fallback emblem: once installed, the plugin shows its rank emblems. On the device, the font of the names and of the condensed
display is slightly different.*

<p align="center">
  <a href="https://youtu.be/PlFMiTQ6EvM"><img src="docs/images/video.jpg" width="560" alt="Demo video on YouTube"></a>
  <br><a href="https://youtu.be/PlFMiTQ6EvM">Watch the plugin on a real Neo, with my own streaming setup (2 min)</a>
</p>

## How it works

**The plugin is a display that plugs into a program.** This program, yours, sends everything to the Stream Deck: MMR, rank, session,
and if it wants to, the events of your stream. The plugin shows what it receives. It connects neither to Twitch nor to any MMR website.

**No program? The automatic mode does without one for the MMR**: it reads the one that Rocket League writes on your computer.

### What the plugin can do, and what you plug in

Everything below is already in the plugin. But installing it is not enough to have it all: here is what each feature asks for.

| Feature | What you see | What you plug in |
|---|---|---|
| **MMR and session** | Rank, MMR, last match, wins, losses and graph | Nothing in automatic mode, [with its limits](#the-mmr-in-each-mode). Otherwise, [your program](#connect-your-data) |
| **Rank emblems** | The ones of the plugin, or yours | Nothing, or [a folder of images](docs/emblems.md) |
| **Stream alerts** | Follows, subs, tips, bits and raids, animated, one after the other | [A program that sends them](docs/alerts.md) |
| **Timed effects** | A voice effect, for example, with its countdown | [A program that sends them](docs/protocol.md#activity) |
| **Intro** | The keys light up, then your image shows | [Your image](docs/intro.md), and your program to start it by itself |
| **Sound key** | A random sound, on your stream and in your headphones | [OBS](docs/sfx.md) and your sounds |
| **Microphone key** | The real state of your microphone | [A local server of yours](docs/microphone.md) |
| **Request key** | A button for your program, with its state and the time left | [A program with an HTTP address](docs/button.md) |

To see the Infobar in action before you plug anything in, start [the demo](#try-it-without-playing).

### The MMR in each mode

| | Automatic (default) | Provider |
|---|---|---|
| **To install** | ✅ Nothing | ⚠️ A program of yours, in any language |
| **MMR** | ✅ Your real one, read in the log of the game | ✅ Whatever your program sends |
| **Gain, wins, losses and graph** | ✅ Worked out from your successive MMRs | ✅ If your program sends them |
| **After a match** | ⚠️ Updated shortly after your next search starts | ✅ As soon as your program knows |
| **In a group you lead** | 🧪 Same as alone, to be confirmed in the game | ✅ |
| **In a group a friend leads** | ❌ Not updated until your own next search | ✅ If your program knows |
| **Searching several playlists at once** | ❌ Not updated | ✅ If your program knows |
| **Rank and division** | ⚠️ Estimated, with a `~`, in 1v1, 2v2 and 3v3 only | ✅ Exact if your program knows them |
| **Game on a console or another PC** | ❌ | ✅ If your program allows it |

**In short:** automatic suits you if you play alone or start the searches yourself. A provider becomes worth it if your friends often
lead the group, or if you want your MMR without waiting for the next search. It is only as good as your program: the plugin does not
come with one.

The provider is this program that sends everything to the deck: [connect your data](#connect-your-data).

**The last match of your session** needs a search too: start one in the same playlist, then cancel it before a match is found. The
game writes its log in blocks: allow a few seconds after a search starts, sometimes more than a minute if you stay in the menus.
Meanwhile, an orange clock says that the MMR shown is the one before the match.

The automatic mode only reads a file that Rocket League writes on your computer: no account, no website, nothing changed in the
game. Its limits, in a group for example: **[docs/configuration.md](docs/configuration.md#two-modes)**.

### What has been tested

| Feature | Trial |
|---|---|
| Infobar in provider mode: MMR, session, alerts, voice effects, intro, `OFFLINE` notch | ✅ On a real Neo, on Windows |
| Sound, microphone and request keys | ✅ On a real Neo, on Windows. Error messages: look checked, not every failure |
| Automatic mode when you play alone, in 3v3: MMR, wins and losses followed from one match to the next | ✅ On a real Neo, on Windows |
| Automatic mode in 2v2 | ✅ With a real log of the game, not yet on the Neo |
| Automatic mode in a group that you lead | 🧪 To be confirmed in the game |
| Stream alerts in automatic mode | ✅ On a real Neo, on Windows |
| Example program for the alerts | 🧪 Tried with plain web requests, not with a real bot |

**Not in the plugin:** an estimate of the MMR right after a match in automatic mode (planned), and a direct connection to Twitch (not
planned for now).

## Requirements

- A Stream Deck Neo, for the Infobar.
- Rocket League on the same computer, or an [MMR provider](#connect-your-data).
- The Stream Deck app, 7.6 or later.
- Windows 10 or later. The plugin is used on a real Neo with Stream Deck 8.0 on Windows.

OBS and a local server are only for some of the [optional keys](#optional-keys), which also work on the other models and on
Stream Deck Mobile.

## Install

1. Download `com.pooley.rl-stream-deck-neo.streamDeckPlugin` from the [Releases](../../releases/latest) page.
2. Open it: the Stream Deck app installs the plugin.
3. Drag the **MMR** action to the Infobar.
4. Search a ranked match: your MMR shows after a few seconds, sometimes more than a minute. For a provider, choose it in the settings, enter its address and click
   **Test the connection**: the result says what is wrong.

The panel is in English or French, following the language of the app. All the settings:
**[docs/configuration.md](docs/configuration.md)**.

### Try it without playing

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

<a id="stream-alerts"></a>**Stream alerts.** They do not come by themselves: the plugin does not connect to Twitch or any other service. It shows the follows,
subs, gifted subs, tips, bits and raids that a program of yours sends, in both modes. It can be your stream bot, through a
small example program, or your own code. How to: **[docs/alerts.md](docs/alerts.md)**.

This program can also announce a timed activity, such as a voice effect. Alerts and activities take the place of the MMR, which comes back by itself. Each alert has its own color and icon.
Your name and the one of your channel points can be set in the settings.

<p align="center">
  <img src="docs/images/infobar-events.png" width="720" alt="A voice effect, a raid, a tip and gifted subs in the Infobar">
</p>

When the values are no longer up to date, the display is dimmed and a colored frame, with a notch at the top, tells why:

- **Crossed-out cloud, “OFFLINE”:** your provider has not answered for three seconds. Check that it is running; the plugin reconnects by itself.
- **Clock, “OUTDATED”:** your provider answers, but says that its values are old. Or, in automatic mode, the game does not write your MMR any more.

Two other signs are not errors, and do not say the same thing:

- **`~` before the rank:** in automatic mode, the rank and the division are always estimated from your MMR.
- **Orange clock on the MMR:** a match has just ended, and its result will reach the MMR at your next search.

Only the icon remains when room is short: in the condensed display, or with a very long account name.

<p align="center">
  <img src="docs/images/infobar-old.png" width="720" alt="The dimmed display with the OFFLINE notch, then with the OUTDATED notch">
</p>

**Rank emblems.** The plugin has its own, made for it with the help of AI: they are not those of the game. You can also choose a folder of yours, with one file per rank.
An example of an icon bank, available in January 2027: [the 23 official icons on Imgur](https://imgur.com/gallery/rocket-league-ranked-icons-high-resolution-g6TKVzw).
These images belong to Psyonix and are not part of the plugin. How to name the files: **[docs/emblems.md](docs/emblems.md)**.

**Intro.** When your program starts, be it a provider or an alert program, the keys can appear row by row, then your image shows in the Infobar. Off by default:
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

Only for the provider mode. A provider sends a JSON message, over WebSocket or HTTP:

```json
{
  "protocol": "rl-mmr",
  "version": "1.3",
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

An idea, a bug, a provider to share? [Open an issue](../../issues/new).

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
