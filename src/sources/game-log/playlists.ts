import type { RankId } from "../../protocol/ranks.ts";
import { THRESHOLDS } from "./thresholds.ts";

/** Ranked playlists, with the names shown in the Infobar: 8 characters at most. */
const PLAYLISTS: Record<number, string> = {
  10: "1v1",
  11: "2v2",
  13: "3v3",
  27: "Hoops",
  28: "Rumble",
  29: "Dropshot",
  30: "Snow Day",
};

/** Null for the playlists that are not ranked, or not known. */
export const playlistName = (id: number): string | null => PLAYLISTS[id] ?? null;

/** The rank usually given to this MMR. Null in the playlists without known thresholds. */
export function estimateRank(playlist: number, mmr: number): { id: RankId; division: number | null } | null {
  const table = THRESHOLDS[playlist];
  if (!table) return null;
  const [id, starts] = table.findLast(([, [first]]) => mmr >= first!) ?? table[0]!;
  const division = Math.max(1, starts.findLastIndex((start) => mmr >= start) + 1);
  return { id, division: starts.length > 1 ? division : null };
}
