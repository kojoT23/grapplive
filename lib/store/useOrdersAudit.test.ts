import { describe, it, expect, beforeEach } from "vitest";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { useRefundsStore } from "@/lib/store/useRefundsStore";
import { useDeliveryStore } from "@/lib/store/useDeliveryStore";
import { useDisputesStore } from "@/lib/store/useDisputesStore";
import { useCashLedgerStore } from "@/lib/store/useCashLedgerStore";
import { usePayoutsStore } from "@/lib/store/usePayoutsStore";
import { useRiderStore } from "@/lib/store/useRiderStore";
import { useReviewsStore } from "@/lib/store/useReviewsStore";
import { useVerificationStore } from "@/lib/store/useVerificationStore";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { useShopTeamStore } from "@/lib/store/useShopTeamStore";
import { useRiderIdStore } from "@/lib/store/useRiderIdStore";
import { useAppStore } from "@/lib/store/useAppStore";
import { actorText, type PaymentMethod } from "@/lib/mock-data/orders";
import { statementLines } from "@/lib/pricing/statements";
import { revenueSummary } from "@/lib/pricing/revenue";
import { DEFAULT_PRICING } from "@/lib/mock-data/pricing";
import { usePricingStore } from "@/lib/store/usePricingStore";

const BUYER = "+233501234567";
const STAFF = "+233200000001";

const input = (paymentMethod: PaymentMethod) => ({
  sellerId: "s1",
  sellerName: "Ama's",
  paymentMethod,
  items: [{ productId: "p1", itemName: "Dress", priceGHS: 100, quantity: 1 }],
});

const orders = () => useOrdersStore.getState();
const group = () => orders().orders[0].groups[0];

function signIn(phone: string, activeRole: "shop" | "sell" | "deliver" | "grapplive_staff" | null, roles: ("shop" | "sell" | "deliver" | "grapplive_staff")[] = []) {
  useAppStore.setState({ phone, activeRole, roles });
}

beforeEach(() => {
  usePricingStore.setState({ pricing: DEFAULT_PRICING, updatedAt: null });
  useOrdersStore.setState({ orders: [], hasHydrated: true });
  useRefundsStore.setState({ refunds: [], hasHydrated: true });
  signIn(BUYER, "shop", ["shop"]);
});

describe("every order change records who, when and why", () => {
  it("stamps a real time and the buyer on the first entry (not a permanent 'Just now')", () => {
    const before = Date.now();
    orders().placeOrder([input("cash_on_delivery")]);
    const [first] = group().history;
    expect(first.at).toBeGreaterThanOrEqual(before);
    expect(first.by).toEqual({ role: "buyer", id: BUYER });
    expect(first.timestamp).not.toBe("Just now");
  });

  it("records the buyer on a cancel and the seller, with the reason, on a seller cancel", () => {
    orders().placeOrder([input("direct_momo"), { ...input("direct_momo"), sellerId: "s2", sellerName: "Kofi's" }]);
    const [g1, g2] = orders().orders[0].groups;
    orders().cancelByBuyer(g1.id, BUYER);
    orders().cancelBySeller(g2.id, "s2", "Out of stock");
    const [a, b] = orders().orders[0].groups;
    expect(a.history.at(-1)).toMatchObject({ status: "cancelled", by: { role: "buyer", id: BUYER } });
    expect(b.history.at(-1)).toMatchObject({ status: "cancelled", by: { role: "seller", id: "s2" }, reason: "Out of stock" });
  });

  it("takes who did a delivery step from the update, or else from who is signed in", () => {
    orders().placeOrder([input("cash_on_delivery")]);
    const id = group().id;
    signIn("+233244000111", "deliver", ["deliver"]);
    orders().applyDeliveryUpdate(id, { status: "ready_for_pickup", label: "x" });
    expect(group().history.at(-1)?.by).toEqual({ role: "rider", id: "+233244000111" });
    orders().applyDeliveryUpdate(id, { status: "rider_assigned", label: "y", by: { role: "system" } });
    expect(group().history.at(-1)?.by).toEqual({ role: "system" });
  });

  it("only ever adds to the history: earlier entries are never changed", () => {
    orders().placeOrder([input("direct_momo")]);
    const id = group().id;
    const first = structuredClone(group().history[0]);
    orders().confirmPayment(id);
    const second = structuredClone(group().history[1]);
    orders().requestDelivery(id);
    const after = group().history;
    expect(after).toHaveLength(3);
    expect(after[0]).toEqual(first);
    expect(after[1]).toEqual(second);
    expect(after[0].status).toBe("awaiting_confirmation");
  });
});

