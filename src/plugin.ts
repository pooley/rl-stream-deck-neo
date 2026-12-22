import streamDeck from "@elgato/streamdeck";
import { InfobarAction } from "./actions/infobar.ts";
import { openEmblemFolder } from "./emblems/folder.ts";
import type { Source } from "./sources/source.ts";
import { WebSocketSource } from "./sources/websocket.ts";
import { Monitor } from "./state/monitor.ts";

/** Shared by every action. Global settings are not part of exported profiles, so the token stays private. */
type Settings = {
  /** Address of the provider, ws:// or wss://. */
  url?: string;
  token?: string;
  emblemFolder?: string;
};

const monitor: Monitor = new Monitor(() => infobar.refresh());
const infobar = new InfobarAction(() => monitor.display);
let current: Settings = {};

function createSource({ url, token }: Settings): Source | null {
  if (!url) return null;
  if (!URL.canParse(url) || !/^wss?:$/.test(new URL(url).protocol)) {
    streamDeck.logger.warn("The provider address must start with ws:// or wss://");
    return null;
  }
  const address = new URL(url);
  address.hash = "";
  return new WebSocketSource(address.href, token ? { token } : {});
}

async function loadEmblems(directory: string | undefined): Promise<void> {
  const folder = directory ? await openEmblemFolder(directory) : null;
  if (current.emblemFolder !== directory) return;
  if (folder && !folder.ok) streamDeck.logger.warn(`Emblem folder: ${folder.error}`);
  monitor.setEmblems(folder?.ok ? folder.emblems : null);
}

function apply(settings: Settings): void {
  const previous = current;
  current = settings;
  if (settings.emblemFolder !== previous.emblemFolder) void loadEmblems(settings.emblemFolder);
  if (settings.url !== previous.url || settings.token !== previous.token) {
    monitor.setSource(createSource(settings));
  }
}

streamDeck.actions.registerAction(infobar);
streamDeck.settings.onDidReceiveGlobalSettings<Settings>(({ settings }) => apply(settings));
await streamDeck.connect();
apply(await streamDeck.settings.getGlobalSettings<Settings>());
