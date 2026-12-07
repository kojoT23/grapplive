import { describe, it, expect } from "vitest";
import {
  LATE_GRACE_MINUTES,
  STALE_MINUTES,
  deliverySummary,
  etaLine,
  staleLine,
  statusHeadline,
  updatedAgoText,
} from "./statusText";
import { deliveryStatusLabels, type Delivery, type DeliveryStatus } from "@/lib/mock-data/deliveries";
import { opsStatusLabels } from "./ops";

const MIN = 60_000;
const T0 = new Date(2026, 10, 10, 12, 0).getTime(); // the rider set off
const ETA = 30; // minutes

function delivery(over: Partial<Delivery> = {}, lastChangeMinutesAfterSetOff = 0): Delivery {
  return {
    id: "d1",
    orderGroupId: "g1",
    sellerId: "s1",
    sellerName: "Ama's Fashion House",
    pickupArea: "Osu",
    dropoffArea: "East Legon",
    customerPhone: "+233501112223",
    pickupKm: 1,
    dropoffKm: 4,
    feeGHS: 15,
    etaMinutes: ETA,
    codAmountGHS: 0,
    status: "out_for_delivery",
    riderId: "r1",
    riderName: "Kojo",
    otp: "4821",
    otpAttempts: 0,
    declinedBy: [],
    offerSeenAt: {},
    createdAt: T0 - 5 * MIN,
    history: [
      { status: "offered", at: T0 - 5 * MIN, by: "system" },
      { status: "heading_to_pickup", at: T0, by: "rider" },
      ...(lastChangeMinutesAfterSetOff > 0 ? [{ status: "out_for_delivery" as DeliveryStatus, at: T0 + lastChangeMinutesAfterSetOff * MIN, by: "rider" as const }] : []),
    ],
    ...over,
  };
}
const at = (minutesAfterSetOff: number) => T0 + minutesAfterSetOff * MIN;

describe("who reads it gets their own wording", () => {
  it("keeps the buyer's labels exactly as they were", () => {
    for (const s of Object.keys(deliveryStatusLabels) as DeliveryStatus[]) expect(statusHeadline(s, "buyer")).toBe(deliveryStatusLabels[s]);
  });
  it("speaks to the seller from their end (the rider comes TO them first)", () => {
    expect(statusHeadline("heading_to_pickup", "seller")).toBe("Rider is on the way to collect it");
    expect(statusHeadline("at_pickup", "seller")).toBe("Rider is at your shop");
    expect(statusHeadline("out_for_delivery", "seller")).toBe("On the way to the customer");
    expect(statusHeadline("returning", "seller")).toMatch(/back to you/);
    expect(statusHeadline("out_for_delivery", "seller")).not.toMatch(/to you$/);
  });
  it("gives staff the short Ops names", () => {
    for (const s of Object.keys(opsStatusLabels) as DeliveryStatus[]) expect(statusHeadline(s, "staff")).toBe(opsStatusLabels[s]);
  });
  it("has a seller wording for every status", () => {
    for (const s of Object.keys(deliveryStatusLabels) as DeliveryStatus[]) expect(statusHeadline(s, "seller").length).toBeGreaterThan(3);
  });
});

describe("how long ago it changed", () => {
  it("says just now, minutes, hours and days", () => {
    expect(updatedAgoText(at(0), at(0))).toBe("Updated just now");
    expect(updatedAgoText(at(0), at(0) + 59_000)).toBe("Updated just now");
    expect(updatedAgoText(at(0), at(4))).toBe("Updated 4 min ago");
    expect(updatedAgoText(at(0), at(59))).toBe("Updated 59 min ago");
    expect(updatedAgoText(at(0), at(60))).toBe("Updated 1 h ago");
    expect(updatedAgoText(at(0), at(60 * 5 + 20))).toBe("Updated 5 h ago");
    expect(updatedAgoText(at(0), at(60 * 24))).toBe("Updated 1 day ago");
    expect(updatedAgoText(at(0), at(60 * 24 * 3))).toBe("Updated 3 days ago");
  });
  it("never goes negative if a clock is a little behind", () => {
    expect(updatedAgoText(at(5), at(4))).toBe("Updated just now");
  });
  it("says nothing without a real clock or a time", () => {
    expect(updatedAgoText(at(0), 0)).toBeNull();
    expect(updatedAgoText(undefined, at(4))).toBeNull();
  });
});

