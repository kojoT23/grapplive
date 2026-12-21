import { describe, it, expect, beforeEach } from "vitest";
import { useOrdersStore } from "./useOrdersStore";
import { useDeliveryStore } from "./useDeliveryStore";
import { useRiderStore } from "./useRiderStore";
import { useRiderIdentityStore } from "./useRiderIdentityStore";
import { useCatalogStore } from "./useCatalogStore";
import { useRefundsStore } from "./useRefundsStore";
import { useAppStore } from "./useAppStore";
import { requestDeliveryForGroup } from "@/lib/delivery/dispatch";
import { cancelledMessage } from "@/lib/orders/cancel";
import { groupPayable } from "@/lib/mock-data/orders";
import { approveRiderIdForTests } from "@/lib/testing/riderId";
import { advanceForTests, reportCustomerUnavailableForTests } from "@/lib/testing/delivery";
import type { PaymentMethod } from "@/lib/mock-data/orders";

const BUYER = "+233501234567";
const o = () => useOrdersStore.getState();
const d = () => useDeliveryStore.getState();
const g = () => o().orders[0].groups[0];
const last = () => d().deliveries[d().deliveries.length - 1];
const product = () => useCatalogStore.getState().products[0];
const refunds = () => useRefundsStore.getState().refunds.map((r) => r.amountGHS);

function place(paymentMethod: PaymentMethod) {
  o().placeOrder([{ sellerId: "s1", sellerName: "Ama", paymentMethod,
    items: [{ productId: product().id, itemName: "Item", priceGHS: 50, quantity: 1 }] }]);
}

function sendRider(steps: number) {
  const rider = useRiderIdentityStore.getState().getOrCreateRiderId("+233501111111", { name: "Kwesi", vehicle: "motorbike", area: "Accra" });
  approveRiderIdForTests(rider);
  useRiderStore.getState().setOnline(rider, true);
  requestDeliveryForGroup(g().id);
  d().acceptOffer(last().id, rider);
  for (let i = 0; i < steps; i++) advanceForTests(last().id, rider);
  return rider;
}

function failAtDoorAndReturn() {
  const rider = sendRider(3);
  reportCustomerUnavailableForTests(last().id, rider);
  d().confirmReturn(last().id, rider);
}

beforeEach(() => {
  useAppStore.setState({ phone: BUYER });
  useOrdersStore.setState({ orders: [], hasHydrated: true });
  useDeliveryStore.setState({ deliveries: [], hasHydrated: true });
  useRefundsStore.setState({ refunds: [], hasHydrated: true });
  useCatalogStore.setState((s) => ({ products: s.products.map((p, i) => (i === 0 ? { ...p, stockCount: 10 } : p)) }));
});

describe("cancelling after a failed delivery (7-B20)", () => {
  it("waits until the seller confirms the parcel is back", () => {
    place("instant_confirm");
    failAtDoorAndReturn();
    expect(o().cancelByBuyer(g().id, BUYER)).toBe("not_cancellable");
  });

  for (const who of ["buyer", "seller"] as const) {
    it(`lets the ${who} cancel a returned order, keeping the delivery fee and restocking`, () => {
      place("instant_confirm"); // below the free-delivery minimum, so the buyer paid the fee
      expect(groupPayable(g())).toBeGreaterThan(50);
      failAtDoorAndReturn();
      d().confirmParcelReceived(last().id, "s1");
      const result = who === "buyer" ? o().cancelByBuyer(g().id, BUYER) : o().cancelBySeller(g().id, "s1", "Other");
      expect(result).toBe("ok");
      expect(refunds()).toEqual([50]);
      expect(product().stockCount).toBe(10);
      expect(cancelledMessage(g(), 50)).toContain(who === "buyer" ? "You cancelled" : "The seller cancelled");
    });
  }

  it("refunds the fee too when the seller was the problem at pickup", () => {
    place("instant_confirm");
    const paid = groupPayable(g());
    const rider = sendRider(1);
    expect(d().reportFailure(last().id, rider, "seller_unavailable")).toBe("ok");
    expect(o().cancelByBuyer(g().id, BUYER)).toBe("ok");
    expect(refunds()).toEqual([paid]);
  });

  it("owes nothing back on cash on delivery", () => {
    place("cash_on_delivery");
    failAtDoorAndReturn();
    d().confirmParcelReceived(last().id, "s1");
    expect(o().cancelByBuyer(g().id, BUYER)).toBe("ok");
    expect(refunds()).toEqual([]);
    expect(cancelledMessage(g(), undefined)).toBe("You cancelled this order. Nothing was charged.");
  });

  it("stops cancelling again once a new rider is requested", () => {
    place("instant_confirm");
    failAtDoorAndReturn();
    d().confirmParcelReceived(last().id, "s1");
    requestDeliveryForGroup(g().id);
    expect(o().cancelByBuyer(g().id, BUYER)).toBe("not_cancellable");
  });
});
