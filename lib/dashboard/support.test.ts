import { describe, expect, it } from "vitest";
import { buildQueue, orderHref, searchOrders } from "./support";
import type { Order } from "@/lib/mock-data/orders";
import type { Dispute } from "@/lib/mock-data/disputes";

const orders = [
  {
    id: "o1",
    buyerPhone: "+233501234567",
    groups: [{ id: "o1-g1", sellerName: "Ama's Fashion House", items: [{ itemName: "Dress" }] }],
  },
] as unknown as Order[];

const dispute = (id: string, createdAt: number) =>
  ({ id, orderGroupId: id, sellerName: "Ama", status: "open", reason: "not_received", createdAt }) as unknown as Dispute;

describe("support desk", () => {
  it("puts the longest waiting problem first", () => {
    const q = buildQueue({ deliveries: [], entries: [], refunds: [], disputes: [dispute("new", 2000), dispute("old", 1000)] }, 5000);
    expect(q.map((i) => i.groupId)).toEqual(["old", "new"]);
  });

  it("finds an order by local phone, order number, seller or item", () => {
    for (const q of ["0501234567", "+233 50 123 4567", "o1-g1", "ama's", "dress"]) expect(searchOrders(orders, q)).toHaveLength(1);
    expect(searchOrders(orders, "0249999999")).toHaveLength(0);
    expect(searchOrders(orders, "a")).toHaveLength(0);
  });

  it("links to the order screen", () => {
    expect(orderHref("o1-g1")).toBe("/grappdashboard/orders/o1-g1");
  });
});