describe("the estimated arrival", () => {
  it("counts down for the buyer, in whole minutes rounded up", () => {
    expect(etaLine(delivery(), "buyer", at(0))?.text).toBe("Estimated arrival in about 30 min");
    expect(etaLine(delivery(), "buyer", at(10))?.text).toBe("Estimated arrival in about 20 min");
    expect(etaLine(delivery(), "buyer", at(10) + 1000)?.text).toBe("Estimated arrival in about 20 min");
    expect(etaLine(delivery(), "buyer", at(29) + 30_000)?.text).toBe("Estimated arrival in about 1 min");
  });
  it("says the same thing in the seller's and staff's words", () => {
    expect(etaLine(delivery(), "seller", at(10))?.text).toBe("About 20 min until it reaches the customer");
    expect(etaLine(delivery(), "staff", at(10))?.text).toBe("ETA in about 20 min");
  });
  it("says it is due once the estimate is reached, for a few minutes", () => {
    expect(etaLine(delivery(), "buyer", at(ETA))).toEqual({ tone: "normal", text: "Arriving any moment now" });
    expect(etaLine(delivery(), "buyer", at(ETA + LATE_GRACE_MINUTES - 1))).toEqual({ tone: "normal", text: "Arriving any moment now" });
    expect(etaLine(delivery(), "seller", at(ETA))?.text).toBe("Due at the customer about now");
    expect(etaLine(delivery(), "staff", at(ETA))?.text).toBe("ETA reached");
  });
  it("then says plainly that it is late, instead of 'any moment now' for ever", () => {
    const buyer = etaLine(delivery(), "buyer", at(ETA + 25));
    expect(buyer?.tone).toBe("late");
    expect(buyer?.text).toBe("Taking longer than expected (25 min past the estimate). You can call your rider.");
    expect(etaLine(delivery(), "seller", at(ETA + LATE_GRACE_MINUTES))).toEqual({ tone: "late", text: "10 min past the estimate" });
    expect(etaLine(delivery(), "staff", at(ETA + 90))?.text).toBe("ETA passed 90 min ago");
  });
  it("tells everyone when the rider has arrived", () => {
    const d = delivery({ status: "at_dropoff" });
    expect(etaLine(d, "buyer", at(20))?.text).toBe("Your rider has arrived");
    expect(etaLine(d, "seller", at(20))?.text).toBe("Rider is at the customer");
    expect(etaLine(d, "staff", at(20))?.text).toBe("Rider is at the customer");
  });
  it("has no estimate where an estimate makes no sense", () => {
    for (const status of ["offered", "scheduled", "delivered", "failed", "returning", "returned", "cancelled"] as DeliveryStatus[]) {
      expect(etaLine(delivery({ status }), "buyer", at(5)), status).toBeNull();
    }
  });
  it("has no estimate before the rider has set off, or without a real clock", () => {
    expect(etaLine(delivery({ history: [{ status: "offered", at: T0, by: "system" }], status: "heading_to_pickup" }), "buyer", at(5))).toBeNull();
    expect(etaLine(delivery(), "buyer", 0)).toBeNull();
  });
  it("counts from the LATEST time the rider set off (a job handed back and taken again)", () => {
    const d = delivery({
      history: [
        { status: "heading_to_pickup", at: T0, by: "rider" },
        { status: "offered", at: at(5), by: "rider" },
        { status: "heading_to_pickup", at: at(40), by: "rider" },
      ],
    });
    expect(etaLine(d, "buyer", at(50))?.text).toBe("Estimated arrival in about 20 min");
  });
});

describe("no news", () => {
  it("only speaks up when a rider on a job has been quiet for a while", () => {
    expect(staleLine(delivery(), "buyer", at(STALE_MINUTES - 1))).toBeNull();
    expect(staleLine(delivery(), "buyer", at(STALE_MINUTES))).toBe("No update for 30 min. You can call your rider.");
    expect(staleLine(delivery(), "seller", at(45))).toBe("No update from the rider for 45 min.");
    expect(staleLine(delivery(), "staff", at(45))).toBe("No status change for 45 min");
  });
  it("counts from the last change, not from setting off", () => {
    expect(staleLine(delivery({}, 20), "buyer", at(40))).toBeNull(); // changed 20 min ago
    expect(staleLine(delivery({}, 20), "buyer", at(55))).toBe("No update for 35 min. You can call your rider.");
  });
  it("stays quiet for a delivery that isn't on the road, or with no clock", () => {
    for (const status of ["offered", "scheduled", "at_dropoff", "delivered", "returning", "cancelled"] as DeliveryStatus[]) {
      expect(staleLine(delivery({ status }), "buyer", at(300)), status).toBeNull();
    }
    expect(staleLine(delivery(), "buyer", 0)).toBeNull();
  });
});

describe("the whole summary", () => {
  it("puts it together for a delivery on the road", () => {
    expect(deliverySummary(delivery({}, 5), "buyer", at(12))).toEqual({
      headline: "On the way to you",
      eta: { tone: "normal", text: "Estimated arrival in about 18 min" },
      updated: "Updated 7 min ago",
      stale: null,
    });
  });
  it("tells a buyer they can call their rider once, not twice, when it is both late and quiet", () => {
    const both = deliverySummary(delivery(), "buyer", at(ETA + 25));
    expect(both.eta?.text).toContain("You can call your rider.");
    expect(both.stale).toBe("No update for 55 min.");
    // quiet but not late yet: the quiet message carries the suggestion itself
    const quietOnly = deliverySummary(delivery({ etaMinutes: 90 }), "buyer", at(40));
    expect(quietOnly.eta?.tone).toBe("normal");
    expect(quietOnly.stale).toBe("No update for 40 min. You can call your rider.");
  });
  it("shows no 'updated' line once the job is over or before a rider has it", () => {
    expect(deliverySummary(delivery({ status: "delivered" }), "buyer", at(20)).updated).toBeNull();
    expect(deliverySummary(delivery({ status: "offered" }), "buyer", at(20)).updated).toBeNull();
  });
  it("reads differently for a seller and for staff", () => {
    const seller = deliverySummary(delivery({}, 5), "seller", at(12));
    expect(seller.headline).toBe("On the way to the customer");
    expect(seller.eta?.text).toBe("About 18 min until it reaches the customer");
    const staff = deliverySummary(delivery({}, 5), "staff", at(60));
    expect(staff.headline).toBe("Out for delivery");
    expect(staff.eta).toEqual({ tone: "late", text: "ETA passed 30 min ago" });
    expect(staff.stale).toBe("No status change for 55 min");
  });
});
