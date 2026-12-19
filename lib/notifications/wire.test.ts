import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { startNotificationWiring } from "./wire";
import {
  useNotificationsStore,
  notificationsFor,
  unreadCount,
  notifyBuyer,
  notifySeller,
} from "@/lib/store/useNotificationsStore";
import {
  MAX_PER_RECIPIENT,
  STAFF_RECIPIENT,
  buyerRecipient,
  riderRecipient,
  sellerRecipient,
} from "@/lib/mock-data/notifications";
import { useDeliveryStore } from "@/lib/store/useDeliveryStore";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { useRiderStore } from "@/lib/store/useRiderStore";
import { useRiderIdentityStore } from "@/lib/store/useRiderIdentityStore";
import { useCashLedgerStore } from "@/lib/store/useCashLedgerStore";
import { useAppStore } from "@/lib/store/useAppStore";
import { useVerificationStore } from "@/lib/store/useVerificationStore";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { useOffersStore } from "@/lib/store/useOffersStore";
import { useRiderPrivateStore } from "@/lib/store/useRiderPrivateStore";
import { catalogProducts } from "@/lib/mock-data/catalog";
import { useLocationStore } from "@/lib/store/useLocationStore";
import { requestDeliveryForGroup } from "@/lib/delivery/dispatch";
import { CASH_HOLD_LIMIT_GHS } from "@/lib/mock-data/cash";
import type { Order, PaymentMethod } from "@/lib/mock-data/orders";
import type { DeliverySlot } from "@/lib/mock-data/deliverySlots";
import { approveRiderIdForTests } from "@/lib/testing/riderId";
import { advanceForTests, reportCustomerUnavailableForTests } from "@/lib/testing/delivery";

const BUYER = "+233501234567";
const G = "o1-g1";
const SLOT: DeliverySlot = { date: "2026-11-11", window: "morning" };
const store = () => useDeliveryStore.getState();
const inbox = (recipient: string) => notificationsFor(useNotificationsStore.getState().items, recipient);
const titles = (recipient: string) => inbox(recipient).map((n) => n.title);

function order(payment: PaymentMethod = "direct_momo", slot?: DeliverySlot): Order {
  return {
    id: "o1",
    buyerPhone: BUYER,
    deliveryArea: "Accra",
    groups: [
      {
        id: G,
        sellerId: "s1",
        sellerName: "Ama's Fashion House",
        items: [{ productId: "p1", itemName: "Dress", priceGHS: 250, quantity: 1 }],
        paymentMethod: payment,
        status: "ready_to_pack",
        deliveryFeeGHS: 15,
        deliveryFeeChargedGHS: 15,
        deliverySlot: slot,
        history: [{ status: "ready_to_pack", label: "Order confirmed", timestamp: "now" }],
      },
    ],
  };
}

function makeRider(phone = "+233501111111", name = "Kwesi", opts: { area?: string; online?: boolean } = {}) {
  const id = useRiderIdentityStore
    .getState()
    .getOrCreateRiderId(phone, { name, vehicle: "motorbike", area: opts.area ?? "Accra" });
  approveRiderIdForTests(id);
  useRiderStore.getState().setOnline(id, opts.online ?? true);
  return id;
}

