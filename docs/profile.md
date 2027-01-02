# Example profile

A ready-made profile for the Stream Deck Neo, to adapt: the MMR in the Infobar, a page of stream keys and a page of sounds. It is optional. The Infobar only needs the **MMR** action.

Install the plugin first, then open `rl-neo-example.streamDeckProfile` from the [Releases](../../../releases/latest) page. It adds a profile and leaves yours alone.

## What to fill in

| Keys | What they need |
|---|---|
| Infobar | Nothing in automatic mode, or the address of your provider. See [Configuration](configuration.md) |
| Sounds | The connection to OBS, once, and a folder for each key. See [SFX](sfx.md) |
| MIC | The address of your server. Until then, the key shows NO MIC. See [Microphone](microphone.md) |
| Scenes and CLIP | The address of your program: `http://127.0.0.1:3000` is only an example. See below |

Delete the keys you do not need, or replace them with those of another plugin, such as the OBS plugin of Elgato for the scenes.

## Scenes

Each key sends `POST /scene` with its name, such as `{ "scene": "live" }`, and reads `GET /scene` to know which one is on air:

```json
{ "scenes": { "pre-intro": false, "starting-soon": false, "live": true, "brb": false, "outro": false, "empty": false } }
```

`CLIP` sends `POST /clip`, without any content, and lights up for one second when it works.

## Icons

The profile uses the icons shipped with the plugin, in its `icons` folder. In the panel of a key, a path such as `icons/labeled/devices/camera-off.svg` starts from the folder of the plugin, so it works on every computer.

There are scenes, stream tools, media controls, devices, voices and sounds, each off and on. `labeled` has an English name drawn in the image, `no-label` leaves the name to the title of the key, and `blank` has empty keys. To draw your own in the same style, see the [guide of the pack](../com.pooley.rl-stream-deck-neo.sdPlugin/icons/README.md).

`node tools/example-profile.ts` builds the profile in `dist/`.
