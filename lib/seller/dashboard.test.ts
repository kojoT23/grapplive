import { describe, it, expect } from "vitest";
import { buildDashboardSummary, groupsForSeller } from "./dashboard";
import type { Order, OrderGroup, OrderStatus } from "@/lib/mock-data/orders";

const NOON = new Date("2026-11-20T12:00:00").getTime();
const HOUR = 3_600_000;

const group = (id: string, status: OrderStatus, over: Partial<OrderGroup> = {}): OrderGroup => ({
  id,
  sellerId: "s9",
  sellerName: "Adjoa's",
  items: [{ productId: "p1", itemName: "Beads", priceGHS: 50, quantity: 2 }],
  paymentMethod: "direct_momo",
  status,
  history: [],
  ...over,
});
const order = (id: string, placedAt: number | undefined, ...groups: OrderGroup[]): Order => ({ id, placedAt, groups });

describe("a seller's dashboard numbers", () => {
  it("are zero for a shop with no orders, under the shop's own name", () => {
    expect(buildDashboardSummary({ businessName: "Adjoa's Beads", sellerId: "s9", orders: [], now: NOON })).toEqual({
      businessName: "Adjoa's Beads",
      ordersNeedingAttention: 0,
      attentionDetail: "",
      todaysSalesGHS: 0,
      ordersToday: 0,
    });
  });

  it("counts what is waiting on this seller, and says what", () => {
    const orders = [
      order("o1", NOON, group("g1", "awaiting_confirmation"), group("g2", "ready_to_pack")),
      order("o2", NOON, group("g3", "ready_to_pack")),
      order("o3", NOON, group("g4", "delivered")),
    ];
    const s = buildDashboardSummary({ businessName: "x", sellerId: "s9", orders, now: NOON });
    expect(s.ordersNeedingAttention).toBe(3);
    expect(s.attentionDetail).toBe("1 awaiting confirmation, 2 ready to pack");
  });

  it("adds up today's sales and orders, leaving out cancelled ones and other days", () => {
    const orders = [
      order("o1", NOON - HOUR, group("g1", "preparing")), // 100, today
      order("o2", NOON - 2 * HOUR, group("g2", "delivered")), // 100, today
      order("o3", NOON - HOUR, group("g3", "cancelled")), // cancelled
      order("o4", NOON - 30 * HOUR, group("g4", "delivered")), // yesterday
      order("o5", undefined, group("g5", "delivered")), // placed before times were recorded
    ];
    const s = buildDashboardSummary({ businessName: "x", sellerId: "s9", orders, now: NOON });
    expect(s).toMatchObject({ todaysSalesGHS: 200, ordersToday: 2 });
  });

  it("never counts another seller's orders", () => {
    const orders = [order("o1", NOON, group("g1", "awaiting_confirmation", { sellerId: "s1" }))];
    expect(buildDashboardSummary({ businessName: "x", sellerId: "s9", orders, now: NOON })).toMatchObject({
      ordersNeedingAttention: 0,
      ordersToday: 0,
      todaysSalesGHS: 0,
    });
    expect(groupsForSeller(orders, "s9")).toEqual([]);
    expect(groupsForSeller(orders, "s1").map((g) => g.id)).toEqual(["g1"]);
  });
});
