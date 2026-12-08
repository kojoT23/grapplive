import { describe, it, expect } from "vitest";
import { postedLabel, timeLeftLabel, whenLabel } from "./time";

const MIN = 60_000;
const HOUR = 60 * MIN;

describe("timeLeftLabel", () => {
  it("counts down in minutes, then hours", () => {
    expect(timeLeftLabel(0)).toBe("Ended");
    expect(timeLeftLabel(-5)).toBe("Ended");
    expect(timeLeftLabel(30 * 1000)).toBe("1m left");
    expect(timeLeftLabel(45 * MIN)).toBe("45m left");
    expect(timeLeftLabel(HOUR)).toBe("1h left");
    expect(timeLeftLabel(21 * HOUR + 10 * MIN)).toBe("21h left");
  });
});

describe("postedLabel", () => {
  const now = new Date("2026-12-08T12:00:00").getTime();
  it("says how long ago, in the smallest useful unit", () => {
    expect(postedLabel(now - 10_000, now)).toBe("Just now");
    expect(postedLabel(now - 5 * MIN, now)).toBe("5m ago");
    expect(postedLabel(now - 3 * HOUR, now)).toBe("3h ago");
    expect(postedLabel(now - 2 * 24 * HOUR, now)).toBe("2d ago");
  });
  it("gives a date after a week", () => {
    expect(postedLabel(now - 30 * 24 * HOUR, now).length).toBeGreaterThan(0);
    expect(postedLabel(now - 30 * 24 * HOUR, now)).not.toMatch(/ago/);
  });
});

describe("whenLabel", () => {
  const now = new Date("2026-12-08T12:00:00").getTime();
  it("says Today and Tomorrow for the next two days", () => {
    expect(whenLabel(new Date("2026-12-08T20:00:00").getTime(), now)).toMatch(/^Today /);
    expect(whenLabel(new Date("2026-12-09T09:30:00").getTime(), now)).toMatch(/^Tomorrow /);
  });
  it("names the weekday after that", () => {
    const label = whenLabel(new Date("2026-12-11T20:00:00").getTime(), now);
    expect(label).not.toMatch(/^(Today|Tomorrow)/);
    expect(label.length).toBeGreaterThan(5);
  });
});