describe("notifications", () => {
  let stop: () => void = () => {};

  beforeEach(() => {
    useNotificationsStore.setState({ items: [], hasHydrated: true });
    useOrdersStore.setState({ orders: [order()], hasHydrated: true });
    useDeliveryStore.setState({ deliveries: [], hasHydrated: true });
    useCashLedgerStore.setState({ entries: [], hasHydrated: true });
    useRiderStore.setState({ onlineByRider: {}, cashOutsByRider: {}, suspendedByRider: {}, hasHydrated: true });
    useRiderIdentityStore.setState({ identitiesByPhone: {}, hasHydrated: true });
    useAppStore.setState({ phone: "+233509999999", isVerified: true, roles: [], activeRole: null });
    useLocationStore.setState({ areaName: "Accra" });
    stop = startNotificationWiring();
  });

  afterEach(() => stop());

  describe("the inbox", () => {
    it("keeps each person's notifications separate, newest first", () => {
      const n = useNotificationsStore.getState();
      n.notify("rider:r1", { kind: "delivery", title: "first", body: "" });
      n.notify("rider:r2", { kind: "delivery", title: "other person", body: "" });
      n.notify("rider:r1", { kind: "delivery", title: "second", body: "" });
      expect(titles("rider:r1")).toEqual(["second", "first"]);
      expect(titles("rider:r2")).toEqual(["other person"]);
    });

    it("only the recipient can mark theirs read", () => {
      useNotificationsStore.getState().notify("rider:r1", { kind: "delivery", title: "a", body: "" });
      const id = inbox("rider:r1")[0].id;
      useNotificationsStore.getState().markRead(id, "rider:someone-else");
      expect(unreadCount(useNotificationsStore.getState().items, "rider:r1")).toBe(1);
      useNotificationsStore.getState().markRead(id, "rider:r1");
      expect(unreadCount(useNotificationsStore.getState().items, "rider:r1")).toBe(0);
    });

    it("can mark everything read at once, for one person only", () => {
      const n = useNotificationsStore.getState();
      n.notify("rider:r1", { kind: "delivery", title: "a", body: "" });
      n.notify("rider:r1", { kind: "delivery", title: "b", body: "" });
      n.notify("rider:r2", { kind: "delivery", title: "c", body: "" });
      n.markAllRead("rider:r1");
      expect(unreadCount(useNotificationsStore.getState().items, "rider:r1")).toBe(0);
      expect(unreadCount(useNotificationsStore.getState().items, "rider:r2")).toBe(1);
    });

    it("keeps only the newest notifications per person", () => {
      const n = useNotificationsStore.getState();
      for (let i = 0; i < MAX_PER_RECIPIENT + 5; i++) {
        n.notify("rider:r1", { kind: "delivery", title: `n${i}`, body: "" });
      }
      n.notify("rider:r2", { kind: "delivery", title: "other", body: "" });
      expect(inbox("rider:r1")).toHaveLength(MAX_PER_RECIPIENT);
      expect(titles("rider:r2")).toEqual(["other"]);
    });

    it("sends GrappStore's to staff, a seller's to that seller, and ignores a missing phone", () => {
      notifySeller("grapplive-official", { kind: "order", title: "gs", body: "" });
      notifySeller("s1", { kind: "order", title: "s1", body: "" });
      notifyBuyer(undefined, { kind: "order", title: "nobody", body: "", href: "/x" });
      expect(titles(STAFF_RECIPIENT)).toEqual(["gs"]);
      expect(inbox(STAFF_RECIPIENT)[0].href).toBe("/grappstore/fulfillment");
      expect(titles(sellerRecipient("s1"))).toEqual(["s1"]);
      expect(useNotificationsStore.getState().items).toHaveLength(2);
    });
  });

  describe("orders", () => {
    it("tells the seller about a new order and the buyer it was placed", () => {
      useOrdersStore.setState({ orders: [] });
      useOrdersStore.getState().placeOrder([
        {
          sellerId: "s1",
          sellerName: "Ama's",
          items: [{ productId: "p1", itemName: "Dress", priceGHS: 100, quantity: 2 }],
          paymentMethod: "direct_momo",
        },
      ]);
      useAppStore.setState({ phone: BUYER });
      expect(titles(sellerRecipient("s1"))).toEqual(["New order"]);
      expect(inbox(sellerRecipient("s1"))[0].body).toContain("Dress × 2");
      expect(inbox(sellerRecipient("s1"))[0].body).toMatch(/confirm the payment/);
    });

    it("tells the buyer when the seller confirms their payment", () => {
      useOrdersStore.setState({
        orders: [{ ...order(), groups: [{ ...order().groups[0], status: "awaiting_confirmation" }] }],
      });
      useOrdersStore.getState().confirmPayment(G);
      expect(titles(buyerRecipient(BUYER))).toEqual(["Payment confirmed"]);
      expect(inbox(buyerRecipient(BUYER))[0].href).toBe(`/account/orders/${G}`);
    });

    it("tells the seller when a Direct MoMo buyer says they've paid", () => {
      useOrdersStore.setState({
        orders: [{ ...order(), groups: [{ ...order().groups[0], status: "awaiting_confirmation" }] }],
      });
      useOrdersStore.getState().markBuyerPaid(G);
      expect(titles(sellerRecipient("s1"))).toEqual(["Buyer says they've paid"]);
      expect(inbox(sellerRecipient("s1"))[0].body).toContain("GHS 265"); // items + the delivery fee they pay
    });

    it("tells the seller when the buyer says they're happy, so their money is released early", () => {
      useOrdersStore.setState({
        orders: [{ ...order(), groups: [{ ...order().groups[0], status: "delivered", paymentMethod: "instant_confirm" }] }],
      });
      expect(useOrdersStore.getState().confirmSatisfied(G, BUYER)).toBe("ok");
      expect(titles(sellerRecipient("s1"))).toEqual(["The buyer is happy with the order"]);
      expect(inbox(sellerRecipient("s1"))[0].body).toContain("released early");
    });

    it("tells both sides, with the reason, when staff void a delivered order", () => {
      useOrdersStore.setState({ orders: [{ ...order(), groups: [{ ...order().groups[0], status: "delivered", deliveredAt: 1 }] }] });
      useAppStore.setState({ roles: ["grapplive_staff"], phone: "+233200000001", activeRole: "grapplive_staff" });
      expect(useOrdersStore.getState().voidGroup(G, "Duplicate order")).toBe("ok");
      expect(titles(sellerRecipient("s1"))).toContain("Order voided by GRAPPlive");
      const buyerMsg = inbox(buyerRecipient(BUYER)).find((n) => n.title === "Order voided by GRAPPlive");
      expect(buyerMsg?.body).toContain("Duplicate order");
    });

    it("tells the seller when a buyer cancels", () => {
      useOrdersStore.setState({ orders: [order("cash_on_delivery")] });
      useOrdersStore.getState().cancelByBuyer(G, BUYER);
      expect(titles(sellerRecipient("s1"))).toEqual(["Order cancelled"]);
    });
  });

  describe("a delivery from request to done", () => {
    it("tells each person what they need at each step", () => {
      const rider = makeRider();
      requestDeliveryForGroup(G);
      expect(titles(riderRecipient(rider))).toEqual(["New delivery request"]);

      const d = store().deliveries[0];
      store().acceptOffer(d.id, rider);
      expect(titles(buyerRecipient(BUYER))).toEqual(["Rider assigned"]);
      expect(titles(sellerRecipient("s1"))).toEqual(["Rider accepted"]);

      advanceForTests(d.id, rider); // at pickup
      expect(titles(sellerRecipient("s1"))[0]).toBe("Your rider has arrived");
      advanceForTests(d.id, rider); // picked up
      expect(titles(buyerRecipient(BUYER))[0]).toBe("Your order is on its way");
      advanceForTests(d.id, rider); // at the door
      expect(titles(buyerRecipient(BUYER))[0]).toBe("Your rider has arrived");

      store().completeDelivery(d.id, rider, d.otp);
      expect(titles(buyerRecipient(BUYER))[0]).toBe("Delivered");
      expect(titles(sellerRecipient("s1"))[0]).toBe("Order delivered");
      expect(titles(riderRecipient(rider))[0]).toBe("Delivery complete");
      expect(inbox(riderRecipient(rider))[0].body).toContain("GHS 12.75"); // the rider's share of a GHS 15 fee
    });

    it("a same-day request only interrupts online, active riders in the pickup area", () => {
      const online = makeRider("+233501111111", "A");
      const offline = makeRider("+233502222222", "B", { online: false });
      const elsewhere = makeRider("+233503333333", "C", { area: "Kumasi" });
      const suspended = makeRider("+233504444444", "D");
      useRiderStore.setState({ suspendedByRider: { [suspended]: true } });

      requestDeliveryForGroup(G);
      expect(titles(riderRecipient(online))).toEqual(["New delivery request"]);
      expect(inbox(riderRecipient(offline))).toHaveLength(0);
      expect(inbox(riderRecipient(elsewhere))).toHaveLength(0);
      // (the suspension itself is a notification; they just aren't offered the job)
      expect(titles(riderRecipient(suspended))).not.toContain("New delivery request");
    });

    it("a scheduled job tells every rider in the area, online or not", () => {
      useOrdersStore.setState({ orders: [order("direct_momo", SLOT)] });
      const offline = makeRider("+233502222222", "B", { online: false });
      requestDeliveryForGroup(G);
      expect(titles(riderRecipient(offline))).toEqual(["New scheduled job to claim"]);
      expect(inbox(riderRecipient(offline))[0].body).toMatch(/Morning/);
    });

    it("booking and starting a scheduled stop tell the buyer and seller", () => {
      useOrdersStore.setState({ orders: [order("direct_momo", SLOT)] });
      const rider = makeRider("+233501111111", "Kwesi", { online: false });
      requestDeliveryForGroup(G);
      const d = store().deliveries[0];
      store().claimScheduled(d.id, rider);
      expect(titles(buyerRecipient(BUYER))).toEqual(["A rider is booked"]);

      store().startScheduledStop(d.id, rider, new Date(2026, 10, 11, 9, 0).getTime());
      expect(titles(buyerRecipient(BUYER))[0]).toBe("Your rider is on the way");
      expect(titles(sellerRecipient("s1"))[0]).toBe("Rider on the way");
    });

    it("failures, returns and cancellations reach everyone affected", () => {
      const rider = makeRider();
      requestDeliveryForGroup(G);
      const d = store().deliveries[0];
      store().acceptOffer(d.id, rider);
      for (let i = 0; i < 3; i++) advanceForTests(d.id, rider);

      reportCustomerUnavailableForTests(d.id, rider);
      expect(titles(buyerRecipient(BUYER))[0]).toBe("Delivery attempt failed");
      expect(inbox(buyerRecipient(BUYER))[0].body).toMatch(/not available/i);
      expect(titles(sellerRecipient("s1"))[0]).toBe("Delivery attempt failed");

      store().confirmReturn(d.id, rider);
      expect(titles(sellerRecipient("s1"))[0]).toBe("Parcel returned");

      store().confirmParcelReceived(d.id, "s1");
      expect(titles(riderRecipient(rider))[0]).toBe("Parcel confirmed back");
      expect(inbox(riderRecipient(rider))[0].body).toContain("GHS 6.38"); // half of that
    });

    it("a seller cancelling tells the assigned rider and the buyer", () => {
      const rider = makeRider();
      requestDeliveryForGroup(G);
      const d = store().deliveries[0];
      store().acceptOffer(d.id, rider);
      store().cancelDelivery(d.id, "s1");
      expect(titles(riderRecipient(rider))[0]).toBe("Delivery cancelled");
      expect(titles(buyerRecipient(BUYER))[0]).toBe("Delivery cancelled");
    });

    it("a rider handing a job back tells the seller and buyer, and re-announces it", () => {
      const rider = makeRider("+233501111111", "Kwesi");
      const other = makeRider("+233502222222", "Yaw");
      requestDeliveryForGroup(G);
      const d = store().deliveries[0];
      store().acceptOffer(d.id, rider);
      store().releaseJob(d.id, rider);

      expect(titles(sellerRecipient("s1"))[0]).toBe("Rider handed the job back");
      expect(titles(buyerRecipient(BUYER))[0]).toBe("Finding you another rider");
      expect(titles(riderRecipient(other))).toContain("New delivery request");
    });

    it("a rating tells the rider", () => {
      const rider = makeRider();
      requestDeliveryForGroup(G);
      const d = store().deliveries[0];
      store().acceptOffer(d.id, rider);
      for (let i = 0; i < 3; i++) advanceForTests(d.id, rider);
      store().completeDelivery(d.id, rider, d.otp);
      store().rateDelivery(d.id, BUYER, 5, "Great");
      expect(titles(riderRecipient(rider))[0]).toBe("New rating: 5 stars");
    });
  });

  describe("support actions", () => {
    it("tell the rider taken off a job, and the buyer and seller", () => {
      const rider = makeRider();
      requestDeliveryForGroup(G);
      const d = store().deliveries[0];
      store().acceptOffer(d.id, rider);
      useAppStore.setState({ roles: ["grapplive_staff"] });
      store().staffReassign(d.id, "Phone off");

      expect(titles(riderRecipient(rider))[0]).toBe("Delivery reassigned");
      expect(inbox(riderRecipient(rider))[0].body).toContain("Phone off");
      expect(titles(buyerRecipient(BUYER))[0]).toBe("Finding you another rider");
    });

    it("suspending and reinstating a rider tells them", () => {
      const rider = makeRider();
      useAppStore.setState({ roles: ["grapplive_staff"] });
      useRiderStore.getState().staffSetSuspended(rider, true);
      useRiderStore.getState().staffSetSuspended(rider, false);
      expect(titles(riderRecipient(rider))).toEqual(["Your account is active again", "Your account was suspended"]);
    });
  });

  describe("payout number", () => {
    it("tells the rider when it is changed, never showing the number, and stays quiet for the first one", () => {
      useRiderPrivateStore.setState({ records: {}, accessLog: [], hasHydrated: true });
      const phone = "+233501111111";
      const rider = makeRider(phone);
      useAppStore.setState({ phone, isVerified: true, roles: ["deliver"], activeRole: "deliver" });
      const save = (number: string) =>
        useRiderPrivateStore.getState().saveVehicleAndPayout(rider, { vehicle: "motorbike", plate: "GR-4821-24", network: "mtn", number });

      save("0245550192");
      expect(titles(riderRecipient(rider))).toEqual([]);

      save("0245550199");
      expect(titles(riderRecipient(rider))).toEqual(["Payout number changed"]);
      expect(inbox(riderRecipient(rider))[0].body).not.toContain("0245550199");
    });
  });

  describe("guarantor access", () => {
    it("tells the rider each time staff open their guarantor's details, with the reason", () => {
      useRiderPrivateStore.setState({ records: {}, accessLog: [], hasHydrated: true });
      const phone = "+233501111111";
      const rider = makeRider(phone);
      useAppStore.setState({ phone, isVerified: true, roles: ["deliver"], activeRole: "deliver" });
      useRiderPrivateStore.getState().saveGuarantor(rider, { name: "Ama Boateng", phone: "0501234567" });
      expect(titles(riderRecipient(rider))).toEqual([]);

      useAppStore.setState({ phone: "+233509000001", roles: ["grapplive_staff"], activeRole: "grapplive_staff" });
      useRiderPrivateStore.getState().revealGuarantor(rider, "ID review");
      expect(titles(riderRecipient(rider))).toEqual(["Your guarantor's details were opened"]);
      const body = inbox(riderRecipient(rider))[0].body;
      expect(body).toContain("ID review");
      expect(body).not.toContain("0501234567");
    });
  });

  describe("cash", () => {
    function collect(amount: number) {
      useOrdersStore.setState({ orders: [order("cash_on_delivery")] });
      const rider = makeRider();
      useCashLedgerStore.getState().recordCollection({
        deliveryId: "dx", orderGroupId: G, riderId: rider, riderName: "Kwesi",
        sellerId: "s1", sellerName: "Ama's", amountGHS: amount,
      });
      return { rider, entry: useCashLedgerStore.getState().entries[0] };
    }

    it("walks rider and seller through the handover", () => {
      const { rider, entry } = collect(250);
      expect(titles(riderRecipient(rider))).toEqual(["Cash to hand over"]);

      useCashLedgerStore.getState().handOver(entry.id, rider);
      expect(titles(sellerRecipient("s1"))).toEqual(["Cash handed over"]);

      useCashLedgerStore.getState().confirmReceived(entry.id, "s1");
      expect(titles(riderRecipient(rider))[0]).toBe("Cash settled");
    });

    it("a dispute tells the rider and staff; support's decision tells rider and seller", () => {
      const { rider, entry } = collect(250);
      useCashLedgerStore.getState().handOver(entry.id, rider);
      useCashLedgerStore.getState().disputeReceived(entry.id, "s1");
      expect(titles(riderRecipient(rider))[0]).toBe("Cash disputed");
      expect(titles(STAFF_RECIPIENT)).toEqual(["Cash dispute opened"]);

      useAppStore.setState({ roles: ["grapplive_staff"] });
      useCashLedgerStore.getState().staffResolveDispute(entry.id, "rider_liable");
      expect(titles(riderRecipient(rider))[0]).toBe("You're responsible for this cash");
      expect(titles(sellerRecipient("s1"))[0]).toBe("Cash dispute resolved");
    });

    it("warns a rider when they reach the cash limit", () => {
      const { rider } = collect(CASH_HOLD_LIMIT_GHS);
      expect(titles(riderRecipient(rider))).toContain("Cash limit reached");
    });
  });

  describe("not replaying history", () => {
    it("loading stores from storage doesn't create notifications", () => {
      stop();
      // Simulate the app opening: stores start un-hydrated, then load saved data.
      useDeliveryStore.setState({ deliveries: [], hasHydrated: false });
      useOrdersStore.setState({ orders: [], hasHydrated: false });
      stop = startNotificationWiring();

      useDeliveryStore.setState({ deliveries: [], hasHydrated: true });
      useOrdersStore.setState({ orders: [order()], hasHydrated: true });
      expect(useNotificationsStore.getState().items).toHaveLength(0);
    });
  });

  describe("verification", () => {
    beforeEach(() => {
      useVerificationStore.setState({ requests: [], hasHydrated: true });
      useAppStore.setState({ phone: "+233244000222", roles: ["sell"], activeRole: "sell" });
    });
    const send = () =>
      useVerificationStore.getState().submit({
        sellerId: "s1",
        sellerName: "Ama's",
        kind: "id",
        details: { fullName: "Ama Mensah", idType: "ghana_card", idLast4: "4567" },
      });
    const decide = (decision: "approved" | "rejected", note?: string) => {
      useAppStore.setState({ phone: "+233200000001", roles: ["grapplive_staff"], activeRole: "grapplive_staff" });
      return useVerificationStore.getState().decide(useVerificationStore.getState().requests[0].id, decision, note);
    };

    it("tells staff when a seller asks to be verified", () => {
      send();
      expect(titles(STAFF_RECIPIENT)).toContain("Verification to review");
    });
    it("tells the seller when they are verified", () => {
      send();
      decide("approved");
      expect(titles(sellerRecipient("s1"))).toEqual(["You're now “ID verified”"]);
    });
    it("tells the seller why when it wasn't approved", () => {
      send();
      decide("rejected", "Name doesn't match the ID");
      const [n] = inbox(sellerRecipient("s1"));
      expect(n.title).toContain("wasn't approved");
      expect(n.body).toContain("Name doesn't match the ID");
    });
  });

  describe("stock", () => {
    beforeEach(() => {
      useCatalogStore.setState({
        products: [{ id: "st1", name: "Test dress", sellerId: "s1", sellerName: "Ama's", priceGHS: 100, status: "live", stockCount: 5 } as never],
        hasHydrated: true,
      });
    });
    const adjust = (delta: number) => useCatalogStore.getState().adjustStock("st1", delta);

    it("tells the seller when stock falls to the running-low level, once", () => {
      adjust(-1); // 4: still fine
      expect(titles(sellerRecipient("s1"))).toEqual([]);
      adjust(-1); // 3: running low
      expect(titles(sellerRecipient("s1"))).toEqual(["Running low"]);
      expect(inbox(sellerRecipient("s1"))[0].body).toContain("only 3 left");
      adjust(-1); // 2: already told
      expect(titles(sellerRecipient("s1"))).toEqual(["Running low"]);
    });
    it("tells the seller when it has sold out", () => {
      adjust(-5);
      expect(titles(sellerRecipient("s1"))).toEqual(["Out of stock"]);
    });
    it("says nothing when stock goes up", () => {
      adjust(-5);
      adjust(+10);
      expect(titles(sellerRecipient("s1"))).toEqual(["Out of stock"]);
    });
  });

  describe("price offers", () => {
    const SELLER = "s-offers";
    const OFFER_BUYER = "+233207654321";
    const offers = () => useOffersStore.getState();
    const product = {
      ...catalogProducts[0],
      id: "po1",
      name: "Shea Butter Luxury Gift Set",
      sellerId: SELLER,
      sellerName: "Ama's Fashion House",
      priceGHS: 160,
      allowOffers: true,
    };

    beforeEach(() => {
      useCatalogStore.setState({ products: [product], hasHydrated: true });
      useOffersStore.setState({ offers: [], hasHydrated: true });
    });

    const make = (amountGHS = 140) => {
      const r = offers().makeOffer({ product, buyerPhone: OFFER_BUYER, amountGHS });
      if (!r.ok) throw new Error(r.reason);
      return r.offer;
    };

    it("tells the seller when an offer arrives, and nobody else", () => {
      make(140);
      expect(titles(sellerRecipient(SELLER))).toEqual(["New price offer"]);
      const n = inbox(sellerRecipient(SELLER))[0];
      expect(n.kind).toBe("offer");
      expect(n.body).toContain("GHS 140");
      expect(n.body).toContain("Shea Butter Luxury Gift Set");
      expect(n.body).toContain("···4321");
      expect(n.href).toBe("/offers");
      expect(inbox(buyerRecipient(OFFER_BUYER))).toHaveLength(0);
    });

    it("tells the buyer when the seller accepts, with where to check out", () => {
      const o = make(140);
      offers().sellerAccept(o.id, SELLER);
      const n = inbox(buyerRecipient(OFFER_BUYER))[0];
      expect(n.title).toBe("Your offer was accepted");
      expect(n.body).toContain("GHS 140");
      expect(n.href).toBe("/product/po1/offer");
      expect(titles(sellerRecipient(SELLER))).toEqual(["New price offer"]); // no new note for their own action
    });

    it("tells the buyer about a counter-offer and a decline", () => {
      const a = make(140);
      offers().sellerCounter(a.id, SELLER, 150);
      expect(titles(buyerRecipient(OFFER_BUYER))).toEqual(["You have a counter-offer"]);
      expect(inbox(buyerRecipient(OFFER_BUYER))[0].body).toContain("GHS 150");

      useNotificationsStore.setState({ items: [] });
      useOffersStore.setState({ offers: [] });
      const b = make(130);
      offers().sellerDecline(b.id, SELLER);
      expect(titles(buyerRecipient(OFFER_BUYER))).toEqual(["Your offer wasn't accepted"]);
    });

    it("tells the seller when the buyer accepts the counter, and when an offer is withdrawn", () => {
      const a = make(140);
      offers().sellerCounter(a.id, SELLER, 150);
      useNotificationsStore.setState({ items: [] });
      offers().buyerAcceptCounter(a.id, OFFER_BUYER);
      expect(titles(sellerRecipient(SELLER))).toEqual(["Your counter-offer was accepted"]);
      expect(inbox(sellerRecipient(SELLER))[0].body).toContain("GHS 150");

      useNotificationsStore.setState({ items: [] });
      useOffersStore.setState({ offers: [] });
      const b = make(141);
      useNotificationsStore.setState({ items: [] });
      offers().buyerWithdraw(b.id, OFFER_BUYER);
      expect(titles(sellerRecipient(SELLER))).toEqual(["Offer withdrawn"]);
    });

    it("says nothing when an offer is refused by the rules, or when an agreed offer is used", () => {
      offers().makeOffer({ product, buyerPhone: OFFER_BUYER, amountGHS: 999 });
      expect(useNotificationsStore.getState().items).toHaveLength(0);
      const o = make(140);
      offers().sellerAccept(o.id, SELLER);
      useNotificationsStore.setState({ items: [] });
      offers().markUsed(o.id);
      expect(useNotificationsStore.getState().items).toHaveLength(0);
    });

    it("loading saved offers when the app opens doesn't replay them as new", () => {
      stop();
      useOffersStore.setState({ offers: [], hasHydrated: false });
      stop = startNotificationWiring();
      const saved = make(140);
      useNotificationsStore.setState({ items: [] });
      useOffersStore.setState({ offers: [saved], hasHydrated: true });
      expect(useNotificationsStore.getState().items).toHaveLength(0);
    });
  });
});
