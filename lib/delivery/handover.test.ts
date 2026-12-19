import { describe, expect, it } from "vitest";
import { MIN_CALL_ATTEMPTS, WAIT_MINUTES, arrivedAtDropoff, callAttemptsSinceArrival, countdownText, unreachableNote, unreachableStatus } from "./handover";

const T = 1_800_000_000_000;
const MIN = 60_000;
type D = Parameters<typeof unreachableStatus>[0];
const atDoor = (callAttempts: number[] = [], at = T): D => ({
  history: [
    { status: "out_for_delivery", at: at - 5 * MIN },
    { status: "at_dropoff", at },
  ],
  callAttempts,
});

describe("arrival", () => {
  it("is when the rider reached the drop-off, or null", () => {
    expect(arrivedAtDropoff(atDoor())).toBe(T);
    expect(arrivedAtDropoff({ history: [{ status: "out_for_delivery", at: T }] })).toBeNull();
  });
  it("counts only calls made after arriving", () => {
    expect(callAttemptsSinceArrival(atDoor([T - MIN, T + MIN, T + 2 * MIN]))).toBe(2);
  });
});

describe("unreachableStatus", () => {
  it("is not allowed before arriving", () => {
    expect(unreachableStatus({ history: [], callAttempts: [] }, T).allowed).toBe(false);
  });
  it("needs both the wait and the calls", () => {
    const calls = [T + MIN, T + 2 * MIN];
    expect(unreachableStatus(atDoor(calls), T + 3 * MIN)).toEqual({ allowed: false, waitLeftMs: (WAIT_MINUTES - 3) * MIN, callsLeft: 0 });
    expect(unreachableStatus(atDoor([T + MIN]), T + (WAIT_MINUTES + 1) * MIN)).toEqual({ allowed: false, waitLeftMs: 0, callsLeft: MIN_CALL_ATTEMPTS - 1 });
    expect(unreachableStatus(atDoor(calls), T + WAIT_MINUTES * MIN).allowed).toBe(true);
  });
});

describe("wording", () => {
  it("shows a countdown as m:ss", () => {
    expect(countdownText(9 * MIN + 5000)).toBe("9:05");
    expect(countdownText(0)).toBe("0:00");
    expect(countdownText(-5)).toBe("0:00");
  });
  it("notes how long they waited and how many calls", () => {
    expect(unreachableNote(atDoor([T + MIN, T + 2 * MIN]), T + 11 * MIN)).toBe("Waited 11 min, 2 call attempts from the app");
    expect(unreachableNote(atDoor([T + MIN]), T + 10 * MIN)).toBe("Waited 10 min, 1 call attempt from the app");
  });
});
