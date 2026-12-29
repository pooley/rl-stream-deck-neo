# SFX

The **SFX** action plays a sound at random from a folder: one key, one reaction, as many sounds as you want. It works on every Stream Deck with keys, Stream Deck Mobile included.

- Each press picks another sound than the previous one, unless the folder has only one.
- Pressing a key while a sound plays replaces it.
- The key is lit as long as the sound lasts.
- The folder is read at each press: add or remove sounds whenever you want. WAV, MP3, OGG, FLAC, M4A, AAC and Opus files are accepted, subfolders are ignored.

The plugin ships no sound. This key is optional, and the only part of the plugin that needs OBS.

## Compared with the Soundboard of the app

The Stream Deck app comes with a Soundboard. It plays the file you picked for the key, can fade or loop it, and does not need OBS. If that is what you want, use it. SFX is made for reactions on stream:

- **One key, a whole folder.** Each press draws a sound, never the same twice in a row. To add one, drop a file in the folder: nothing to change in the app.
- **The sound belongs to OBS.** It has the filters, the volume and the audio tracks of its source. You can for example keep it out of the track of your VOD, if your streaming service has one.
- **One sound at a time.** A new press replaces the one in progress.

SFX has no fade, no loop and no volume of its own: OBS sets the volume, the same for all the keys.

## Why OBS plays the sounds

A sound played by Windows or macOS only reaches your stream if OBS captures the whole desktop audio. Here, a media source of OBS plays the sounds. They go to the stream, with their own volume and filters, and OBS can send them to your headphones as well.

## Set up OBS

1. In **Tools > WebSocket Server Settings**, enable the server and note the password.
2. In your scene, add a **Media Source** named `SFX`. Leave the file empty.
3. In **Edit > Advanced Audio Properties**, set the audio monitoring of `SFX` to **Monitor and Output** to hear it in your headphones too.
4. Add the same source to every scene where the keys must work.

Then set the password once, in the panel of any SFX key. The folder is set for each key. **Test the connection** checks OBS, the source, the current scene and the folder, without playing anything.

OBS and the Stream Deck app must run on the same computer, since OBS opens the files itself.

## When a sound cannot be played

The key shows the reason in red for 4 seconds, with an outline that shrinks. The panel, when open, says a little more. Press the key again to try again at once.

![Four error keys, with their outline that empties](images/errors.png)

| On the key | What to do |
|---|---|
| OBS CLOSED | Open OBS, and enable its WebSocket server |
| PASSWORD | Copy the password again, from **Tools > WebSocket Server Settings** |
| OBS ADDRESS | It must start with `ws://` or `wss://`. Leave it empty for OBS on the same computer, with its default port |
| NO SOURCE | No source has the name set in the panel, `SFX` by default |
| NOT IN SCENE | Add the source to the current scene. This is the most common one |
| NOT A MEDIA | The source with this name is of another type |
| NO FOLDER, BAD FOLDER, NO SOUND | Choose the folder of the key again, or put a sound in it |

An icon chosen in the Stream Deck app hides the reason: choose the images in the panel instead, or open the panel and press the key again.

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
