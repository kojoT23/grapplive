import { describe, it, expect, beforeEach } from "vitest";
import { cartProblems, coverageProblem, freeDeliveryNudges, orderTotals, paymentNextSteps } from "./rules";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import type { CatalogProduct } from "@/lib/mock-data/catalog";
import type { Order, OrderGroup, OrderStatus, PaymentMethod } from "@/lib/mock-data/orders";

const product = (over: Partial<CatalogProduct> = {}) =>
  ({ id: "p1", name: "Dress", priceGHS: 100, sellerId: "s1", status: "live", ...over }) as CatalogProduct;

describe("delivery coverage", () => {
  it("is fine once a covered area is chosen", () => {
    expect(coverageProblem("resolved", "Accra")).toBeNull();
  });
  it("blocks when the buyer is outside what GRAPPlive covers", () => {
    expect(coverageProblem("outside_coverage", null)?.kind).toBe("outside");
  });
  it("asks for an area when none is set, and waits while one is being found", () => {
    expect(coverageProblem("unset", null)?.kind).toBe("unset");
    expect(coverageProblem("denied", null)?.kind).toBe("unset");
    expect(coverageProblem("detecting", null)?.kind).toBe("detecting");
  });
});

describe("cart problems", () => {
  it("finds nothing wrong with a live, in-stock item", () => {
    expect(cartProblems([{ productId: "p1", quantity: 2 }], [product({ stockCount: 5 })])).toEqual([]);
    expect(cartProblems([{ productId: "p1", quantity: 2 }], [product()])).toEqual([]); // no stock figure
  });
  it("catches an item that has been removed from the catalogue", () => {
    const [p] = cartProblems([{ productId: "gone", quantity: 1 }], [product()]);
    expect(p).toMatchObject({ kind: "gone", fixTo: null });
  });
  it("catches items that are out of stock, paused or draft", () => {
    expect(cartProblems([{ productId: "p1", quantity: 1 }], [product({ status: "out_of_stock" })])[0].kind).toBe("out_of_stock");
    expect(cartProblems([{ productId: "p1", quantity: 1 }], [product({ status: "paused" })])[0].kind).toBe("unavailable");
    expect(cartProblems([{ productId: "p1", quantity: 1 }], [product({ status: "draft" })])[0].kind).toBe("unavailable");
    expect(cartProblems([{ productId: "p1", quantity: 1 }], [product({ stockCount: 0 })])[0].kind).toBe("out_of_stock");
  });
  it("offers to lower the quantity when only some are left", () => {
    const [p] = cartProblems([{ productId: "p1", quantity: 4 }], [product({ stockCount: 2 })]);
    expect(p).toMatchObject({ kind: "low_stock", fixTo: 2 });
    expect(p.message).toBe("Only 2 of Dress left.");
  });
});

describe("free delivery nudge", () => {
  const names = { s1: "Ama's", s2: "Kofi's" };
  it("says how much more it takes, per seller, only where it's close", () => {
    expect(freeDeliveryNudges({ s1: 70, s2: 120 }, names, 100)).toEqual([
      { sellerId: "s1", sellerName: "Ama's", remainingGHS: 30 },
    ]);
  });
  it("says nothing when the minimum is off", () => {
    expect(freeDeliveryNudges({ s1: 70 }, names, 0)).toEqual([]);
  });
});

function group(id: string, payment: PaymentMethod, over: Partial<OrderGroup> = {}): OrderGroup {
  const status: OrderStatus = "awaiting_confirmation";
  return {
    id,
    sellerId: "s1",
    sellerName: "Ama's",
    items: [{ productId: "p1", itemName: "Dress", priceGHS: 100, quantity: 1 }],
    paymentMethod: payment,
    status,
    history: [],
    ...over,
  };
}

describe("order totals (the confirmation page)", () => {
  it("adds items, the delivery fee the buyer pays and the Instant Confirm charge", () => {
    const order: Order = {
      id: "o1",
      groups: [group("g1", "instant_confirm", { deliveryFeeChargedGHS: 15 })],
      instantConfirmChargeGHS: 2,
    };
    expect(orderTotals(order)).toEqual({ itemsGHS: 100, deliveryGHS: 15, instantConfirmGHS: 2, totalGHS: 117 });
  });
  it("is just the items for an older order with no fee fields", () => {
    expect(orderTotals({ id: "o1", groups: [group("g1", "cash_on_delivery")] }).totalGHS).toBe(100);
  });
});

describe("what happens next", () => {
  it("has a line per way of paying", () => {
    const order: Order = {
      id: "o1",
      groups: [
        group("g1", "instant_confirm"),
        group("g2", "direct_momo", { sellerName: "Kofi's", deliveryFeeChargedGHS: 10 }),
        group("g3", "cash_on_delivery", { deliveryFeeChargedGHS: 10 }),
      ],
    };
    const steps = paymentNextSteps(order);
    expect(steps).toHaveLength(3);
    expect(steps[0]).toMatch(/held by GRAPPlive/);
    expect(steps[1]).toContain("Kofi's GHS 110");
    expect(steps[2]).toContain("GHS 110 ready in cash");
  });
  it("has nothing for a GrappStore order", () => {
    expect(paymentNextSteps({ id: "o1", groups: [group("g1", "grapplive_fulfilled")] })).toEqual([]);
  });
});

describe("a buyer saying they've paid (Direct MoMo)", () => {
  beforeEach(() => {
    useOrdersStore.setState({
      orders: [{ id: "o1", groups: [group("g1", "direct_momo"), group("g2", "cash_on_delivery")] }],
      hasHydrated: true,
    });
  });
  const groupOf = (id: string) => useOrdersStore.getState().orders[0].groups.find((g) => g.id === id)!;

  it("stamps when they said it, once", () => {
    useOrdersStore.getState().markBuyerPaid("g1");
    const first = groupOf("g1").buyerMarkedPaidAt;
    expect(first).toBeTypeOf("number");
    useOrdersStore.getState().markBuyerPaid("g1");
    expect(groupOf("g1").buyerMarkedPaidAt).toBe(first);
    expect(groupOf("g1").status).toBe("awaiting_confirmation"); // the seller still has to confirm
  });
  it("does nothing for any other payment method", () => {
    useOrdersStore.getState().markBuyerPaid("g2");
    expect(groupOf("g2").buyerMarkedPaidAt).toBeUndefined();
  });
  it("does nothing once the seller has confirmed", () => {
    useOrdersStore.getState().confirmPayment("g1");
    useOrdersStore.getState().markBuyerPaid("g1");
    expect(groupOf("g1").buyerMarkedPaidAt).toBeUndefined();
  });
});