describe("voiding a delivered order (staff only, nothing deleted)", () => {
  const deliver = (method: PaymentMethod = "instant_confirm") => {
    orders().placeOrder([input(method)]);
    orders().markDelivered(group().id);
  };

  it("is refused for anyone who isn't staff", () => {
    deliver();
    expect(orders().voidGroup(group().id, "duplicate order")).toBe("forbidden");
    expect(group().voided).toBeUndefined();
  });

  it("needs a delivered order, a real order and a reason, and works once", () => {
    signIn(STAFF, "grapplive_staff", ["grapplive_staff"]);
    orders().placeOrder([input("instant_confirm")]);
    const id = group().id;
    expect(orders().voidGroup(id, "duplicate order")).toBe("not_completed"); // not delivered yet
    orders().markDelivered(id);
    expect(orders().voidGroup("nope", "duplicate order")).toBe("invalid");
    expect(orders().voidGroup(id, "  ")).toBe("reason_required");
    expect(orders().voidGroup(id, "ok")).toBe("reason_required"); // too short to mean anything
    expect(orders().voidGroup(id, "duplicate order")).toBe("ok");
    expect(orders().voidGroup(id, "duplicate order")).toBe("already_voided");
  });

  it("keeps the order and its history, and adds who, when and why", () => {
    signIn(STAFF, "grapplive_staff", ["grapplive_staff"]);
    deliver();
    const id = group().id;
    const historyBefore = group().history.length;
    orders().voidGroup(id, "Test order");
    expect(orders().orders).toHaveLength(1);
    expect(group().status).toBe("delivered");
    expect(group().voided).toMatchObject({ by: { role: "staff", id: STAFF }, reason: "Test order" });
    expect(group().history).toHaveLength(historyBefore + 1);
    expect(group().history.at(-1)).toMatchObject({ by: { role: "staff", id: STAFF }, reason: "Test order" });
  });

  it("refunds a paid order but not a cash one", () => {
    signIn(STAFF, "grapplive_staff", ["grapplive_staff"]);
    deliver("instant_confirm");
    orders().voidGroup(group().id, "Duplicate order");
    const refunds = useRefundsStore.getState().refunds;
    expect(refunds).toHaveLength(1);
    expect(refunds[0]).toMatchObject({ source: "voided_by_staff", orderGroupId: group().id });

    useRefundsStore.setState({ refunds: [] });
    useOrdersStore.setState({ orders: [] });
    deliver("cash_on_delivery");
    orders().voidGroup(group().id, "Duplicate order");
    expect(useRefundsStore.getState().refunds).toHaveLength(0);
  });

  it("stops counting toward the seller's statement and GRAPPlive's revenue", () => {
    signIn(STAFF, "grapplive_staff", ["grapplive_staff"]);
    deliver("direct_momo");
    const id = group().id;
    expect(statementLines(orders().orders, "s1", [])[0].voided).toBe(false);
    expect(revenueSummary(orders().orders, []).ordersDelivered).toBe(1);

    orders().voidGroup(id, "Fake order");
    const [line] = statementLines(orders().orders, "s1", []);
    expect(line).toMatchObject({ voided: true, refunded: true, commissionGHS: 0, balanceEffectGHS: 0 });
    expect(revenueSummary(orders().orders, [])).toMatchObject({ ordersDelivered: 0, totalGHS: 0 });
  });
});

describe("how an actor reads", () => {
  it("is the role and the last four characters of who", () => {
    expect(actorText({ role: "buyer", id: "+233501234567" })).toBe("Buyer (…4567)");
    expect(actorText({ role: "staff" })).toBe("GRAPPlive staff");
    expect(actorText(undefined)).toBe("Unknown");
  });
});

describe("the never-delete rule", () => {
  // Orders, deliveries, refunds, disputes, cash and payouts are the money trail:
  // they are corrected with new entries (cancel, void, refund) and never removed.
  // If a delete-style action is ever added to one of these stores, this fails.
  const forbidden = /^(delete|remove|clear|purge|destroy|wipe)/i;
  const stores = {
    orders: useOrdersStore,
    deliveries: useDeliveryStore,
    refunds: useRefundsStore,
    disputes: useDisputesStore,
    cashLedger: useCashLedgerStore,
    payouts: usePayoutsStore,
    rider: useRiderStore,
    reviews: useReviewsStore,
    verification: useVerificationStore,
    salesBook: useSalesBookStore, // phase 6a: voided or corrected, never removed
    shopTeam: useShopTeamStore, // an attendant who leaves is disabled, not removed
    riderId: useRiderIdStore, // decisions are records; only the ID photos are removed, by design
  };

  for (const [name, store] of Object.entries(stores)) {
    it(`${name} has no action that deletes records`, () => {
      const actions = Object.entries(store.getState())
        .filter(([, v]) => typeof v === "function")
        .map(([k]) => k);
      expect(actions.filter((a) => forbidden.test(a))).toEqual([]);
    });
  }
});
