import { ObsConnection, ObsError, type ObsSettings } from "./obs.ts";

interface Playback {
  connection?: ObsConnection;
  /** Turns the key on when the sound starts, off when it ends or when another one takes over. */
  light: (on: boolean) => void;
  started: boolean;
}

/**
 * Plays one sound at a time through a media source of OBS: a new sound replaces the one in progress.
 * The connection to OBS lasts as long as the sound, so there is nothing to keep alive or to recover between two presses.
 */
export class Player {
  #current: Playback | null = null;

  /** Fails when OBS cannot play the sound. A press on another key in the meantime is not a failure. */
  async play(file: string, obs: ObsSettings, light: (on: boolean) => void): Promise<void> {
    this.#finish(this.#current);
    const inputName = obs.source || "SFX";
    const playback: Playback = { light, started: false };
    this.#current = playback;
    try {
      const connection = await ObsConnection.open(
        obs,
        (type, data) => {
          if (type === "MediaInputPlaybackEnded" && data.inputName === inputName) void this.#ended(playback, inputName);
        },
        // Before the start, the request in progress fails and says why.
        () => playback.started && this.#finish(playback),
      );
      playback.connection = connection;
      // Another key was pressed in the meantime.
      if (this.#current !== playback) return connection.close();

      const { videoActive } = await connection.request("GetSourceActive", { sourceName: inputName });
      if (!videoActive) throw new ObsError("not-in-scene");
      const { inputSettings } = await connection.request("GetInputSettings", { inputName });
      if (this.#current !== playback) return;
      if (inputSettings.local_file === file) {
        // OBS ignores a file that has not changed.
        await connection.request("TriggerMediaInputAction", { inputName, mediaAction: "OBS_WEBSOCKET_MEDIA_INPUT_ACTION_RESTART" });
      } else {
        await connection.request("SetInputSettings", {
          inputName,
          inputSettings: { is_local_file: true, local_file: file, looping: false },
        });
      }
      if (this.#current !== playback) return;
      playback.started = true;
      light(true);
    } catch (error) {
      if (this.#current !== playback) return;
      this.#finish(playback);
      throw error;
    }
  }

  async #ended(playback: Playback, inputName: string): Promise<void> {
    const { connection } = playback;
    if (!connection || this.#current !== playback) return;
    try {
      // The end may be the one of the previous sound, replaced by this one.
      const { mediaState } = await connection.request("GetMediaInputStatus", { inputName });
      if (mediaState !== "OBS_MEDIA_STATE_ENDED" || this.#current !== playback) return;
      // Without this, OBS would play the last sound again each time its scene comes back.
      await connection.request("SetInputSettings", { inputName, inputSettings: { local_file: "" } });
    } catch {
      // OBS was closed: nothing left to clean.
    }
    this.#finish(playback);
  }

  #finish(playback: Playback | null): void {
    if (!playback || this.#current !== playback) return;
    this.#current = null;
    playback.connection?.close();
    if (playback.started) playback.light(false);
  }
}
