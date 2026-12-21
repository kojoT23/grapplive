import { describe, it, expect, beforeEach } from "vitest";
import { useOrdersStore } from "./useOrdersStore";
import { useDeliveryStore } from "./useDeliveryStore";
import { useRiderStore } from "./useRiderStore";
import { useRiderIdentityStore } from "./useRiderIdentityStore";
import { useCashLedgerStore } from "./useCashLedgerStore";
import { useAppStore } from "./useAppStore";
import { requestDeliveryForGroup } from "@/lib/delivery/dispatch";
import { approveRiderIdForTests } from "@/lib/testing/riderId";
import { advanceForTests } from "@/lib/testing/delivery";
import type { PaymentMethod } from "@/lib/mock-data/orders";

const BUYER = "+233501234567";
const o = () => useOrdersStore.getState();
const d = () => useDeliveryStore.getState();
const g = () => o().orders[0].groups[0];
const last = () => d().deliveries[d().deliveries.length - 1];

function place(paymentMethod: PaymentMethod) {
  o().placeOrder([{ sellerId: "s1", sellerName: "Ama", paymentMethod,
    items: [{ productId: "p1", itemName: "Dress", priceGHS: 100, quantity: 1 }] }]);
  return g().id;
}
function rider() {
  const id = useRiderIdentityStore.getState().getOrCreateRiderId("+233501111111", { name: "Kwesi", vehicle: "motorbike", area: "Accra" });
  approveRiderIdForTests(id);
  useRiderStore.getState().setOnline(id, true);
  return id;
}

beforeEach(() => {
  useAppStore.setState({ phone: BUYER });
  useOrdersStore.setState({ orders: [], hasHydrated: true });
  useDeliveryStore.setState({ deliveries: [], hasHydrated: true });
  useCashLedgerStore.setState({ entries: [], hasHydrated: true });
});

describe("order flow across buyer, seller and rider", () => {
  for (const pm of ["instant_confirm", "direct_momo", "cash_on_delivery"] as PaymentMethod[]) {
    it(`goes from checkout to a happy buyer: ${pm}`, () => {
      const id = place(pm), r = rider();
      if (pm === "direct_momo") { o().markBuyerPaid(id); o().confirmPayment(id); }
      requestDeliveryForGroup(id);
      const del = last().id;
      expect(d().acceptOffer(del, r)).toBe("ok");
      for (let i = 0; i < 3; i++) expect(advanceForTests(del, r)).toBe("ok");
      expect(d().completeDelivery(del, r, last().otp)).toBe("ok");
      expect(g().status).toBe("delivered");
      expect(o().confirmSatisfied(id, BUYER)).toBe("ok");
      expect(useCashLedgerStore.getState().entries).toHaveLength(pm === "cash_on_delivery" ? 1 : 0);
    });
  }

  it("does not send a rider for a cancelled order", () => {
    const id = place("instant_confirm");
    o().cancelByBuyer(id, BUYER);
    requestDeliveryForGroup(id);
    expect(g().status).toBe("cancelled");
    expect(d().deliveries).toHaveLength(0);
  });

  it("does not send a rider before a Direct MoMo payment is confirmed", () => {
    const id = place("direct_momo");
    requestDeliveryForGroup(id);
    expect(g().status).toBe("awaiting_confirmation");
    expect(d().deliveries).toHaveLength(0);
  });
});
