import { describe, expect, it } from "vitest";
import type { Delivery } from "@/lib/mock-data/deliveries";
import { filterHistory, historyOutcome, historySummary } from "./historyView";

const T = 1_800_000_000_000;
function d(id: string, status: Delivery["status"], over: Partial<Delivery> = {}): Delivery {
  return {
    id,
    orderGroupId: `g-${id}`,
    riderId: "r1",
    status,
    feeGHS: 20,
    riderPayGHS: 15,
    codAmountGHS: 0,
    declinedBy: [],
    history: [{ status, at: T }],
    ...over,
  } as Delivery;
}

describe("historyOutcome", () => {
  it("gives one word per way a delivery can end", () => {
    expect(historyOutcome(d("a", "delivered"))).toBe("Delivered");
    expect(historyOutcome(d("b", "returned"))).toBe("Returned");
    expect(historyOutcome(d("c", "cancelled"))).toBe("Cancelled");
    expect(historyOutcome(d("e", "failed"))).toBe("Failed");
  });
});

describe("filterHistory", () => {
  const list = [d("a", "delivered"), d("b", "failed"), d("c", "cancelled"), d("e", "delivered")];
  it("keeps all, only delivered, or only the rest", () => {
    expect(filterHistory(list, "all")).toHaveLength(4);
    expect(filterHistory(list, "delivered").map((x) => x.id)).toEqual(["a", "e"]);
    expect(filterHistory(list, "not_delivered").map((x) => x.id)).toEqual(["b", "c"]);
  });
});

describe("historySummary", () => {
  it("counts deliveries and adds up what was earned, half fees included", () => {
    const s = historySummary([d("a", "delivered"), d("b", "delivered"), d("c", "failed"), d("e", "cancelled")]);
    expect(s).toMatchObject({ total: 4, delivered: 2, notDelivered: 2 });
    expect(s.earnedGHS).toBeGreaterThanOrEqual(30); // two full deliveries at GHS 15, plus any half fee
  });
  it("is all zeros for nothing", () => {
    expect(historySummary([])).toEqual({ total: 0, delivered: 0, notDelivered: 0, earnedGHS: 0 });
  });
});
