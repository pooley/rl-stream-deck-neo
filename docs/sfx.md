# SFX

The **SFX** action plays a sound at random from a folder: one key, one reaction, as many sounds as you want. It works on every Stream Deck with keys, Stream Deck Mobile included.

- Each press picks another sound than the previous one, unless the folder has only one.
- Pressing a key while a sound plays replaces it.
- The key is lit as long as the sound lasts.
- The folder is read at each press: add or remove sounds whenever you want. WAV, MP3, OGG, FLAC, M4A, AAC and Opus files are accepted, subfolders are ignored.

The plugin ships no sound.

## Why OBS plays the sounds

A sound played by Windows or macOS only reaches your stream if OBS captures the whole desktop audio. Here, a media source of OBS plays the sounds. They go to the stream, with their own volume and filters, and OBS can send them to your headphones as well.

## Set up OBS

1. In **Tools > WebSocket Server Settings**, enable the server and note the password.
2. In your scene, add a **Media Source** named `SFX`. Leave the file empty.
3. In **Edit > Advanced Audio Properties**, set the audio monitoring of `SFX` to **Monitor and Output** to hear it in your headphones too.
4. Add the same source to every scene where the keys must work.

Then set the password once, in the panel of any SFX key. The folder is set for each key.

OBS and the Stream Deck app must run on the same computer, since OBS opens the files itself.

## When a key shows a warning sign

Open its panel and press it again: the reason is displayed. The most common one is a source missing from the current scene.

## Same level for all the sounds

`tools/normalize-sounds.ts` brings the sounds of a folder and its subfolders to the same perceived level. It needs [FFmpeg](https://ffmpeg.org), writes WAV copies in another folder and never changes the originals:

```sh
node tools/normalize-sounds.ts "path/to/originals" "path/to/ready"
```

It also trims the silence at both ends, and lists what it cut so that you can check by ear.

## Look

The label is the title of the key, in the Stream Deck app. The panel takes the path of an image for the key at rest, and another while the sound plays, as SVG, PNG or JPEG. See [the look of the request button](button.md#look), it works the same way.

## Keep secrets out

The password is stored with the settings of the plugin, not with the key: it is not part of the profiles you export. The path of the folder is.
