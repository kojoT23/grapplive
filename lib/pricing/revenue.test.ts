import { describe, it, expect, beforeEach } from "vitest";
import { DEFAULT_PRICING } from "@/lib/mock-data/pricing";
import { usePricingStore } from "@/lib/store/usePricingStore";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import type { Order, OrderGroup, OrderStatus, PaymentMethod } from "@/lib/mock-data/orders";
import type { Refund } from "@/lib/mock-data/refunds";
import { revenueSummary } from "./revenue";

function group(
  id: string,
  payment: PaymentMethod,
  o: Partial<OrderGroup> = {}
): OrderGroup {
  const status: OrderStatus = o.status ?? "delivered";
  return {
    id,
    sellerId: "s1",
    sellerName: "Shop",
    items: [{ productId: "p1", itemName: "Dress", priceGHS: 100, quantity: 1 }],
    paymentMethod: payment,
    status,
    deliveryFeeGHS: 20,
    deliveryFeeChargedGHS: payment === "instant_confirm" ? 0 : 20,
    riderPayGHS: 17,
    deliveredAt: 1000,
    commissionGHS: 8,
    history: [],
    ...o,
  };
}
const order = (id: string, groups: OrderGroup[], charge = 0): Order => ({ id, groups, instantConfirmChargeGHS: charge });
const refund = (groupId: string) => ({ id: "rf1", orderGroupId: groupId }) as Refund;

describe("revenue summary", () => {
  it("adds commission, the delivery share on buyer-paid deliveries, and the Instant Confirm charge", () => {
    const r = revenueSummary([order("o1", [group("g1", "direct_momo")]), order("o2", [group("g2", "instant_confirm", { deliveryFeeChargedGHS: 20 })], 2)], []);
    // commission 8 + 8; share (20-17) = 3 on each buyer-paid delivery; charge 2
    expect(r).toMatchObject({ ordersDelivered: 2, commissionGHS: 16, deliveryShareGHS: 6, instantConfirmGHS: 2, freeDeliveryCostGHS: 0, totalGHS: 24 });
  });

  it("a delivery GRAPPlive covered is a cost: it still pays the rider but collects nothing", () => {
    const r = revenueSummary([order("o1", [group("g1", "instant_confirm")], 2)], []);
    expect(r).toMatchObject({ commissionGHS: 8, deliveryShareGHS: 0, freeDeliveryCostGHS: 17, instantConfirmGHS: 2, totalGHS: -7 });
  });

  it("only delivered orders count; cancelled, in-transit and refunded earn nothing", () => {
    const r = revenueSummary(
      [
        order("o1", [group("g1", "direct_momo", { status: "cancelled", deliveredAt: undefined })]),
        order("o2", [group("g2", "direct_momo", { status: "out_for_delivery", deliveredAt: undefined })]),
        order("o3", [group("g3", "instant_confirm", { deliveryFeeChargedGHS: 20 })], 2),
      ],
      [refund("g3")]
    );
    expect(r).toMatchObject({ ordersDelivered: 0, commissionGHS: 0, deliveryShareGHS: 0, instantConfirmGHS: 0, totalGHS: 0 });
  });

  it("leaves out GrappStore sales and orders delivered before stamps existed", () => {
    const r = revenueSummary(
      [
        order("o1", [group("g1", "grapplive_fulfilled", { sellerId: "grapplive-official", commissionGHS: 0 })]),
        order("o2", [group("g2", "direct_momo", { deliveredAt: undefined })]), // delivered, never stamped
      ],
      []
    );
    expect(r.ordersDelivered).toBe(0);
    expect(r.totalGHS).toBe(0);
  });

  it("counts the Instant Confirm charge once per order, even with several sellers", () => {
    const r = revenueSummary([order("o1", [group("g1", "instant_confirm", { deliveryFeeChargedGHS: 20 }), group("g2", "instant_confirm", { deliveryFeeChargedGHS: 20 })], 2)], []);
    expect(r.instantConfirmGHS).toBe(2);
    expect(r.ordersDelivered).toBe(2);
  });

  it("filters by the period it was delivered in", () => {
    const orders = [
      order("o1", [group("g1", "direct_momo", { deliveredAt: 500 })]),
      order("o2", [group("g2", "direct_momo", { deliveredAt: 1500 })]),
    ];
    expect(revenueSummary(orders, [], 1000).commissionGHS).toBe(8);
    expect(revenueSummary(orders, [], 0).commissionGHS).toBe(16);
  });
});

describe("placing an order records what the buyer was charged", () => {
  beforeEach(() => {
    usePricingStore.setState({ pricing: DEFAULT_PRICING, updatedAt: null });
    useOrdersStore.setState({ orders: [], hasHydrated: true });
  });
  const input = (paymentMethod: PaymentMethod) => ({
    sellerId: "s1",
    sellerName: "Shop",
    paymentMethod,
    items: [{ productId: "p1", itemName: "Dress", priceGHS: 100, quantity: 1 }],
  });

  it("stamps the time and the Instant Confirm charge in force, once per checkout", () => {
    useOrdersStore.getState().placeOrder([input("instant_confirm"), { ...input("instant_confirm"), sellerId: "s2" }]);
    const o = useOrdersStore.getState().orders[0];
    expect(o.placedAt).toBeTypeOf("number");
    expect(o.instantConfirmChargeGHS).toBe(DEFAULT_PRICING.instantConfirmFeeGHS);
  });

  it("charges nothing for any other payment method", () => {
    useOrdersStore.getState().placeOrder([input("direct_momo")]);
    expect(useOrdersStore.getState().orders[0].instantConfirmChargeGHS).toBe(0);
  });

  it("a later change to the charge doesn't alter an order already placed", () => {
    useOrdersStore.getState().placeOrder([input("instant_confirm")]);
    usePricingStore.setState({ pricing: { ...DEFAULT_PRICING, instantConfirmFeeGHS: 9 } });
    expect(useOrdersStore.getState().orders[0].instantConfirmChargeGHS).toBe(DEFAULT_PRICING.instantConfirmFeeGHS);
  });
});
