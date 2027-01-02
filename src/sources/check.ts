import { parseExtras, parseSnapshot } from "../protocol/snapshot.ts";
import { createSource, type SourceSettings } from "./create.ts";
import type { SourceProblem } from "./source.ts";

export type ProviderCheck =
  | { ok: true; account: string; playlist: string; mmr: number | null }
  /** Asked for alerts only. */
  | { ok: true; alertsOnly: true }
  /** `silent`: nothing came in time. `invalid`: something came, but not a usable message. */
  | { ok: false; reason: SourceProblem | "bad-address" | "silent" | "invalid"; detail: string | null };

/**
 * Connects once, apart from the connection in use, and waits for the first message.
 * @param alertsOnly the MMR comes from elsewhere
 */
export function checkProvider(settings: SourceSettings, timeout = 5_000, alertsOnly = false): Promise<ProviderCheck> {
  const source = createSource(settings);
  if (!source) return Promise.resolve({ ok: false, reason: "bad-address", detail: null });
  return new Promise((resolve) => {
    const finish = (result: ProviderCheck): void => {
      clearTimeout(timer);
      source.stop();
      resolve(result);
    };
    const timer = setTimeout(() => finish({ ok: false, reason: "silent", detail: null }), timeout);
    source.start({
      onMessage: (text) => {
        if (alertsOnly) {
          const result = parseExtras(text);
          return finish(result.ok ? { ok: true, alertsOnly } : { ok: false, reason: "invalid", detail: result.message });
        }
        const result = parseSnapshot(text);
        if (!result.ok) return finish({ ok: false, reason: "invalid", detail: result.message });
        const { account, playlist, mmr } = result.snapshot;
        finish({ ok: true, account, playlist, mmr });
      },
      onDown: () => finish({ ok: false, reason: "unreachable", detail: null }),
      onFailure: (reason, detail) => finish({ ok: false, reason, detail: detail ?? null }),
    });
  });
}
