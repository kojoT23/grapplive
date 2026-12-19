import { beforeEach, describe, expect, it } from "vitest";
import { useDeliveryStore } from "./useDeliveryStore";
import { useOrdersStore } from "./useOrdersStore";
import { useRiderStore } from "./useRiderStore";
import { useRiderIdentityStore } from "./useRiderIdentityStore";
import { requestDeliveryForGroup } from "@/lib/delivery/dispatch";
import { OTP_MAX_ATTEMPTS } from "@/lib/mock-data/deliveries";
import { MIN_CALL_ATTEMPTS, WAIT_MINUTES } from "@/lib/delivery/handover";
import type { Order } from "@/lib/mock-data/orders";
import { approveRiderIdForTests } from "@/lib/testing/riderId";

const GROUP = "o77-g1";
const store = () => useDeliveryStore.getState();
const MIN = 60_000;

function order(): Order {
  return {
    id: "o77",
    buyerPhone: "+233501234567",
    deliveryArea: "Accra",
    groups: [
      {
        id: GROUP,
        sellerId: "s1",
        sellerName: "Ama's Fashion House",
        items: [{ productId: "p1", itemName: "Dress", priceGHS: 100, quantity: 1 }],
        paymentMethod: "instant_confirm",
        status: "ready_to_pack",
        history: [],
      },
    ],
  };
}

function rider(phone = "+233509999999") {
  const id = useRiderIdentityStore.getState().getOrCreateRiderId(phone, { name: "Kwesi", vehicle: "motorbike", area: "Accra" });
  approveRiderIdForTests(id);
  useRiderStore.getState().setOnline(id, true);
  return id;
}

// A real request from the seller (so it gets the safeguards), accepted and with the rider at the seller.
function atPickup() {
  const r = rider();
  requestDeliveryForGroup(GROUP);
  const id = store().deliveries[0].id;
  store().acceptOffer(id, r);
  store().advance(id, r); // arrived at the seller
  return { id, r, d: () => store().deliveries[0] };
}

function atDoor() {
  const x = atPickup();
  store().confirmPickup(x.id, x.r, x.d().pickupCode as string);
  store().advance(x.id, x.r); // arrived at the buyer
  return x;
}

beforeEach(() => {
  useOrdersStore.setState({ orders: [order()], hasHydrated: true });
  useDeliveryStore.setState({ deliveries: [], hasHydrated: true });
  useRiderStore.setState({ onlineByRider: {}, hasHydrated: true });
  useRiderIdentityStore.setState({ identitiesByPhone: {}, hasHydrated: true });
});

describe("the pickup code", () => {
  it("a delivery the seller requests carries a pickup code and the wait rule", () => {
    atPickup();
    const d = store().deliveries[0];
    expect(d.pickupCode).toMatch(/^\d{4}$/);
    expect(d.pickupCode).not.toBe(d.otp);
    expect(d.requireWait).toBe(true);
  });

  it("the parcel cannot be taken with a plain step, only with the code", () => {
    const { id, r, d } = atPickup();
    expect(store().advance(id, r)).toBe("invalid");
    expect(d().status).toBe("at_pickup");
    expect(store().confirmPickup(id, r, d().pickupCode as string)).toBe("ok");
    expect(d().status).toBe("out_for_delivery");
    expect(useOrdersStore.getState().orders[0].groups[0].status).toBe("out_for_delivery");
  });

  it("a wrong code is refused and counted, and the code locks after too many wrong tries", () => {
    const { id, r, d } = atPickup();
    const wrong = d().pickupCode === "0000" ? "1111" : "0000";
    for (let i = 1; i < OTP_MAX_ATTEMPTS; i++) expect(store().confirmPickup(id, r, wrong)).toBe("wrong_code");
    expect(store().confirmPickup(id, r, wrong)).toBe("locked");
    expect(store().confirmPickup(id, r, d().pickupCode as string)).toBe("locked"); // even the right one
    expect(d().status).toBe("at_pickup");
  });

  it("only the assigned rider, only at the seller", () => {
    const { id, r, d } = atPickup();
    const stranger = rider("+233508888888");
    expect(store().confirmPickup(id, stranger, d().pickupCode as string)).toBe("invalid");
    store().confirmPickup(id, r, d().pickupCode as string);
    expect(store().confirmPickup(id, r, d().pickupCode as string)).toBe("invalid"); // already picked up
  });

  it("a delivery made before the safeguard (no code) still starts with the plain step", () => {
    const r = rider();
    store().createDelivery({
      orderGroupId: GROUP, sellerId: "s1", sellerName: "Ama", pickupArea: "Accra", dropoffArea: "Accra", customerPhone: "+233501234567", codAmountGHS: 0,
    });
    const id = store().deliveries[0].id;
    store().acceptOffer(id, r);
    expect(store().deliveries[0].pickupCode).toBeUndefined();
    expect(store().advance(id, r)).toBe("ok");
    expect(store().advance(id, r)).toBe("ok"); // picked up, no code asked
    expect(store().deliveries[0].status).toBe("out_for_delivery");
    expect(store().confirmPickup(id, r, "1234")).toBe("invalid");
  });
});

describe("waiting before 'customer not available'", () => {
  it("is refused on the way and straight after arriving", () => {
    const { id, r, d } = atDoor();
    expect(store().reportFailure(id, r, "customer_unavailable")).toBe("too_early");
    expect(d().status).toBe("at_dropoff");
  });

  it("needs the calls as well as the time", () => {
    const { id, r, d } = atDoor();
    store().logCallAttempt(id, r, Date.now() + 5 * MIN);
    useDeliveryStore.setState((s) => ({
      deliveries: s.deliveries.map((x) => ({ ...x, history: x.history.map((h) => (h.status === "at_dropoff" ? { ...h, at: Date.now() - (WAIT_MINUTES + 1) * MIN } : h)) })),
    }));
    expect(d().callAttempts).toHaveLength(1);
    expect(store().reportFailure(id, r, "customer_unavailable")).toBe("too_early"); // one call is not enough
  });

  it("is allowed after the wait and the calls, and records what was tried for support", () => {
    const { id, r, d } = atDoor();
    useDeliveryStore.setState((s) => ({
      deliveries: s.deliveries.map((x) => ({
        ...x,
        history: x.history.map((h) => (h.status === "at_dropoff" ? { ...h, at: Date.now() - (WAIT_MINUTES + 1) * MIN } : h)),
      })),
    }));
    for (let i = 0; i < MIN_CALL_ATTEMPTS; i++) store().logCallAttempt(id, r);
    expect(store().reportFailure(id, r, "customer_unavailable")).toBe("ok");
    expect(d().status).toBe("returning");
    expect(d().history[d().history.length - 1].note).toMatch(/^Waited \d+ min, 2 call attempts from the app$/);
  });

  it("does not slow down reasons that do not depend on the customer answering", () => {
    const { id, r } = atDoor();
    expect(store().reportFailure(id, r, "customer_refused")).toBe("ok");
  });

  it("calls are only counted for the rider on the job, at the door", () => {
    const { id, r } = atPickup();
    expect(store().logCallAttempt(id, r)).toBe("invalid"); // not at the door yet
    const x = atDoorAgain();
    expect(store().logCallAttempt(x.id, "someone-else")).toBe("invalid");
    expect(store().logCallAttempt(x.id, x.r)).toBe("ok");
  });
});

// a second, separate job at the door
function atDoorAgain() {
  useOrdersStore.setState({ orders: [order()], hasHydrated: true });
  useDeliveryStore.setState({ deliveries: [], hasHydrated: true });
  return atDoor();
}
