import { describe, it, expect } from "vitest";
import { activeGroups, activeStatusText } from "./active";
import type { Order, OrderGroup, OrderStatus } from "@/lib/mock-data/orders";

const group = (id: string, status: OrderStatus): OrderGroup => ({
  id,
  sellerId: "s1",
  sellerName: "Ama's",
  items: [{ productId: "p1", itemName: "Dress", priceGHS: 100, quantity: 1 }],
  paymentMethod: "cash_on_delivery",
  status,
  history: [],
});
const order = (id: string, ...groups: OrderGroup[]): Order => ({ id, groups });

describe("active orders", () => {
  it("leaves out delivered and cancelled ones", () => {
    const orders = [order("o1", group("g1", "delivered"), group("g2", "cancelled"), group("g3", "preparing"))];
    expect(activeGroups(orders).map((g) => g.id)).toEqual(["g3"]);
  });
  it("keeps the order they are given in (newest first)", () => {
    const orders = [order("o2", group("g2", "out_for_delivery")), order("o1", group("g1", "awaiting_confirmation"))];
    expect(activeGroups(orders).map((g) => g.id)).toEqual(["g2", "g1"]);
  });
  it("is empty when nothing is on the way", () => {
    expect(activeGroups([order("o1", group("g1", "delivered"))])).toEqual([]);
    expect(activeGroups([])).toEqual([]);
  });
});

describe("status in plain words", () => {
  it("says something sensible for every status that is still active", () => {
    const active: OrderStatus[] = [
      "awaiting_confirmation",
      "ready_to_pack",
      "preparing",
      "ready_for_pickup",
      "rider_assigned",
      "out_for_delivery",
    ];
    for (const status of active) expect(activeStatusText(status)).not.toBe("In progress");
    expect(activeStatusText("out_for_delivery")).toBe("On its way to you");
  });
});
