import { describe, expect, it } from "vitest";
import { buildCustomers, buildQueue, orderHref, searchOrders } from "./support";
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

  it("groups one buyer's orders under one phone, whatever its format", () => {
    const item = { itemName: "Dress", priceGHS: 50, quantity: 2 };
    const make = (id: string, buyerPhone: string, status: string) => ({ id, buyerPhone, groups: [{ id, status, items: [item] }] });
    const list = buildCustomers([make("a", "+233501234567", "delivered"), make("b", "0501234567", "cancelled")] as unknown as Order[]);
    expect(list).toHaveLength(1);
    expect(list[0].orders).toHaveLength(2);
    expect(list[0].totalGHS).toBe(100);
  });

  it("lists a named guest order by itself and leaves out a nameless one", () => {
    const guest = (id: string, name?: string) => ({ id, deliveryDetails: name ? { name } : undefined, groups: [] });
    const list = buildCustomers([guest("a", "Efua"), guest("b", "Efua"), guest("c")] as unknown as Order[]);
    expect(list.map((c) => [c.name, c.phone])).toEqual([["Efua", ""], ["Efua", ""]]);
  });

  it("links to the order screen", () => {
    expect(orderHref("o1-g1")).toBe("/grappdashboard/orders/o1-g1");
  });
});
