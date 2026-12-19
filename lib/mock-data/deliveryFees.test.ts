import { describe, it, expect, beforeEach } from "vitest";
import { deliveryFeeFor, deliveryFeePayer } from "./deliveryFees";
import { groupPayable, groupTotal, type PaymentMethod } from "./orders";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { useDeliveryStore } from "@/lib/store/useDeliveryStore";
import { useCashLedgerStore } from "@/lib/store/useCashLedgerStore";
import { useRiderStore } from "@/lib/store/useRiderStore";
import { useRiderIdentityStore } from "@/lib/store/useRiderIdentityStore";
import { useAppStore } from "@/lib/store/useAppStore";
import { useLocationStore } from "@/lib/store/useLocationStore";
import { requestDeliveryForGroup } from "@/lib/delivery/dispatch";
import { riderPayFor } from "@/lib/mock-data/deliveries";
import { availableToCashOut, keptFromCash, totalEarned } from "@/lib/delivery/earnings";
import { approveRiderIdForTests } from "@/lib/testing/riderId";
import { advanceForTests } from "@/lib/testing/delivery";

const item = { productId: "p1", itemName: "Dress", priceGHS: 100, quantity: 2 }; // GHS 200 of items
const input = (paymentMethod: PaymentMethod, sellerId = "s1") => ({
  sellerId,
  sellerName: "Shop",
  items: [item],
  paymentMethod,
});

describe("who pays for delivery", () => {
  it("GRAPPlive covers it for the paid opt-in; the buyer pays with every no-fee option", () => {
    expect(deliveryFeePayer("instant_confirm", 200)).toBe("grapplive");
    expect(deliveryFeePayer("direct_momo", 200)).toBe("buyer");
    expect(deliveryFeePayer("cash_on_delivery", 200)).toBe("buyer");
    expect(deliveryFeePayer("grapplive_fulfilled", 200)).toBe("buyer");
  });

  it("charges the buyer the full fee, or nothing when GRAPPlive covers it", () => {
    const buyerPays = deliveryFeeFor("direct_momo", "s1", "Accra", 200);
    expect(buyerPays.feeGHS).toBeGreaterThan(0);
    expect(buyerPays.chargedToBuyerGHS).toBe(buyerPays.feeGHS);

    const covered = deliveryFeeFor("instant_confirm", "s1", "Accra", 200);
    expect(covered.feeGHS).toBe(buyerPays.feeGHS); // the trip costs the same
    expect(covered.chargedToBuyerGHS).toBe(0);
  });

  it("is the same every time for the same seller and area (checkout matches the order)", () => {
    expect(deliveryFeeFor("direct_momo", "s1", "Accra", 200)).toEqual(deliveryFeeFor("direct_momo", "s1", "Accra", 200));
  });
});

