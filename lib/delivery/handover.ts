import type { Delivery } from "@/lib/mock-data/deliveries";

// The handover safeguards (ROADMAP.md §16 phase 7-B13), as pure rules.
//
// 1. A PICKUP CODE: the seller holds it, the rider must enter it to take the parcel, so nobody can
//    "pick up" a parcel they were not handed. Same lock as the delivery code (OTP_MAX_ATTEMPTS).
// 2. WAIT BEFORE "CUSTOMER NOT AVAILABLE": a rider who has arrived must wait and try to call
//    before they may give up. Without this, a rider could skip a long trip, report "customer not
//    available" at once and still be paid half the fee. Wrong address and "customer refused"
//    stay immediate: they do not depend on the customer answering.
//
// Prototype limit: tapping Call proves an attempt, not that the phone rang; that needs the
// backend's call records. These rules are held in the browser like the rest of the store.

export const WAIT_MINUTES = 10;
export const MIN_CALL_ATTEMPTS = 2;
const MIN = 60_000;

// When the rider arrived at the drop-off, or null if they have not.
export function arrivedAtDropoff(d: Pick<Delivery, "history">): number | null {
  for (let i = d.history.length - 1; i >= 0; i--) {
    if (d.history[i].status === "at_dropoff") return d.history[i].at;
  }
  return null;
}

export function callAttemptsSinceArrival(d: Pick<Delivery, "history" | "callAttempts">): number {
  const arrived = arrivedAtDropoff(d);
  if (arrived === null) return 0;
  return (d.callAttempts ?? []).filter((t) => t >= arrived).length;
}

export type UnreachableStatus = {
  allowed: boolean;
  waitLeftMs: number; // 0 when the wait is over
  callsLeft: number; // 0 when enough calls were tried
};

export function unreachableStatus(d: Pick<Delivery, "history" | "callAttempts">, nowMs: number): UnreachableStatus {
  const arrived = arrivedAtDropoff(d);
  if (arrived === null) return { allowed: false, waitLeftMs: WAIT_MINUTES * MIN, callsLeft: MIN_CALL_ATTEMPTS };
  const waitLeftMs = Math.max(0, arrived + WAIT_MINUTES * MIN - nowMs);
  const callsLeft = Math.max(0, MIN_CALL_ATTEMPTS - callAttemptsSinceArrival(d));
  return { allowed: waitLeftMs === 0 && callsLeft === 0, waitLeftMs, callsLeft };
}

// "9:41" style countdown.
export function countdownText(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

// Written into the delivery's history when "customer not available" is reported, so support can see what was tried.
export function unreachableNote(d: Pick<Delivery, "history" | "callAttempts">, nowMs: number): string {
  const arrived = arrivedAtDropoff(d);
  const waited = arrived === null ? 0 : Math.floor((nowMs - arrived) / MIN);
  const calls = callAttemptsSinceArrival(d);
  return `Waited ${waited} min, ${calls} call ${calls === 1 ? "attempt" : "attempts"} from the app`;
}
