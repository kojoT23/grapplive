import { describe, it, expect, beforeEach } from "vitest";
import { DEFAULT_PRICING, PRICING_LIMITS } from "@/lib/mock-data/pricing";
import { usePricingStore } from "@/lib/store/usePricingStore";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { usePayoutsStore } from "@/lib/store/usePayoutsStore";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";
import { useAppStore } from "@/lib/store/useAppStore";
import type { Order, OrderGroup, PaymentMethod } from "@/lib/mock-data/orders";
import { availableToWithdraw, releaseTimeFor, statementLines, statementTotals } from "./statements";

const DAY = 24 * 60 * 60 * 1000;
const BUYER = "+233501234567";
const T0 = 1_000_000_000_000; // a fixed "now" for the statement maths

function group(id: string, payment: PaymentMethod, over: Partial<OrderGroup> = {}): OrderGroup {
  return {
    id,
    sellerId: "s1",
    sellerName: "Ama's",
    items: [{ productId: "p1", itemName: "Dress", priceGHS: 100, quantity: 1 }],
    paymentMethod: payment,
    status: "delivered",
    deliveredAt: T0 - DAY,
    commissionGHS: 8,
    payoutReleaseAt: T0 + 2 * DAY,
    history: [],
    ...over,
  };
}
const orderOf = (...groups: OrderGroup[]): Order[] => [{ id: "o1", groups }];

describe("the payout hold setting", () => {
  it("is 3 days by default and staff can set it from 0 to 30", () => {
    expect(DEFAULT_PRICING.payoutHoldDays).toBe(3);
    expect(PRICING_LIMITS.payoutHoldDays).toEqual({ min: 0, max: 30 });
  });
});

describe("when the seller's money is released", () => {
  it("is the end of the hold, or sooner once the buyer is happy", () => {
    expect(releaseTimeFor({ payoutReleaseAt: 500 })).toBe(500);
    expect(releaseTimeFor({ payoutReleaseAt: 500, buyerSatisfiedAt: 200 })).toBe(200);
    expect(releaseTimeFor({ payoutReleaseAt: 500, buyerSatisfiedAt: 900 })).toBe(500);
  });
  it("is immediate for orders delivered before holds existed", () => {
    expect(releaseTimeFor({})).toBe(0);
  });
});

describe("a statement with held money", () => {
  it("holds an Instant Confirm credit until the hold ends, then releases it", () => {
    const orders = orderOf(group("g1", "instant_confirm"));
    const during = statementTotals(statementLines(orders, "s1", [], { now: T0 }));
    expect(during).toMatchObject({ netEffectGHS: 92, releasedEffectGHS: 0, pendingGHS: 92, nextReleaseAt: T0 + 2 * DAY });
    expect(availableToWithdraw(0, during)).toBe(0);

    const after = statementTotals(statementLines(orders, "s1", [], { now: T0 + 2 * DAY }));
    expect(after).toMatchObject({ releasedEffectGHS: 92, pendingGHS: 0, nextReleaseAt: null });
    expect(availableToWithdraw(0, after)).toBe(92);
  });

  it("releases it at once when the buyer says they're happy", () => {
    const orders = orderOf(group("g1", "instant_confirm", { buyerSatisfiedAt: T0 - 1000 }));
    const totals = statementTotals(statementLines(orders, "s1", [], { now: T0 }));
    expect(totals).toMatchObject({ releasedEffectGHS: 92, pendingGHS: 0 });
  });

  it("keeps it held while a dispute is open, even after the hold has ended", () => {
    const orders = orderOf(group("g1", "instant_confirm"));
    const [line] = statementLines(orders, "s1", [], { now: T0 + 5 * DAY, openDisputeGroupIds: new Set(["g1"]) });
    expect(line).toMatchObject({ held: true, disputeHeld: true, releaseAt: null });
  });

  it("never holds commission owed to GRAPPlive: it comes off straight away", () => {
    const orders = orderOf(group("g1", "direct_momo"), group("g2", "cash_on_delivery"));
    const totals = statementTotals(statementLines(orders, "s1", [], { now: T0 }));
    expect(totals).toMatchObject({ releasedEffectGHS: -16, pendingGHS: 0 });
  });

  it("does not hold orders delivered before holds existed", () => {
    const orders = orderOf(group("g1", "instant_confirm", { payoutReleaseAt: undefined }));
    expect(statementTotals(statementLines(orders, "s1", [], { now: T0 })).pendingGHS).toBe(0);
  });

  it("counts a refunded or voided order as nothing, held or not", () => {
    const orders = orderOf(group("g1", "instant_confirm", { voided: { at: T0, by: { role: "staff" }, reason: "test order" } }));
    expect(statementTotals(statementLines(orders, "s1", [], { now: T0 }))).toMatchObject({ pendingGHS: 0, releasedEffectGHS: 0 });
  });

  it("a payout takes only what is released; the held money is paid out later", () => {
    usePayoutsStore.setState({ payoutsBySeller: {}, hasHydrated: true });
    const orders = orderOf(group("g1", "instant_confirm", { payoutReleaseAt: T0 - 1 }), group("g2", "instant_confirm"));
    const totals = statementTotals(statementLines(orders, "s1", [], { now: T0 }));
    expect(totals).toMatchObject({ releasedEffectGHS: 92, pendingGHS: 92 });

    usePayoutsStore.getState().requestPayout("s-new", totals.releasedEffectGHS);
    const p = usePayoutsStore.getState().payoutsBySeller["s-new"];
    expect(p.history[0].amountGHS).toBe(92);

    // the second sale is still held, so nothing more is available…
    expect(availableToWithdraw(p.balanceGHS, totals)).toBe(0);
    // …and once its hold ends, only that sale becomes available
    const later = statementTotals(statementLines(orders, "s1", [], { now: T0 + 3 * DAY }));
    expect(availableToWithdraw(p.balanceGHS, later)).toBe(92);
  });
});

