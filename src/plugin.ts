import streamDeck from "@elgato/streamdeck";
import { ButtonAction } from "./actions/button.ts";
import { InfobarAction } from "./actions/infobar.ts";
import { MicrophoneAction } from "./actions/microphone.ts";
import { SfxAction } from "./actions/sfx.ts";
import { openEmblemFolder, type EmblemFolder } from "./emblems/folder.ts";
import { Intro } from "./intro/intro.ts";
import { Stage } from "./intro/stage.ts";
import { language } from "./language.ts";
import { sendEmblems, sendPicture, sendSettings, sendStatus, sendTest, type PanelRequest, type Settings } from "./panel.ts";
import { checkSfx } from "./sfx/check.ts";
import { checkProvider } from "./sources/check.ts";
import { createSource } from "./sources/create.ts";
import { DemoSource } from "./sources/demo.ts";
import { Monitor, SESSION_SECONDS } from "./state/monitor.ts";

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
/** Never saved: an invented MMR must not come back by itself, during a stream for example. */
let demo = false;

function reportStatus(): void {
  const { link, problem, lastResult } = monitor;
  const badAddress = link === "none" && Boolean(settings.url);
  sendStatus(demo ? "demo" : badAddress ? "bad-address" : (problem ?? link), lastResult);
}

function setDemo(on: boolean): void {
  demo = on;
  monitor.setSource(demo ? new DemoSource(language()) : createSource(settings));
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
  monitor.setView(next.view === "condensed" ? 0 : Math.max(3, next.sessionSeconds || SESSION_SECONDS));
  monitor.setNames({ streamer: next.streamerName, points: next.pointsName });
  if (next.emblemFolder !== previous.emblemFolder) void loadEmblems();
  if (next.url !== previous.url || next.token !== previous.token || next.pollSeconds !== previous.pollSeconds) {
    // A new address ends the demo.
    setDemo(false);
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
    case "demo":
      setDemo(payload.on);
      break;
    case "test-provider":
      void checkProvider(payload.settings).then(sendTest);
      break;
    case "test-obs":
      void checkSfx(payload.obs, payload.folder).then(sendTest);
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
