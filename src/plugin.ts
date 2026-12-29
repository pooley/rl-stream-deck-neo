import streamDeck from "@elgato/streamdeck";
import { ButtonAction } from "./actions/button.ts";
import { InfobarAction } from "./actions/infobar.ts";
import { MicrophoneAction } from "./actions/microphone.ts";
import { SfxAction } from "./actions/sfx.ts";
import { openEmblemFolder, type EmblemFolder } from "./emblems/folder.ts";
import { Intro } from "./intro/intro.ts";
import { Stage } from "./intro/stage.ts";
import { sendEmblems, sendPicture, sendSettings, sendStatus, type PanelRequest, type Settings } from "./panel.ts";
import { createSource } from "./sources/create.ts";
import { Monitor } from "./state/monitor.ts";

const stage = new Stage();
const intro = new Intro(stage, () => infobar.refresh());
const monitor: Monitor = new Monitor(
  () => {
    infobar.refresh();
    reportStatus();
  },
  () => intro.playIfEnabled(),
);
const infobar = new InfobarAction(() => intro.display(() => monitor.display));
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

async function loadIntro(): Promise<void> {
  const picture = await intro.setSettings(settings.intro ?? {});
  if (picture !== undefined) sendPicture(picture);
}

function apply(next: Settings): void {
  const previous = settings;
  settings = next;
  void loadIntro();
  if (next.emblemFolder !== previous.emblemFolder) void loadEmblems();
  if (next.url !== previous.url || next.token !== previous.token || next.pollSeconds !== previous.pollSeconds) {
    monitor.setSource(createSource(next));
  }
}

streamDeck.actions.registerAction(infobar);
streamDeck.actions.registerAction(new ButtonAction(stage));
streamDeck.actions.registerAction(new MicrophoneAction(stage));
streamDeck.actions.registerAction(new SfxAction(stage, () => settings.obs ?? {}));
streamDeck.settings.onDidReceiveGlobalSettings<Settings>((event) => apply(event.settings));
streamDeck.ui.onSendToPlugin<PanelRequest>(({ payload }) => {
  switch (payload.type) {
    case "ready":
      sendSettings(settings);
      reportStatus();
      sendEmblems(folder);
      sendPicture(intro.picture);
      break;
    case "save":
      // The connection to OBS belongs to the panel of the SFX keys.
      apply({ ...payload.settings, obs: settings.obs });
      void streamDeck.settings.setGlobalSettings(settings);
      break;
    case "reload-emblems":
      void loadEmblems();
      break;
    case "play-intro":
      intro.play();
      break;
  }
});
await streamDeck.connect();
apply(await streamDeck.settings.getGlobalSettings<Settings>());
