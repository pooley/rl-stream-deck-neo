import streamDeck from "@elgato/streamdeck";
import { ButtonAction } from "./actions/button.ts";
import { InfobarAction } from "./actions/infobar.ts";
import { MicrophoneAction } from "./actions/microphone.ts";
import { SfxAction } from "./actions/sfx.ts";
import { openEmblemFolder, type EmblemFolder } from "./emblems/folder.ts";
import { sendEmblems, sendSettings, sendStatus, type PanelRequest, type Settings } from "./panel.ts";
import { createSource } from "./sources/create.ts";
import { Monitor } from "./state/monitor.ts";

const monitor: Monitor = new Monitor(() => {
  infobar.refresh();
  reportStatus();
});
const infobar = new InfobarAction(() => monitor.display);
let settings: Settings = {};
let folder: EmblemFolder | null = null;

function reportStatus(): void {
  const badAddress = monitor.link === "none" && Boolean(settings.url);
  sendStatus(badAddress ? "bad-address" : monitor.link, monitor.lastResult);
}

async function loadEmblems(): Promise<void> {
  const directory = settings.emblemFolder;
  const opened = directory ? await openEmblemFolder(directory) : null;
  // Another folder was chosen in the meantime.
  if (settings.emblemFolder !== directory) return;
  folder = opened;
  monitor.setEmblems(opened?.ok ? opened.emblems : null);
  sendEmblems(opened);
}

function apply(next: Settings): void {
  const previous = settings;
  settings = next;
  if (next.emblemFolder !== previous.emblemFolder) void loadEmblems();
  if (next.url !== previous.url || next.token !== previous.token || next.pollSeconds !== previous.pollSeconds) {
    monitor.setSource(createSource(next));
  }
}

streamDeck.actions.registerAction(infobar);
streamDeck.actions.registerAction(new ButtonAction());
streamDeck.actions.registerAction(new MicrophoneAction());
streamDeck.actions.registerAction(new SfxAction(() => settings.obs ?? {}));
streamDeck.settings.onDidReceiveGlobalSettings<Settings>((event) => apply(event.settings));
streamDeck.ui.onSendToPlugin<PanelRequest>(({ payload }) => {
  switch (payload.type) {
    case "ready":
      sendSettings(settings);
      reportStatus();
      sendEmblems(folder);
      break;
    case "save":
      // The connection to OBS belongs to the panel of the SFX keys.
      apply({ ...payload.settings, obs: settings.obs });
      void streamDeck.settings.setGlobalSettings(settings);
      break;
    case "reload-emblems":
      void loadEmblems();
      break;
  }
});
await streamDeck.connect();
apply(await streamDeck.settings.getGlobalSettings<Settings>());
