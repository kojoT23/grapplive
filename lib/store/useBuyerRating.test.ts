import { beforeEach, describe, expect, it } from "vitest";
import { useDeliveryStore } from "./useDeliveryStore";
import { BUYER_RATING_WINDOW_HOURS } from "@/lib/delivery/buyerRating";
import type { Delivery } from "@/lib/mock-data/deliveries";

const T = 1_800_000_000_000;
const HOUR = 3_600_000;
const store = () => useDeliveryStore.getState();
const get = () => store().deliveries[0];

function seed(over: Partial<Delivery> = {}) {
  useDeliveryStore.setState({
    hasHydrated: true,
    deliveries: [
      { id: "d1", orderGroupId: "g1", customerPhone: "+233501234567", riderId: "r1", status: "delivered", createdAt: T - HOUR, history: [{ status: "delivered", at: T }], declinedBy: [], ...over } as Delivery,
    ],
  });
}

beforeEach(() => seed());

describe("rateBuyer", () => {
  it("saves one rating with its reasons, de-duplicated", () => {
    expect(store().rateBuyer("d1", "r1", 5, ["polite", "polite", "easy_to_reach"], T + HOUR)).toBe("ok");
    expect(get().buyerRating).toEqual({ stars: 5, tags: ["polite", "easy_to_reach"], at: T + HOUR });
  });

  it("cannot be changed or repeated", () => {
    store().rateBuyer("d1", "r1", 5, [], T + HOUR);
    expect(store().rateBuyer("d1", "r1", 1, ["rude"], T + HOUR)).toBe("already_rated");
    expect(get().buyerRating?.stars).toBe(5);
  });

  it("only the rider who did the delivery can rate", () => {
    expect(store().rateBuyer("d1", "r2", 5, [], T + HOUR)).toBe("not_rider");
    expect(store().rateBuyer("nope", "r1", 5, [], T + HOUR)).toBe("not_rider");
    expect(get().buyerRating).toBeUndefined();
  });

  it("refuses a bad rating, a late one and one for a job that was not the buyer's doing", () => {
    expect(store().rateBuyer("d1", "r1", 2, [], T + HOUR)).toBe("invalid");
    expect(store().rateBuyer("d1", "r1", 5, [], T + (BUYER_RATING_WINDOW_HOURS + 1) * HOUR)).toBe("too_late");
    seed({ status: "returned", failureReason: "item_damaged" as never });
    expect(store().rateBuyer("d1", "r1", 1, ["rude"], T + HOUR)).toBe("not_allowed");
    seed({ status: "returned", failureReason: "customer_unavailable" });
    expect(store().rateBuyer("d1", "r1", 1, ["hard_to_reach"], T + HOUR)).toBe("ok");
  });
});
