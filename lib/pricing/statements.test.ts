import { describe, it, expect, beforeEach } from "vitest";
import { DEFAULT_PRICING } from "@/lib/mock-data/pricing";
import { usePricingStore } from "@/lib/store/usePricingStore";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { useRefundsStore } from "@/lib/store/useRefundsStore";
import { usePayoutsStore } from "@/lib/store/usePayoutsStore";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";
import { useAppStore } from "@/lib/store/useAppStore";
import type { Order, OrderStatus, PaymentMethod } from "@/lib/mock-data/orders";
import type { Refund } from "@/lib/mock-data/refunds";
import { availableToWithdraw, moneyHolderFor, statementLines, statementTotals } from "./statements";

const DAY = 24 * 60 * 60 * 1000;
const PHONE = "+233501234567";

function order(
  id: string,
  payment: PaymentMethod,
  opts: { status?: OrderStatus; sellerId?: string; price?: number; deliveredAt?: number; commissionGHS?: number } = {}
): Order {
  const status = opts.status ?? "delivered";
  return {
    id,
    groups: [
      {
        id: `${id}-g1`,
        sellerId: opts.sellerId ?? "s1",
        sellerName: "Shop",
        items: [{ productId: "p1", itemName: "Dress", priceGHS: opts.price ?? 100, quantity: 1 }],
        paymentMethod: payment,
        status,
        deliveredAt: opts.deliveredAt,
        commissionGHS: opts.commissionGHS,
        history: [{ status, label: "x", timestamp: "now" }],
      },
    ],
  };
}

const refundFor = (groupId: string): Refund =>
  ({ id: "rf1", orderGroupId: groupId, sellerId: "s1", amountGHS: 100, status: "pending", owner: "staff" }) as Refund;

describe("seller statement lines", () => {
  it("shows only the seller's own delivered, stamped orders", () => {
    const orders = [
      order("o1", "instant_confirm", { deliveredAt: 5, commissionGHS: 8 }),
      order("o2", "instant_confirm", { deliveredAt: 6, commissionGHS: 8, sellerId: "s2" }), // someone else's
      order("o3", "instant_confirm", { status: "out_for_delivery" }), // not delivered yet
      order("o4", "instant_confirm", {}), // delivered before commissions existed: no stamp
    ];
    expect(statementLines(orders, "s1", []).map((l) => l.orderId)).toEqual(["o1"]);
  });

  it("who holds the money decides the direction: Instant Confirm credits, direct and cash debit", () => {
    expect(moneyHolderFor("instant_confirm")).toBe("grapplive");
    expect(moneyHolderFor("direct_momo")).toBe("seller");
    expect(moneyHolderFor("cash_on_delivery")).toBe("seller");
    expect(moneyHolderFor("grapplive_fulfilled")).toBeNull();

    const lines = statementLines(
      [
        order("o1", "instant_confirm", { deliveredAt: 3, commissionGHS: 8 }),
        order("o2", "direct_momo", { deliveredAt: 2, commissionGHS: 8 }),
        order("o3", "cash_on_delivery", { deliveredAt: 1, commissionGHS: 8 }),
      ],
      "s1",
      []
    );
    expect(lines.map((l) => l.balanceEffectGHS)).toEqual([92, -8, -8]); // newest first
  });

  it("GrappStore sales never appear", () => {
    const orders = [order("o1", "grapplive_fulfilled", { deliveredAt: 1, commissionGHS: 0, sellerId: "grapplive-official" })];
    expect(statementLines(orders, "grapplive-official", [])).toEqual([]);
  });

  it("a refunded order earns no commission and moves nothing", () => {
    const lines = statementLines([order("o1", "instant_confirm", { deliveredAt: 1, commissionGHS: 8 })], "s1", [
      refundFor("o1-g1"),
    ]);
    expect(lines[0]).toMatchObject({ refunded: true, commissionGHS: 0, balanceEffectGHS: 0 });
    expect(statementTotals(lines)).toMatchObject({ ordersDelivered: 0, salesGHS: 0, commissionGHS: 0, netEffectGHS: 0 });
  });

  it("totals add up, and what's owed carries over until earnings cover it", () => {
    const lines = statementLines(
      [
        order("o1", "instant_confirm", { deliveredAt: 2, commissionGHS: 8 }),
        order("o2", "direct_momo", { deliveredAt: 1, commissionGHS: 8 }),
      ],
      "s1",
      []
    );
    const totals = statementTotals(lines);
    expect(totals).toMatchObject({ ordersDelivered: 2, salesGHS: 200, commissionGHS: 16, netEffectGHS: 84 });
    expect(availableToWithdraw(341, totals)).toBe(425);

    const onlyDirect = statementTotals(statementLines([order("o2", "direct_momo", { deliveredAt: 1, commissionGHS: 8 })], "s1", []));
    expect(availableToWithdraw(0, onlyDirect)).toBe(-8); // owes GRAPPlive
  });
});

