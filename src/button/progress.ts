/** Progress of something that lasts a known time. Knows nothing about the Stream Deck SDK. */
export type Progress = { startedAt: number; endsAt: number };

/** Times are in milliseconds since 1970, like Date.now(). Anything else is ignored. */
export function parseProgress(value: unknown): Progress | null {
  const { startedAt, endsAt } = (value ?? {}) as Record<string, unknown>;
  if (typeof startedAt !== "number" || typeof endsAt !== "number") return null;
  return Number.isFinite(startedAt) && Number.isFinite(endsAt) && endsAt > startedAt ? { startedAt, endsAt } : null;
}

/** Part already done, from 0 to 1. */
export function elapsed({ startedAt, endsAt }: Progress, now: number): number {
  return Math.min(1, Math.max(0, (now - startedAt) / (endsAt - startedAt)));
}

/** The "on" look of the key, with the seconds left and a bar that fills up. The bottom is left free for the title. */
export function progressImage(progress: Progress, now: number): string {
  const { startedAt, endsAt } = progress;
  const done = elapsed(progress, now);
  const seconds = Math.min(Math.ceil((endsAt - startedAt) / 1000), Math.max(0, Math.ceil((endsAt - now) / 1000)));
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">` +
    `<rect width="144" height="144" fill="#123d2a"/>` +
    `<text x="72" y="66" font-family="Arial, sans-serif" font-size="52" font-weight="bold" text-anchor="middle" fill="#ffffff">${seconds}</text>` +
    `<rect x="14" y="82" width="116" height="12" rx="6" fill="#0a2318"/>` +
    (done > 0 ? `<rect x="14" y="82" width="${Math.max(12, 116 * done).toFixed(1)}" height="12" rx="6" fill="#4be08a"/>` : "") +
    `</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