describe("stamping the hold when an order is delivered", () => {
  const input = (paymentMethod: PaymentMethod) => ({
    sellerId: "s1",
    sellerName: "Ama's",
    paymentMethod,
    items: [{ productId: "p1", itemName: "Dress", priceGHS: 100, quantity: 1 }],
  });
  beforeEach(() => {
    usePricingStore.setState({ pricing: DEFAULT_PRICING, updatedAt: null });
    useOrdersStore.setState({ orders: [], hasHydrated: true });
    useSellerIdentityStore.setState({ identitiesByPhone: {}, hasHydrated: true });
    useAppStore.setState({ phone: BUYER, roles: ["shop"], activeRole: "shop" });
  });
  const deliver = () => {
    useOrdersStore.getState().placeOrder([input("instant_confirm")]);
    useOrdersStore.getState().markDelivered(useOrdersStore.getState().orders[0].groups[0].id);
    return useOrdersStore.getState().orders[0].groups[0];
  };

  it("holds for the number of days in force when it is delivered", () => {
    const g = deliver();
    expect(g.payoutReleaseAt).toBe(g.deliveredAt! + 3 * DAY);
  });
  it("a later change to the setting doesn't move an order already delivered", () => {
    const g = deliver();
    usePricingStore.setState({ pricing: { ...DEFAULT_PRICING, payoutHoldDays: 10 } });
    expect(useOrdersStore.getState().orders[0].groups[0].payoutReleaseAt).toBe(g.payoutReleaseAt);
  });
  it("is no hold at all when staff set it to 0", () => {
    usePricingStore.setState({ pricing: { ...DEFAULT_PRICING, payoutHoldDays: 0 } });
    const g = deliver();
    expect(g.payoutReleaseAt).toBe(g.deliveredAt);
  });
});

describe("the buyer saying they're happy", () => {
  beforeEach(() => {
    useAppStore.setState({ phone: BUYER, roles: ["shop"], activeRole: "shop" });
    useOrdersStore.setState({
      orders: [
        {
          id: "o1",
          buyerPhone: BUYER,
          groups: [group("g1", "instant_confirm"), group("g2", "instant_confirm", { status: "preparing" })],
        },
      ],
      hasHydrated: true,
    });
  });
  const confirm = (id: string, phone = BUYER) => useOrdersStore.getState().confirmSatisfied(id, phone);
  const g = (id: string) => useOrdersStore.getState().orders[0].groups.find((x) => x.id === id)!;

  it("is recorded once, with the buyer in the history", () => {
    expect(confirm("g1")).toBe("ok");
    expect(g("g1").buyerSatisfiedAt).toBeTypeOf("number");
    expect(g("g1").history.at(-1)).toMatchObject({ by: { role: "buyer", id: BUYER } });
    expect(confirm("g1")).toBe("already");
  });
  it("only works for the buyer of that order, on a delivered order", () => {
    expect(confirm("g1", "+233209999999")).toBe("not_buyer");
    expect(confirm("g2")).toBe("not_delivered");
    expect(confirm("nope")).toBe("invalid");
  });
  it("doesn't work on a voided order", () => {
    useOrdersStore.setState({
      orders: [{ id: "o1", buyerPhone: BUYER, groups: [group("g1", "instant_confirm", { voided: { at: 1, by: { role: "staff" }, reason: "test" } })] }],
    });
    expect(confirm("g1")).toBe("voided");
  });
});