describe("delivery fees on orders, deliveries and earnings", () => {
  const store = () => useDeliveryStore.getState();
  const ledger = () => useCashLedgerStore.getState();
  const groupAt = (i: number) => useOrdersStore.getState().orders[0].groups[i];

  beforeEach(() => {
    useOrdersStore.setState({ orders: [], hasHydrated: true });
    useDeliveryStore.setState({ deliveries: [], hasHydrated: true });
    useCashLedgerStore.setState({ entries: [], hasHydrated: true });
    useRiderStore.setState({ onlineByRider: {}, cashOutsByRider: {}, hasHydrated: true });
    useRiderIdentityStore.setState({ identitiesByPhone: {}, hasHydrated: true });
    useAppStore.setState({ phone: "+233501234567", isVerified: true, roles: [], activeRole: null });
    useLocationStore.setState({ areaName: "Accra" });
  });

  function riderOnline() {
    const id = useRiderIdentityStore
      .getState()
      .getOrCreateRiderId("+233509999999", { name: "Kwesi", vehicle: "motorbike", area: "Accra" });
    approveRiderIdForTests(id);
    useRiderStore.getState().setOnline(id, true);
    return id;
  }

  function deliverFirstOrder(rider: string) {
    requestDeliveryForGroup(groupAt(0).id);
    const d = store().deliveries[0];
    store().acceptOffer(d.id, rider);
    advanceForTests(d.id, rider);
    advanceForTests(d.id, rider);
    advanceForTests(d.id, rider);
    store().completeDelivery(d.id, rider, d.otp);
    return store().deliveries[0];
  }

  it("placeOrder records the fee and what the buyer is charged, per seller", () => {
    useOrdersStore.getState().placeOrder([input("direct_momo", "s1"), input("direct_momo", "s2")]);
    const [a, b] = useOrdersStore.getState().orders[0].groups;
    expect(a.deliveryFeeGHS).toBe(deliveryFeeFor("direct_momo", "s1", "Accra", 200).feeGHS);
    expect(b.deliveryFeeGHS).toBe(deliveryFeeFor("direct_momo", "s2", "Accra", 200).feeGHS);
    expect(a.deliveryFeeChargedGHS).toBe(a.deliveryFeeGHS);
    expect(groupPayable(a)).toBe(groupTotal(a) + a.deliveryFeeGHS!);
  });

  it("with Instant Confirm the buyer is charged no delivery, but the rider is still paid", () => {
    useOrdersStore.getState().placeOrder([input("instant_confirm")]);
    const g = groupAt(0);
    expect(g.deliveryFeeChargedGHS).toBe(0);
    expect(groupPayable(g)).toBe(groupTotal(g));

    const rider = riderOnline();
    const d = deliverFirstOrder(rider);
    expect(d.feeGHS).toBe(g.deliveryFeeGHS); // the trip costs the full fee
    expect(d.riderPayGHS).toBe(g.riderPayGHS); // the rider is paid their share of it
    expect(availableToCashOut(store().deliveries, [], rider)).toBe(g.riderPayGHS);
  });

  it("an order from before delivery fees existed still works (nothing charged)", () => {
    useOrdersStore.getState().placeOrder([input("direct_momo")]);
    const old = { ...groupAt(0), deliveryFeeGHS: undefined, deliveryFeeChargedGHS: undefined };
    expect(groupPayable(old)).toBe(groupTotal(old));
  });

  it("cash on delivery collects items + delivery; the rider keeps the fee and owes only the items", () => {
    useOrdersStore.getState().placeOrder([input("cash_on_delivery")]);
    const g = groupAt(0);
    const rider = riderOnline();
    requestDeliveryForGroup(g.id);

    const offered = store().deliveries[0];
    expect(offered.codAmountGHS).toBe(200 + g.deliveryFeeGHS!);
    expect(offered.feePaidInCash).toBe(true);

    const d = deliverFirstOrder(rider);
    expect(d.status).toBe("delivered");
    expect(ledger().entries[0].amountGHS).toBe(200); // only the items go to the seller
  });

  it("a fee kept from cash is earned but not paid out a second time", () => {
    useOrdersStore.getState().placeOrder([input("cash_on_delivery")]);
    const g = groupAt(0);
    const rider = riderOnline();
    deliverFirstOrder(rider);

    // The rider earns their share but physically kept the whole fee from the
    // cash, so nothing is paid out and GRAPPlive's share is owed back.
    expect(totalEarned(store().deliveries, rider)).toBe(g.riderPayGHS);
    expect(keptFromCash(store().deliveries, rider)).toBe(g.deliveryFeeGHS);
    expect(availableToCashOut(store().deliveries, [], rider)).toBe(0);
  });

  it("a prepaid order (Direct MoMo) collects no cash and pays the rider through earnings", () => {
    useOrdersStore.getState().placeOrder([input("direct_momo")]);
    const g = groupAt(0);
    useOrdersStore.setState({
      orders: [{ ...useOrdersStore.getState().orders[0], groups: [{ ...g, status: "ready_to_pack" }] }],
    });
    const rider = riderOnline();
    const d = deliverFirstOrder(rider);

    expect(d.codAmountGHS).toBe(0);
    expect(d.feePaidInCash).toBeFalsy();
    expect(ledger().entries).toHaveLength(0);
    expect(availableToCashOut(store().deliveries, [], rider)).toBe(g.riderPayGHS);
  });

  it("is fixed on the order when it is placed: the fee minus GRAPPlive's 15%", () => {
    useOrdersStore.getState().placeOrder([input("direct_momo")]);
    const g = useOrdersStore.getState().orders[0].groups[0];
    const fee = g.deliveryFeeGHS!;
    expect(g.riderPayGHS).toBe(Math.round((fee - Math.round(fee * 0.15 * 100) / 100) * 100) / 100);
    expect(g.riderPayGHS!).toBeLessThan(fee);
  });

  it("an older delivery with no stored share pays the full fee", () => {
    expect(riderPayFor({ feeGHS: 15 })).toBe(15);
    expect(riderPayFor({ feeGHS: 15, riderPayGHS: 12.75 })).toBe(12.75);
  });

  it("GRAPPlive's share of a cash-kept fee comes off the next cash-out and carries over", () => {
    // First a cash delivery where the rider keeps the whole fee from the cash...
    useOrdersStore.getState().placeOrder([input("cash_on_delivery")]);
    const cash = useOrdersStore.getState().orders[0].groups[0];
    const rider = riderOnline();
    deliverFirstOrder(rider);
    const share = cash.deliveryFeeGHS! - cash.riderPayGHS!;
    expect(share).toBeGreaterThan(0);

    // ...then a prepaid one: its pay first covers what the rider owes.
    useOrdersStore.getState().placeOrder([input("instant_confirm")]);
    const prepaid = useOrdersStore.getState().orders[0].groups[0];
    useOrdersStore.setState({
      orders: [{ ...useOrdersStore.getState().orders[0], groups: [{ ...prepaid, status: "ready_to_pack" }] }],
    });
    requestDeliveryForGroup(prepaid.id);
    const second = store().deliveries.find((d) => d.orderGroupId === prepaid.id)!;
    store().acceptOffer(second.id, rider);
    advanceForTests(second.id, rider);
    advanceForTests(second.id, rider);
    advanceForTests(second.id, rider);
    store().completeDelivery(second.id, rider, second.otp);
    const expected = Math.round((prepaid.riderPayGHS! - share) * 100) / 100;
    expect(availableToCashOut(store().deliveries, [], rider)).toBe(Math.max(0, expected));
  });
});
