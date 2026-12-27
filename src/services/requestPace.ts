const SPACING_MS = 600;
const CALM_MS = 60_000;
const MAX_WAIT_S = 5;

let nextAt = 0;
let pacedUntil = 0;

export const requestPace = {
  async turn(): Promise<void> {
    const now = Date.now();
    if (now >= pacedUntil) return;
    const at = Math.max(now, nextAt);
    nextAt = at + SPACING_MS;
    if (at > now) await new Promise<void>((resolve) => { setTimeout(resolve, at - now); });
  },
  slowDown(retryAfter: unknown): boolean {
    if (typeof retryAfter !== 'number' || retryAfter > MAX_WAIT_S) return false;
    const now = Date.now();
    pacedUntil = now + CALM_MS;
    nextAt = Math.max(nextAt, now + retryAfter * 1000);
    return true;
  },
  reset() { nextAt = 0; pacedUntil = 0; },
};
