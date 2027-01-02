import { fileURLToPath } from "node:url";
import streamDeck from "@elgato/streamdeck";
import { ButtonAction } from "./actions/button.ts";
import { InfobarAction } from "./actions/infobar.ts";
import { MicrophoneAction } from "./actions/microphone.ts";
import { SfxAction } from "./actions/sfx.ts";
import { openEmblemFolder, type EmblemFolder } from "./emblems/folder.ts";
import { Intro } from "./intro/intro.ts";
import { Stage } from "./intro/stage.ts";
import { language } from "./language.ts";
import { modeOf, sendEmblems, sendLogPath, sendPicture, sendSettings, sendStatus, sendTest, type PanelRequest, type Settings } from "./panel.ts";
import { checkSfx } from "./sfx/check.ts";
import { checkProvider } from "./sources/check.ts";
import { createSource } from "./sources/create.ts";
import { DemoSource } from "./sources/demo.ts";
import { defaultLogPath } from "./sources/game-log/path.ts";
import { GameLogSource } from "./sources/game-log/source.ts";
import type { Source } from "./sources/source.ts";
import { Monitor, SESSION_SECONDS } from "./state/monitor.ts";

const stage = new Stage();
const intro = new Intro(stage, () => infobar.refresh());
const monitor: Monitor = new Monitor(
  () => {
    infobar.refresh();
    reportStatus();
  },
  () => {
    // The log of the game has no start of its own.
    if (settings.url) intro.playIfEnabled();
  },
);
const infobar = new InfobarAction(() => intro.display(() => monitor.display));
/** The emblems that come with the plugin. */
const OWN_EMBLEMS = fileURLToPath(new URL("../emblems", import.meta.url));
let settings: Settings = {};
/** What is in use, to change only what is new. */
let usedSource = "";
let usedEmblems = "";
let folder: EmblemFolder | null = null;
/** Never saved: an invented MMR must not come back by itself, during a stream for example. */
let demo = false;

function reportStatus(): void {
  const { link, problem, lastResult } = monitor;
  const badAddress = link === "none" && Boolean(settings.url);
  const automatic = modeOf(settings) === "automatic";
  const shown = automatic && link === "connected" ? "log" : automatic && link === "lost" ? "no-log" : link;
  const program = monitor.programStatus;
  const programAddress = automatic && !demo && Boolean(settings.url);
  sendStatus(
    demo ? "demo" : badAddress ? "bad-address" : (problem ?? shown),
    lastResult,
    programAddress ? { ...program, link: program.link === "none" ? "bad-address" : program.link } : null,
  );
}

/** The same as long as the source has no reason to start again. */
function sourceKey(chosen: Settings): string {
  const { url, token, pollSeconds, logPath, accounts } = chosen;
  const mode = modeOf(chosen);
  return JSON.stringify([mode, url, token, pollSeconds, ...(mode === "automatic" ? [logPath, accounts] : [])]);
}

function createChosenSource(): Source | null {
  const { logPath, accounts } = settings;
  return modeOf(settings) === "provider"
    ? createSource(settings)
    : new GameLogSource({ ...(logPath && { path: logPath }), ...(accounts && { accounts }) });
}

function setDemo(on: boolean): void {
  demo = on;
  if (demo) monitor.setSource(new DemoSource(language()));
  // The log of the game only gives the MMR: the alerts can still come from a program.
  else monitor.setSource(createChosenSource(), modeOf(settings) === "automatic" ? createSource(settings) : null);
}

async function loadEmblems(): Promise<void> {
  const directory = usedEmblems;
  const opened = await openEmblemFolder(directory);
  // Another folder was chosen in the meantime.
  if (usedEmblems !== directory) return;
  folder = opened;
  monitor.setEmblems(opened.ok ? opened.emblems : null);
  sendEmblems(opened);
}

async function loadIntro(): Promise<void> {
  const picture = await intro.setSettings(settings.intro ?? {});
  if (picture !== undefined) sendPicture(picture);
}

function apply(next: Settings): void {
  settings = next;
  void loadIntro();
  monitor.setView(next.view === "condensed" ? 0 : Math.max(3, next.sessionSeconds || SESSION_SECONDS));
  monitor.setNames({ streamer: next.streamerName, points: next.pointsName });
  const directory = next.emblemFolder || OWN_EMBLEMS;
  if (directory !== usedEmblems) {
    usedEmblems = directory;
    void loadEmblems();
  }
  const wanted = sourceKey(next);
  if (wanted !== usedSource) {
    usedSource = wanted;
    // Another source ends the demo.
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
      void defaultLogPath().then(sendLogPath);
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
      void checkProvider(payload.settings, undefined, modeOf(payload.settings) === "automatic").then(sendTest);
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
