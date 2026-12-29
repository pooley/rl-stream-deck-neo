import { listSounds } from "./folder.ts";
import { ObsConnection, ObsError, prepareSource, sourceName, type ObsProblem, type ObsSettings } from "./obs.ts";

export type SfxProblem = ObsProblem | "no-folder" | "bad-folder" | "empty-folder";
export type SfxCheck = { ok: true; sounds: number } | { ok: false; reason: SfxProblem };

/** Everything a press needs, without playing anything: OBS first, then the folder of the key. */
export async function checkSfx(obs: ObsSettings, folder: string | undefined): Promise<SfxCheck> {
  let connection: ObsConnection | undefined;
  try {
    connection = await ObsConnection.open(obs, () => {}, () => {});
    await prepareSource(connection, sourceName(obs));
  } catch (error) {
    if (error instanceof ObsError) return { ok: false, reason: error.reason };
    throw error;
  } finally {
    connection?.close();
  }
  if (!folder) return { ok: false, reason: "no-folder" };
  const sounds = await listSounds(folder).catch(() => null);
  if (!sounds) return { ok: false, reason: "bad-folder" };
  return sounds.length ? { ok: true, sounds: sounds.length } : { ok: false, reason: "empty-folder" };
}
