import { beforeEach, describe, expect, it } from "vitest";
import type { Delivery } from "@/lib/mock-data/deliveries";
import { buyerRecipient, sellerRecipient } from "@/lib/mock-data/notifications";
import { notificationsFor, useNotificationsStore } from "@/lib/store/useNotificationsStore";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";
import {
  QUICK_UPDATE_GAP_MS,
  contactPhone,
  contactTarget,
  quickUpdatesFor,
  resetQuickUpdateMemory,
  sellerPhoneFor,
  sendQuickUpdate,
} from "./contact";

const BUYER = "+233245550192";
const T = 1_800_000_000_000;

function job(over: Partial<Delivery> = {}): Delivery {
  return {
    id: "d1",
    orderGroupId: "o1-g1",
    sellerId: "s9",
    sellerName: "Ama's Fashion",
    customerPhone: BUYER,
    riderId: "r1",
    riderName: "Kwesi",
    status: "heading_to_pickup",
    declinedBy: [],
    history: [],
    ...over,
  } as Delivery;
}
const inbox = (recipient: string) => notificationsFor(useNotificationsStore.getState().items, recipient);

beforeEach(() => {
  useNotificationsStore.setState({ items: [], hasHydrated: true });
  useSellerIdentityStore.setState({ identitiesByPhone: {}, hasHydrated: true });
  resetQuickUpdateMemory();
});

describe("who the rider talks to", () => {
  it("the seller before pickup and when bringing a parcel back, the buyer after pickup", () => {
    expect(contactTarget("heading_to_pickup")).toBe("seller");
    expect(contactTarget("at_pickup")).toBe("seller");
    expect(contactTarget("returning")).toBe("seller");
    expect(contactTarget("out_for_delivery")).toBe("buyer");
    expect(contactTarget("at_dropoff")).toBe("buyer");
  });
});

describe("quick updates", () => {
  it("never offer to send the delivery code or PIN", () => {
    const all = (["heading_to_pickup", "returning", "out_for_delivery", "at_dropoff"] as const).flatMap((s) => quickUpdatesFor(s));
    for (const u of all) expect(u.text).not.toMatch(/\bpin\b|share your code|send your code|otp/i);
    expect(quickUpdatesFor("at_dropoff").map((u) => u.text)).toContain("Please have your delivery code ready");
  });

  it("the returning job adds its own update for the seller", () => {
    expect(quickUpdatesFor("returning")[0].text).toMatch(/bringing the parcel back/);
    expect(quickUpdatesFor("heading_to_pickup").some((u) => /bringing the parcel back/.test(u.text))).toBe(false);
  });
});

describe("sending one", () => {
  it("tells the seller before pickup, without the rider's number", () => {
    expect(sendQuickUpdate(job(), "r1", "s_here", T)).toBe("ok");
    const [n] = inbox(sellerRecipient("s9"));
    expect(n.title).toBe("Rider update");
    expect(n.body).toBe("Kwesi: I've arrived at your shop.");
  });

  it("tells the buyer after pickup, with a link to their order", () => {
    expect(sendQuickUpdate(job({ status: "out_for_delivery" }), "r1", "b_outside", T)).toBe("ok");
    const [n] = inbox(buyerRecipient(BUYER));
    expect(n.body).toBe("Kwesi: I'm outside.");
    expect(n.href).toBe("/account/orders/o1-g1");
  });

  it("only the rider on the job can send, and only while it is active", () => {
    expect(sendQuickUpdate(job(), "r2", "s_here", T)).toBe("forbidden");
    expect(sendQuickUpdate(job({ status: "delivered" }), "r1", "s_here", T)).toBe("forbidden");
    expect(sendQuickUpdate(job({ riderId: null }), "r1", "s_here", T)).toBe("forbidden");
    expect(inbox(sellerRecipient("s9"))).toEqual([]);
  });

  it("refuses an update that is not on the list for this step", () => {
    expect(sendQuickUpdate(job(), "r1", "b_outside", T)).toBe("unknown");
    expect(sendQuickUpdate(job({ status: "out_for_delivery" }), "r1", "s_here", T)).toBe("unknown");
    expect(sendQuickUpdate(job(), "r1", "anything typed by hand", T)).toBe("unknown");
  });

  it("does not let the same update be sent again within a minute, then allows it", () => {
    expect(sendQuickUpdate(job(), "r1", "s_late", T)).toBe("ok");
    expect(sendQuickUpdate(job(), "r1", "s_late", T + 10_000)).toBe("too_soon");
    expect(sendQuickUpdate(job(), "r1", "s_otw", T + 10_000)).toBe("ok");
    expect(sendQuickUpdate(job(), "r1", "s_late", T + QUICK_UPDATE_GAP_MS)).toBe("ok");
    expect(inbox(sellerRecipient("s9"))).toHaveLength(3);
  });

  it("says so when the buyer has no number to reach", () => {
    expect(sendQuickUpdate(job({ status: "at_dropoff", customerPhone: "" }), "r1", "b_gate", T)).toBe("no_recipient");
  });
});

describe("who to call", () => {
  it("is the buyer's number after pickup and the seller's sign-in number before", () => {
    useSellerIdentityStore.setState({ identitiesByPhone: { "+233501112222": { id: "s9", phone: "+233501112222", name: "Ama", ordersCompleted: 0, replyTime: "" } } });
    expect(contactPhone(job())).toBe("+233501112222");
    expect(contactPhone(job({ status: "out_for_delivery" }))).toBe(BUYER);
  });
  it("is nothing when there is no number, and GrappStore has no seller number", () => {
    expect(sellerPhoneFor("nobody")).toBeNull();
    expect(sellerPhoneFor("grapplive-official")).toBeNull();
    expect(contactPhone(job({ status: "at_dropoff", customerPhone: "" }))).toBeNull();
  });
});
