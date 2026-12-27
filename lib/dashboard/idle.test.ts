import { describe, expect, it } from "vitest";
import { IDLE_LIMIT_MS, formatCountdown, idleRemainingMs } from "./idle";

describe("idle sign-out", () => {
  it("starts with the full limit and counts down while nobody touches the screen", () => {
    expect(idleRemainingMs(1000, 1000)).toBe(IDLE_LIMIT_MS);
    expect(idleRemainingMs(0, 5 * 60 * 1000)).toBe(IDLE_LIMIT_MS - 5 * 60 * 1000);
  });

  it("reaches zero at the limit and stays at zero", () => {
    expect(idleRemainingMs(0, IDLE_LIMIT_MS)).toBe(0);
    expect(idleRemainingMs(0, IDLE_LIMIT_MS * 3)).toBe(0);
  });

  it("never goes above the limit if the clock moves backwards", () => {
    expect(idleRemainingMs(10_000, 5_000)).toBe(IDLE_LIMIT_MS);
  });

  it("uses a custom limit", () => {
    expect(idleRemainingMs(0, 30_000, 60_000)).toBe(30_000);
  });

  it("shows minutes and seconds, rounding a part second up", () => {
    expect(formatCountdown(252_000)).toBe("4:12");
    expect(formatCountdown(IDLE_LIMIT_MS)).toBe("15:00");
    expect(formatCountdown(999)).toBe("0:01");
    expect(formatCountdown(0)).toBe("0:00");
    expect(formatCountdown(-5)).toBe("0:00");
  });
});
