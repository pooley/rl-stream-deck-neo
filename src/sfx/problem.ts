import type { Drawing } from "../keys/problem.ts";
import type { SfxProblem } from "./check.ts";

/** What the key shows for each reason. */
export const SFX_DRAWINGS: Record<SfxProblem, Drawing> = {
  "no-folder": "no-folder",
  "bad-folder": "bad-folder",
  "empty-folder": "no-sound",
  "bad-address": "obs-address",
  unreachable: "obs-closed",
  password: "password",
  "no-source": "no-source",
  "not-in-scene": "not-in-scene",
  "not-media": "not-a-media",
  refused: "refused",
};
