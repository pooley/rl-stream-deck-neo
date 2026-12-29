# Microphone

*Optional: the Infobar does not need it. It needs a local server of yours.*

The **Microphone** action mutes your microphone and always shows its real state. It works on every Stream Deck with keys, Stream Deck Mobile included.

The plugin does not touch the audio devices. It talks to a server that you run, which controls the microphone the way you want: Windows, macOS, a mixer or an application.

| Key | Meaning |
|---|---|
| Green, MIC ON | The microphone is on |
| Red, MIC MUTED | The microphone is muted |
| Black, NO MIC | The real state is not known: no microphone, no answer or no address |

![On, muted and not known](images/microphone.png)

## What the server must do

A single address, set in the panel of the key:

| Request | Expected |
|---|---|
| `GET`, every second | The state: `{ "muted": true }`, `{ "muted": false }`, or `{ "muted": null }` when it is not known |
| `POST`, at each press | Switch the microphone, read it again, then answer with the state in the same format |

- Answer with the state read from the device, not with the one you asked for.
- When the microphone did not change, answer with an HTTP error such as 503. The key shows REFUSED or [your own reason](button.md#say-why) for 4 seconds, then the state when the answer contains it.
- Other fields are ignored.
- `GET` must be cheap, since it is called every second for each visible key.

## Images

The panel takes the path of an image for each state: on, muted, and no microphone. Your images replace those of the plugin, with the names written on them, and the short transition between on and muted. For your own label, use the title of the key in the Stream Deck app.

You can also choose icons in the Stream Deck app, for on and muted. They hide the images of the panel, and those of the plugin. See [the look of the request button](button.md#look).

The icon is adapted from [Tabler Icons](https://tabler.io/icons) (MIT license), and the names are drawn with Montserrat (SIL Open Font License).

After a change in `src/microphone/draw.ts`, run `node tools/microphone-images.ts` to update the images shown at rest.

## Keep secrets out

The address is saved with the key, so it is part of the profiles you export. Do not put a password or a token in it.
