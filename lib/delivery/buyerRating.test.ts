import { describe, expect, it } from "vitest";
import type { Delivery } from "@/lib/mock-data/deliveries";
import { BUYER_RATING_WINDOW_HOURS, buyerRatingProblem, buyerRatingSummary, canRateBuyer } from "./buyerRating";

const T = 1_800_000_000_000;
const HOUR = 3_600_000;
function d(over: Partial<Delivery> = {}): Delivery {
  return { id: "d1", orderGroupId: "g1", customerPhone: "+233501234567", riderId: "r1", status: "delivered", createdAt: T - HOUR, history: [{ status: "delivered", at: T }], declinedBy: [], ...over } as Delivery;
}

describe("canRateBuyer", () => {
  it("allows a delivered job, once, within 24 hours", () => {
    expect(canRateBuyer(d(), T + HOUR).ok).toBe(true);
    expect(canRateBuyer(d(), T + BUYER_RATING_WINDOW_HOURS * HOUR + 1)).toEqual({ ok: false, reason: "too_late" });
    expect(canRateBuyer(d({ buyerRating: { stars: 5, tags: [], at: T } }), T)).toEqual({ ok: false, reason: "already_rated" });
  });
  it("not while the job is still going", () => {
    expect(canRateBuyer(d({ status: "at_dropoff" }), T)).toEqual({ ok: false, reason: "not_finished" });
  });
  it("allows a failed job only when the buyer was the cause", () => {
    for (const failureReason of ["customer_unavailable", "customer_refused", "wrong_address"] as const) {
      expect(canRateBuyer(d({ status: "returned", failureReason }), T).ok).toBe(true);
    }
    expect(canRateBuyer(d({ status: "returned", failureReason: "item_damaged" as never }), T)).toEqual({ ok: false, reason: "not_buyers_fault" });
    expect(canRateBuyer(d({ status: "cancelled" }), T).ok).toBe(false);
  });
});

describe("buyerRatingProblem", () => {
  it("needs 1 to 5 whole stars and listed reasons", () => {
    expect(buyerRatingProblem(5, [])).toBeNull();
    expect(buyerRatingProblem(0, [])).not.toBeNull();
    expect(buyerRatingProblem(3.5, [])).not.toBeNull();
    expect(buyerRatingProblem(4, ["made_up" as never])).not.toBeNull();
  });
  it("a low rating must give a reason", () => {
    expect(buyerRatingProblem(2, [])).toMatch(/reason/);
    expect(buyerRatingProblem(1, ["rude"])).toBeNull();
    expect(buyerRatingProblem(3, [])).toBeNull();
  });
});

describe("buyerRatingSummary", () => {
  const rated = (id: string, phone: string, stars: number) => d({ id, customerPhone: phone, buyerRating: { stars, tags: [], at: T } });
  it("shows no average until there are 3 ratings", () => {
    expect(buyerRatingSummary([rated("a", "x", 5), rated("b", "x", 1)], "x")).toEqual({ average: null, count: 2 });
  });
  it("averages one buyer's ratings to one decimal and ignores other buyers", () => {
    const list = [rated("a", "x", 5), rated("b", "x", 4), rated("c", "x", 4), rated("e", "y", 1)];
    expect(buyerRatingSummary(list, "x")).toEqual({ average: 4.3, count: 3 });
    expect(buyerRatingSummary(list, "nobody")).toEqual({ average: null, count: 0 });
  });
});
