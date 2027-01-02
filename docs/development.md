# Development

Requires Node.js 24 or later. Run `npm install` first.

`npm run check` runs the type checker, builds the plugin, runs the tests and validates the package with the Elgato tools. `npm run preview -- "path/to/emblems"` draws every state of the Infobar in `dist/preview.html`; the folder is optional.

To work in the Stream Deck app, build the plugin, run `npx streamdeck dev` and `npx streamdeck link com.pooley.rl-stream-deck-neo.sdPlugin` once, restart the app, then keep `npm run watch` running: it rebuilds and restarts the plugin when the code or the manifest changes. Without the developer mode turned on by the first command, the app ignores the restarts.

| Folder | Content |
|---|---|
| `protocol/v1/` | JSON schema, valid and invalid examples |
| `src/protocol/` | Validation used by the plugin |
| `src/render/` | From a snapshot to the values of the Infobar layout |
| `src/emblems/` | Reading of the emblem folder |
| `com.pooley.rl-stream-deck-neo.sdPlugin/` | What gets installed |
| `src/sources/` | Connections to a provider, their test and the demo |
| `src/sources/game-log/` | Automatic mode: finds and follows the log of the game, then works out the session and the rank |
| `src/keys/` | Images chosen for the keys |
| `src/button/` | Requests sent by the button |
| `src/microphone/` | Requests, drawing and transitions of the microphone key |
| `src/sfx/` | Choice of a sound and playback through OBS |
| `src/state/` | What to display, depending on the data and the connection |
| `src/actions/` | The only code tied to the Stream Deck SDK, with `src/plugin.ts` |
| `src/intro/` | Fade of the keys and images of the intro |
| `examples/` | Demo provider, a program that sends alerts, and a switch for the Request Button |
| `tools/` | Preview, example profile, images and leveling of the sounds |
| `test/` | Tests |
| `docs/` | Documentation |
