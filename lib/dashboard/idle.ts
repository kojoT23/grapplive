// Staff tablets can be shared and left on a desk, so the dashboard signs staff out after a quiet
// spell. Pure functions so the rule can be tested without a clock or a screen.

export const IDLE_LIMIT_MS = 15 * 60 * 1000;

export function idleRemainingMs(lastActiveMs: number, nowMs: number, limitMs: number = IDLE_LIMIT_MS): number {
  const quiet = Math.max(0, nowMs - lastActiveMs);
  return Math.max(0, limitMs - quiet);
}

export function formatCountdown(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