describe("commission is fixed when an order is delivered", () => {
  beforeEach(() => {
    usePricingStore.setState({ pricing: DEFAULT_PRICING, updatedAt: null });
    useSellerIdentityStore.setState({ identitiesByPhone: {}, hasHydrated: true });
    useAppStore.setState({ phone: PHONE, roles: [] });
  });
  const stamp = (o: Order) => {
    useOrdersStore.setState({ orders: [o], hasHydrated: true });
    useOrdersStore.getState().markDelivered(o.groups[0].id);
    return useOrdersStore.getState().orders[0].groups[0];
  };

  it("takes the rate in force at delivery, on delivered orders", () => {
    useSellerIdentityStore.setState({
      identitiesByPhone: { [PHONE]: { id: "s1", phone: PHONE, name: "S", ordersCompleted: 0, replyTime: "", joinedAt: Date.now() - 100 * DAY } },
    });
    const g = stamp(order("o1", "instant_confirm", { status: "ready_to_pack", price: 200 }));
    expect(g.status).toBe("delivered");
    expect(g.deliveredAt).toBeTypeOf("number");
    expect(g.commissionGHS).toBe(16); // 8% of 200
  });

  it("a later rate change does not rewrite an order already delivered", () => {
    useSellerIdentityStore.setState({
      identitiesByPhone: { [PHONE]: { id: "s1", phone: PHONE, name: "S", ordersCompleted: 0, replyTime: "", joinedAt: Date.now() - 100 * DAY } },
    });
    const g = stamp(order("o1", "direct_momo", { status: "ready_to_pack", price: 200 }));
    usePricingStore.setState({ pricing: { ...DEFAULT_PRICING, sellerCommissionRate: 0.2 } });
    useOrdersStore.getState().markDelivered(g.id); // delivering again must not restamp
    expect(useOrdersStore.getState().orders[0].groups[0].commissionGHS).toBe(16);
  });

  it("charges nothing inside a new seller's commission-free period", () => {
    useSellerIdentityStore.setState({
      identitiesByPhone: { [PHONE]: { id: "s1", phone: PHONE, name: "S", ordersCompleted: 0, replyTime: "", joinedAt: Date.now() - 10 * DAY } },
    });
    expect(stamp(order("o1", "instant_confirm", { status: "ready_to_pack", price: 200 })).commissionGHS).toBe(0);
  });

  it("GrappStore sales carry no commission", () => {
    const g = stamp(order("o1", "grapplive_fulfilled", { status: "ready_to_pack", sellerId: "grapplive-official", price: 200 }));
    expect(g.commissionGHS).toBe(0);
  });
});

describe("requesting a payout with a statement", () => {
  beforeEach(() => usePayoutsStore.setState({ payoutsBySeller: {}, hasHydrated: true }));
  const payouts = () => usePayoutsStore.getState();

  it("pays out the carried balance plus the statement, then counts from zero", () => {
    payouts().requestPayout("s-new", 92);
    const p = payouts().payoutsBySeller["s-new"];
    expect(p.history[0].amountGHS).toBe(92);
    expect(availableToWithdraw(p.balanceGHS, { ordersDelivered: 1, salesGHS: 100, commissionGHS: 8, netEffectGHS: 92, releasedEffectGHS: 92, pendingGHS: 0, nextReleaseAt: null })).toBe(0);
    // a later delivery adds only its own effect
    expect(availableToWithdraw(p.balanceGHS, { ordersDelivered: 2, salesGHS: 200, commissionGHS: 16, netEffectGHS: 184, releasedEffectGHS: 184, pendingGHS: 0, nextReleaseAt: null })).toBe(92);
  });

  it("does nothing when the seller owes commission (negative available)", () => {
    payouts().requestPayout("s-new", -8);
    expect(payouts().payoutsBySeller["s-new"]).toBeUndefined();
  });

  it("never stores a negative zero", () => {
    payouts().requestPayout("s1"); // demo seller's carried 341, no statement yet
    expect(Object.is(payouts().payoutsBySeller["s1"].balanceGHS, 0)).toBe(true);
  });
});
