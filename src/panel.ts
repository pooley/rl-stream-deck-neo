import streamDeck from "@elgato/streamdeck";
import type { JsonObject } from "@elgato/utils";
import type { EmblemFolder } from "./emblems/folder.ts";
import type { IntroSettings } from "./intro/intro.ts";
import type { Picture } from "./intro/picture.ts";
import { RANK_IDS, shortName } from "./protocol/ranks.ts";
import type { ParseResult } from "./protocol/snapshot.ts";
import type { ObsSettings } from "./sfx/obs.ts";
import type { SfxCheck } from "./sfx/check.ts";
import type { ProviderCheck } from "./sources/check.ts";
import type { SourceProblem } from "./sources/source.ts";
import type { Link, ProgramStatus } from "./state/monitor.ts";

/** Shared by every action. Global settings are not part of exported profiles, so the token stays private. */
export type Settings = {
  /** Where the MMR comes from: the log of the game, or a provider. See `modeOf`. */
  mode?: "automatic" | "provider";
  /** Launch.log, when it is not in the Documents folder. */
  logPath?: string;
  /** "GameName = MAIN, OtherName = ALT" */
  accounts?: string;
  url?: string;
  token?: string;
  pollSeconds?: number;
  emblemFolder?: string;
  /** Everything on one page, or the MMR then the session for a moment after each match. The latter by default. */
  view?: "condensed" | "spread";
  sessionSeconds?: number;
  /** Both take the place of what the provider sends, in the activities. */
  streamerName?: string;
  pointsName?: string;
  obs?: ObsSettings;
  intro?: IntroSettings;
};

/** Before the choice existed, an address meant a provider: it still does. */
export const modeOf = ({ mode, url }: Settings): "automatic" | "provider" => mode ?? (url ? "provider" : "automatic");

export type PanelRequest =
  | { type: "ready" }
  | { type: "save"; settings: Settings }
  | { type: "demo"; on: boolean }
  | { type: "test-provider"; settings: Settings }
  /** From the panel of the SFX keys. */
  | { type: "test-obs"; obs: ObsSettings; folder?: string }
  | { type: "reload-emblems" }
  | { type: "play-intro" };

/** Everything sent to ui/settings.js, and the tests of ui/sfx.js. Does nothing when the panel is closed. */
function send(message: JsonObject): void {
  void streamDeck.ui.sendToPropertyInspector(message);
}

export function sendSettings(settings: Settings): void {
  send({ type: "settings", settings: { ...settings, mode: modeOf(settings) } });
}

/** Where the log of the game should be on this computer. */
export function sendLogPath(path: string): void {
  send({ type: "log-path", path });
}

export function sendStatus(
  link: Link | SourceProblem | "bad-address" | "demo" | "log",
  result: ParseResult | null,
  /** The program that only sends alerts, when there is one. */
  program: (Omit<ProgramStatus, "link"> & { link: Link | "bad-address" }) | null,
): void {
  const problem = result && !result.ok ? result.message : null;
  const graphHidden = Boolean(result?.ok && result.warnings.includes("history-mismatch"));
  send({ type: "status", link, problem, graphHidden, program: program && { ...program } });
}

export function sendTest(result: ProviderCheck | SfxCheck): void {
  send({ type: "test", result });
}

export function sendPicture(picture: Picture | null): void {
  send({ type: "picture", error: picture && !picture.ok ? picture.error : null, frames: picture?.ok ? picture.frames.length : 0 });
}

export function sendEmblems(folder: EmblemFolder | null): void {
  const emblems = folder?.ok
    ? RANK_IDS.map((id) => {
        const emblem = folder.emblems[id];
        return {
          id,
          name: shortName(id),
          status: emblem.status,
          file: emblem.status === "missing" ? null : emblem.file,
          image: emblem.status === "found" ? emblem.dataUri : null,
        };
      })
    : [];
  send({ type: "emblems", error: folder && !folder.ok ? folder.error : null, emblems });
}
